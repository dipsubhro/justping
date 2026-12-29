package handlers

import (
	"context"
	"log"
	"net/http"
	"os"
	"strings"
	"time"

	"justping/backend/internal/auth"
	"justping/backend/internal/database"
	"justping/backend/internal/shots"

	"go.mongodb.org/mongo-driver/bson"
	"go.mongodb.org/mongo-driver/bson/primitive"
)

var shotStore = shots.NewStore()

// ShotStore exposes the shared screenshot store to other packages.
func ShotStore() *shots.Store { return shotStore }

// HandleShot serves GET /api/shots/<monitorID>/<file>.png
//
// Screenshots can contain whatever the user was monitoring, including pages
// behind their own session, so every read is authenticated and checked against
// the requesting user's ownership of the monitor.
func HandleShot(w http.ResponseWriter, r *http.Request) {
	enableCORS(w)

	if r.Method == http.MethodOptions {
		w.WriteHeader(http.StatusOK)
		return
	}
	if r.Method != http.MethodGet {
		http.Error(w, "Method not allowed", http.StatusMethodNotAllowed)
		return
	}

	authServiceURL := os.Getenv("AUTH_SERVICE_URL")
	if authServiceURL == "" {
		authServiceURL = "http://localhost:8787"
	}

	userID, err := auth.VerifySession(r, authServiceURL)
	if err != nil {
		http.Error(w, "Unauthorized", http.StatusUnauthorized)
		return
	}

	key := strings.TrimPrefix(r.URL.Path, "/api/shots/")
	parts := strings.Split(key, "/")
	if len(parts) != 2 || parts[0] == "" || parts[1] == "" {
		http.Error(w, "Invalid screenshot path", http.StatusBadRequest)
		return
	}

	monitorID, err := primitive.ObjectIDFromHex(parts[0])
	if err != nil {
		http.Error(w, "Invalid monitor ID", http.StatusBadRequest)
		return
	}

	ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()

	count, err := database.GetMonitorsCollection().CountDocuments(
		ctx, bson.M{"_id": monitorID, "userId": userID},
	)
	if err != nil {
		log.Printf("Shots: database error: %v", err)
		http.Error(w, "Failed to verify monitor", http.StatusInternalServerError)
		return
	}
	if count == 0 {
		// Don't distinguish "not yours" from "doesn't exist".
		http.Error(w, "Not found", http.StatusNotFound)
		return
	}

	data, err := shotStore.Get(key)
	if err != nil {
		http.Error(w, "Screenshot not found", http.StatusNotFound)
		return
	}

	w.Header().Set("Content-Type", "image/png")
	// Screenshot files are immutable once written; the baseline is the one
	// exception, so keep its lifetime short.
	if strings.HasSuffix(parts[1], shots.BaselineName) {
		w.Header().Set("Cache-Control", "private, max-age=30")
	} else {
		w.Header().Set("Cache-Control", "private, max-age=86400")
	}
	w.Write(data)
}
