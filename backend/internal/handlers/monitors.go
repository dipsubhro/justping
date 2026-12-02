package handlers

import (
	"context"
	"encoding/json"
	"errors"
	"justping/backend/internal/auth"
	"justping/backend/internal/database"
	"justping/backend/internal/models"
	"justping/backend/internal/netguard"
	"justping/backend/internal/renderer"
	"justping/backend/internal/shots"
	"log"
	"net/http"
	"os"
	"strings"
	"time"

	"go.mongodb.org/mongo-driver/bson"
	"go.mongodb.org/mongo-driver/bson/primitive"
	"go.mongodb.org/mongo-driver/mongo"
	"go.mongodb.org/mongo-driver/mongo/options"
)

// minCheckGap is the shortest time between two checks of one monitor when the
// user asks for a check.
const minCheckGap = 10 * time.Second

var wakeScheduler = func() {}

// OnCheckRequested registers what to call when a user wants a check to run
// soon. Call it before serving requests.
func OnCheckRequested(wake func()) { wakeScheduler = wake }

func enableCORS(w http.ResponseWriter) {
	// Behind the single-origin reverse proxy this is redundant, but it keeps
	// local development (vite on :5173) and any split-origin deploy working.
	origin := os.Getenv("ALLOWED_ORIGIN")
	if origin == "" {
		origin = "http://localhost:5173"
	}
	w.Header().Set("Access-Control-Allow-Origin", origin)
	w.Header().Set("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS")
	w.Header().Set("Access-Control-Allow-Headers", "Content-Type, Authorization")
	w.Header().Set("Access-Control-Allow-Credentials", "true")
}

// captureBaselineAsync takes the monitor's first screenshot in the background,
// so creating a monitor returns immediately instead of blocking on a full page
// render. If it fails, the scheduler seeds the baseline on the first due check.
func captureBaselineAsync(monitorID primitive.ObjectID, url, selector string) {
	go func() {
		id := monitorID.Hex()
		defer func() {
			if r := recover(); r != nil {
				log.Printf("Baseline capture panicked for %s: %v", id, r)
			}
		}()

		if !renderer.Available() {
			log.Printf("Baseline capture skipped for %s: no browser available", id)
			return
		}

		png, err := renderer.CaptureElement(renderer.CaptureOptions{URL: url, Selector: selector})
		if err != nil {
			log.Printf("Baseline capture failed for %s: %v", id, err)
			return
		}

		key, err := shotStore.Put(id, shots.BaselineName, png)
		if err != nil {
			log.Printf("Baseline store failed for %s: %v", id, err)
			return
		}

		ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
		defer cancel()

		_, err = database.GetMonitorsCollection().UpdateOne(ctx,
			bson.M{"_id": monitorID},
			bson.M{"$set": bson.M{"baselineKey": key, "lastChecked": time.Now()}},
		)
		if err != nil {
			log.Printf("Baseline update failed for %s: %v", id, err)
			return
		}
		log.Printf("Baseline captured for monitor %s", id)
	}()
}

// ListMonitors handles GET /api/monitors
func ListMonitors(w http.ResponseWriter, r *http.Request) {
	enableCORS(w)
	
	if r.Method == http.MethodOptions {
		w.WriteHeader(http.StatusOK)
		return
	}

	if r.Method != http.MethodGet {
		http.Error(w, "Method not allowed", http.StatusMethodNotAllowed)
		return
	}

	// Verify session and get user ID
	authServiceURL := os.Getenv("AUTH_SERVICE_URL")
	if authServiceURL == "" {
		authServiceURL = "http://localhost:8787"
	}

	userID, err := auth.VerifySession(r, authServiceURL)
	if err != nil {
		log.Printf("Auth error: %v", err)
		http.Error(w, "Unauthorized", http.StatusUnauthorized)
		return
	}

	log.Printf("Fetching monitors for user: %s", userID)

	// Query MongoDB for user's monitors
	collection := database.GetMonitorsCollection()
	ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()

	cursor, err := collection.Find(ctx, bson.M{"userId": userID})
	if err != nil {
		log.Printf("Database error: %v", err)
		http.Error(w, "Failed to fetch monitors", http.StatusInternalServerError)
		return
	}
	defer cursor.Close(ctx)

	var monitors []models.Monitor
	if err = cursor.All(ctx, &monitors); err != nil {
		log.Printf("Cursor error: %v", err)
		http.Error(w, "Failed to parse monitors", http.StatusInternalServerError)
		return
	}

	// Return empty array if no monitors
	if monitors == nil {
		monitors = []models.Monitor{}
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(monitors)
}

// CreateMonitor handles POST /api/monitors/create
func CreateMonitor(w http.ResponseWriter, r *http.Request) {
	enableCORS(w)
	
	if r.Method == http.MethodOptions {
		w.WriteHeader(http.StatusOK)
		return
	}

	if r.Method != http.MethodPost {
		http.Error(w, "Method not allowed", http.StatusMethodNotAllowed)
		return
	}

	// Verify session and get user ID
	authServiceURL := os.Getenv("AUTH_SERVICE_URL")
	if authServiceURL == "" {
		authServiceURL = "http://localhost:8787"
	}

	userID, err := auth.VerifySession(r, authServiceURL)
	if err != nil {
		log.Printf("Auth error: %v", err)
		http.Error(w, "Unauthorized", http.StatusUnauthorized)
		return
	}

	// Parse request body
	var req models.CreateMonitorRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		http.Error(w, "Invalid request body", http.StatusBadRequest)
		return
	}

	// Validate required fields
	if req.WebsiteName == "" || req.TargetType == "" || req.URL == "" {
		http.Error(w, "Missing required fields: websiteName, targetType, url", http.StatusBadRequest)
		return
	}

	if err := netguard.ValidateURL(req.URL); err != nil {
		http.Error(w, err.Error(), http.StatusBadRequest)
		return
	}

	// Check if user already has a monitor for this URL
	collection := database.GetMonitorsCollection()
	ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()

	var existingMonitor models.Monitor
	err = collection.FindOne(ctx, bson.M{"userId": userID, "url": req.URL}).Decode(&existingMonitor)
	if err == nil {
		// Monitor already exists for this URL
		w.Header().Set("Content-Type", "application/json")
		w.WriteHeader(http.StatusConflict)
		json.NewEncoder(w).Encode(map[string]interface{}{
			"error": "Monitor already exists for this URL",
			"existingMonitor": existingMonitor,
		})
		return
	}

	// Set default frequency if not provided
	if req.Frequency.Value == 0 {
		req.Frequency = models.Frequency{Value: 5, Unit: "minutes"}
	}

	// Create monitor document
	now := time.Now()

	// Prepare duration pointer
	var duration *models.Duration
	if req.Duration.Type != "" {
		duration = &req.Duration
	}

	monitor := models.Monitor{
		ID:                 primitive.NewObjectID(),
		UserID:             userID,
		WebsiteName:        req.WebsiteName,
		TargetType:         req.TargetType,
		URL:                req.URL,
		Selector:           req.Selector,
		Status:             "active",
		LastChecked:        now,
		Frequency:          req.Frequency,
		HasChanged:         false,
		CreatedAt:          now,
		UpdatedAt:          now,
		Duration:           duration,
		AlertsEnabled:      req.AlertsEnabled,
		NotificationMethod: req.NotificationMethod,
		DetectionMode:      req.DetectionMode,
		DiffThreshold:      req.DiffThreshold,
		NextCheckAt:        now.Add(req.Frequency.Interval()),
	}

	// Insert into MongoDB
	// collection is already defined
	ctx, cancel = context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()

	result, err := collection.InsertOne(ctx, monitor)
	if err != nil {
		log.Printf("Database error: %v", err)
		http.Error(w, "Failed to create monitor", http.StatusInternalServerError)
		return
	}

	log.Printf("Created monitor %v for user %s", result.InsertedID, userID)

	// Seed the visual baseline in the background.
	captureBaselineAsync(monitor.ID, monitor.URL, monitor.Selector)

	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(http.StatusCreated)
	json.NewEncoder(w).Encode(monitor)
}

// MonitorByID handles GET/PUT/DELETE /api/monitors/:id and
// POST /api/monitors/:id/check
func MonitorByID(w http.ResponseWriter, r *http.Request) {
	enableCORS(w)
	
	if r.Method == http.MethodOptions {
		w.WriteHeader(http.StatusOK)
		return
	}

	// Extract ID from URL path
	path := strings.TrimPrefix(r.URL.Path, "/api/monitors/")
	if path == "" || path == "create" {
		http.Error(w, "Invalid monitor ID", http.StatusBadRequest)
		return
	}

	path, isCheck := strings.CutSuffix(path, "/check")

	monitorID, err := primitive.ObjectIDFromHex(path)
	if err != nil {
		http.Error(w, "Invalid monitor ID format", http.StatusBadRequest)
		return
	}

	// Verify session
	authServiceURL := os.Getenv("AUTH_SERVICE_URL")
	if authServiceURL == "" {
		authServiceURL = "http://localhost:8787"
	}

	userID, err := auth.VerifySession(r, authServiceURL)
	if err != nil {
		http.Error(w, "Unauthorized", http.StatusUnauthorized)
		return
	}

	if isCheck {
		if r.Method != http.MethodPost {
			http.Error(w, "Method not allowed", http.StatusMethodNotAllowed)
			return
		}
		checkMonitorNow(w, monitorID, userID)
		return
	}

	switch r.Method {
	case http.MethodGet:
		getMonitorByID(w, r, monitorID, userID)
	case http.MethodPut:
		updateMonitor(w, r, monitorID, userID)
	case http.MethodDelete:
		deleteMonitor(w, r, monitorID, userID)
	default:
		http.Error(w, "Method not allowed", http.StatusMethodNotAllowed)
	}
}

func getMonitorByID(w http.ResponseWriter, r *http.Request, monitorID primitive.ObjectID, userID string) {
	collection := database.GetMonitorsCollection()
	ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()

	var monitor models.Monitor
	err := collection.FindOne(ctx, bson.M{"_id": monitorID, "userId": userID}).Decode(&monitor)
	if err != nil {
		http.Error(w, "Monitor not found", http.StatusNotFound)
		return
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(monitor)
}

func updateMonitor(w http.ResponseWriter, r *http.Request, monitorID primitive.ObjectID, userID string) {
	var req models.UpdateMonitorRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		http.Error(w, "Invalid request body", http.StatusBadRequest)
		return
	}

	collection := database.GetMonitorsCollection()
	ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()
	owned := bson.M{"_id": monitorID, "userId": userID}

	var current models.Monitor
	if err := collection.FindOne(ctx, owned).Decode(&current); err != nil {
		writeFindError(w, err)
		return
	}

	update, err := buildMonitorUpdate(current, req, time.Now())
	if err != nil {
		writeJSONError(w, err.Error(), http.StatusBadRequest)
		return
	}

	saveMonitor(ctx, w, owned, update)
	if req.Status == "active" {
		wakeAt(earliestCheck(current, time.Now()))
	}
}

// checkMonitorNow handles POST /api/monitors/:id/check. The check itself runs
// on the scheduler, so this returns before it has finished.
func checkMonitorNow(w http.ResponseWriter, monitorID primitive.ObjectID, userID string) {
	collection := database.GetMonitorsCollection()
	ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()
	owned := bson.M{"_id": monitorID, "userId": userID}

	var current models.Monitor
	if err := collection.FindOne(ctx, owned).Decode(&current); err != nil {
		writeFindError(w, err)
		return
	}
	if current.Status != "active" {
		writeJSONError(w, "Resume this monitor before checking it", http.StatusConflict)
		return
	}

	at := earliestCheck(current, time.Now())
	saveMonitor(ctx, w, owned, bson.M{"$set": bson.M{"nextCheckAt": at}})
	wakeAt(at)
}

// buildMonitorUpdate turns a partial update into a Mongo update document.
func buildMonitorUpdate(current models.Monitor, req models.UpdateMonitorRequest, now time.Time) (bson.M, error) {
	set := bson.M{"updatedAt": now}
	update := bson.M{"$set": set}

	if req.WebsiteName != "" {
		set["websiteName"] = req.WebsiteName
	}
	if req.TargetType != "" {
		set["targetType"] = req.TargetType
	}
	if req.URL != "" {
		if err := netguard.ValidateURL(req.URL); err != nil {
			return nil, err
		}
		set["url"] = req.URL
	}
	if req.Selector != "" {
		set["selector"] = req.Selector
	}
	if req.AlertsEnabled != nil {
		set["alertsEnabled"] = *req.AlertsEnabled
	}
	if req.Frequency.Value > 0 && req.Frequency != current.Frequency {
		set["frequency"] = req.Frequency
		// Otherwise a daily monitor switched to every 5 minutes would still
		// wait out the rest of its day.
		set["nextCheckAt"] = now.Add(req.Frequency.Interval())
	}

	duration := current.Duration
	if req.Duration != nil {
		switch req.Duration.Type {
		case "forever", "first_change":
		case "until_date":
			if req.Duration.EndDate == "" {
				return nil, errors.New("Choose an end date")
			}
		default:
			return nil, errors.New("Invalid duration type")
		}
		duration = req.Duration
		set["duration"] = duration
	}

	switch req.Status {
	case "":
	case "paused":
		set["status"] = "paused"
	case "active":
		if duration.Ended(now) {
			return nil, errors.New("This monitor's end date has passed. Edit it to choose a later one.")
		}
		set["status"] = "active"
		set["failureCount"] = 0
		set["nextCheckAt"] = earliestCheck(current, now)
		update["$unset"] = bson.M{"lastError": ""}
	default:
		return nil, errors.New("Status must be active or paused")
	}

	return update, nil
}

// earliestCheck is when a requested check may run: now, unless the page was
// checked moments ago. Each check drives a full browser render.
func earliestCheck(m models.Monitor, now time.Time) time.Time {
	if earliest := m.LastChecked.Add(minCheckGap); earliest.After(now) {
		return earliest
	}
	return now
}

// wakeAt wakes the scheduler once a check scheduled for t is due, rather than
// leaving it for the next tick.
func wakeAt(t time.Time) {
	time.AfterFunc(time.Until(t), func() { wakeScheduler() })
}

func saveMonitor(ctx context.Context, w http.ResponseWriter, filter, update bson.M) {
	var monitor models.Monitor
	err := database.GetMonitorsCollection().FindOneAndUpdate(ctx, filter, update,
		options.FindOneAndUpdate().SetReturnDocument(options.After),
	).Decode(&monitor)
	if err != nil {
		writeFindError(w, err)
		return
	}
	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(monitor)
}

func writeFindError(w http.ResponseWriter, err error) {
	if errors.Is(err, mongo.ErrNoDocuments) {
		writeJSONError(w, "Monitor not found", http.StatusNotFound)
		return
	}
	log.Printf("Database error: %v", err)
	writeJSONError(w, "Failed to update monitor", http.StatusInternalServerError)
}

func writeJSONError(w http.ResponseWriter, message string, status int) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	json.NewEncoder(w).Encode(map[string]string{"error": message})
}

func deleteMonitor(w http.ResponseWriter, r *http.Request, monitorID primitive.ObjectID, userID string) {
	collection := database.GetMonitorsCollection()
	ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()

	result, err := collection.DeleteOne(ctx, bson.M{"_id": monitorID, "userId": userID})
	if err != nil {
		http.Error(w, "Failed to delete monitor", http.StatusInternalServerError)
		return
	}

	if result.DeletedCount == 0 {
		http.Error(w, "Monitor not found", http.StatusNotFound)
		return
	}

	// Drop this monitor's alerts and screenshots so deleting actually reclaims
	// the disk it was using.
	if _, err := database.GetAlertsCollection().DeleteMany(ctx, bson.M{"monitorId": monitorID}); err != nil {
		log.Printf("Failed to delete alerts for monitor %s: %v", monitorID.Hex(), err)
	}
	if err := shotStore.DeleteMonitor(monitorID.Hex()); err != nil {
		log.Printf("Failed to delete screenshots for monitor %s: %v", monitorID.Hex(), err)
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(map[string]string{"message": "Monitor deleted successfully"})
}
