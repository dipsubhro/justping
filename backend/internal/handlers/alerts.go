package handlers

import (
	"context"
	"encoding/json"
	"log"
	"net/http"
	"os"
	"time"

	"justping/backend/internal/auth"
	"justping/backend/internal/database"
	"justping/backend/internal/models"

	"go.mongodb.org/mongo-driver/bson"
	"go.mongodb.org/mongo-driver/mongo/options"
)

// shotURL turns a storage key into a path the dashboard can load. It stays
// relative so it resolves correctly whether the API is same-origin behind a
// reverse proxy or on its own host in local development.
func shotURL(key string) string {
	if key == "" {
		return ""
	}
	return "/api/shots/" + key
}

// ListAlerts handles GET /api/alerts - returns alerts for the authenticated user
func ListAlerts(w http.ResponseWriter, r *http.Request) {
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
		log.Printf("Alerts: auth error: %v", err)
		http.Error(w, "Unauthorized", http.StatusUnauthorized)
		return
	}

	log.Printf("Fetching alerts for user: %s", userID)

	// Query alerts sorted by receivedAt DESC
	alertsCollection := database.GetAlertsCollection()
	ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()

	findOptions := options.Find().SetSort(bson.D{{Key: "receivedAt", Value: -1}})
	cursor, err := alertsCollection.Find(ctx, bson.M{"userId": userID}, findOptions)
	if err != nil {
		log.Printf("Alerts: database error: %v", err)
		http.Error(w, "Failed to fetch alerts", http.StatusInternalServerError)
		return
	}
	defer cursor.Close(ctx)

	var alerts []models.Alert
	if err = cursor.All(ctx, &alerts); err != nil {
		log.Printf("Alerts: cursor error: %v", err)
		http.Error(w, "Failed to parse alerts", http.StatusInternalServerError)
		return
	}

	// Resolve monitor names in one query rather than once per alert.
	monitorNames := map[string]string{}
	if len(alerts) > 0 {
		ids := make([]any, 0, len(alerts))
		seen := map[string]bool{}
		for _, a := range alerts {
			if !seen[a.MonitorID.Hex()] {
				seen[a.MonitorID.Hex()] = true
				ids = append(ids, a.MonitorID)
			}
		}

		monCursor, err := database.GetMonitorsCollection().Find(
			ctx, bson.M{"_id": bson.M{"$in": ids}},
		)
		if err == nil {
			var monitors []models.Monitor
			if err := monCursor.All(ctx, &monitors); err == nil {
				for _, m := range monitors {
					monitorNames[m.ID.Hex()] = m.WebsiteName
				}
			}
			monCursor.Close(ctx)
		} else {
			log.Printf("Alerts: monitor lookup failed: %v", err)
		}
	}

	response := make([]models.AlertResponse, 0, len(alerts))
	for _, alert := range alerts {
		item := models.AlertResponse{
			ID:          alert.ID,
			UserID:      alert.UserID,
			MonitorID:   alert.MonitorID,
			MonitorName: monitorNames[alert.MonitorID.Hex()],
			Checked:     alert.Checked,
			ReceivedAt:  alert.ReceivedAt,
			URL:         alert.URL,
			Selector:    alert.Selector,
			DiffRatio:   alert.DiffRatio,
			SizeChanged: alert.SizeChanged,
			BeforeURL:   shotURL(alert.BeforeKey),
			AfterURL:    shotURL(alert.AfterKey),
			DiffURL:     shotURL(alert.DiffKey),
		}

		// Legacy alerts from the webhook era carry an opaque payload instead of
		// screenshots; surface it so old rows still render.
		if len(alert.Payload) > 0 {
			var payloadMap map[string]any
			if err := bson.Unmarshal(alert.Payload, &payloadMap); err == nil {
				item.Payload = payloadMap
			}
		}

		response = append(response, item)
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(response)
}

// MarkAlertsAsChecked handles POST /api/alerts/mark-checked
// Marks all unchecked alerts for the user as checked
func MarkAlertsAsChecked(w http.ResponseWriter, r *http.Request) {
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
		log.Printf("MarkAlertsAsChecked: auth error: %v", err)
		http.Error(w, "Unauthorized", http.StatusUnauthorized)
		return
	}

	// Update all unchecked alerts for this user
	alertsCollection := database.GetAlertsCollection()
	ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()

	result, err := alertsCollection.UpdateMany(
		ctx,
		bson.M{"userId": userID, "checked": false},
		bson.M{"$set": bson.M{"checked": true}},
	)
	if err != nil {
		log.Printf("MarkAlertsAsChecked: database error: %v", err)
		http.Error(w, "Failed to update alerts", http.StatusInternalServerError)
		return
	}

	log.Printf("Marked %d alerts as checked for user %s", result.ModifiedCount, userID)

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(map[string]any{
		"status":      "ok",
		"markedCount": result.ModifiedCount,
	})
}
