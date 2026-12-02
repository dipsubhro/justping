package main

import (
	"context"
	"encoding/json"
	"log"
	"net/http"
	"os"
	"os/signal"
	"syscall"
	"time"

	"justping/backend/internal/database"
	"justping/backend/internal/handlers"
	"justping/backend/internal/renderer"
	"justping/backend/internal/scheduler"

	"github.com/joho/godotenv"
)

func main() {
	// Load .env file
	if err := godotenv.Load(); err != nil {
		log.Println("No .env file found, using system environment variables")
	}

	// Start the headless browser. A failure here is not fatal: the browser only
	// powers screenshot capture and the element picker, and we'd rather serve a
	// degraded API than refuse to boot.
	if err := renderer.InitBrowser(); err != nil {
		log.Printf("WARNING: headless browser unavailable, capture and /api/render disabled: %v", err)
	}
	defer renderer.CloseBrowser()

	// Connect to MongoDB
	mongoURI := os.Getenv("MONGODB_URI")
	if mongoURI == "" {
		mongoURI = "mongodb://localhost:27017" // default
	}
	if err := database.Connect(mongoURI); err != nil {
		log.Fatalf("Failed to connect to MongoDB: %v", err)
	}
	defer database.Disconnect()

	// Start the visual-diff scheduler
	sched := scheduler.New(handlers.ShotStore())
	handlers.OnCheckRequested(sched.Wake)
	sched.Start()
	defer sched.Stop()

	mux := http.NewServeMux()

	// Monitor API routes
	mux.HandleFunc("/api/monitors", handlers.ListMonitors)
	mux.HandleFunc("/api/monitors/create", handlers.CreateMonitor)
	mux.HandleFunc("/api/monitors/", handlers.MonitorByID)

	// Alert API routes
	mux.HandleFunc("/api/alerts", handlers.ListAlerts)
	mux.HandleFunc("/api/alerts/mark-checked", handlers.MarkAlertsAsChecked)

	// Screenshot delivery
	mux.HandleFunc("/api/shots/", handlers.HandleShot)

	// Headless-browser render endpoint (element picker)
	mux.HandleFunc("/api/render", handlers.HandleRender)

	// Health check endpoint
	mux.HandleFunc("/health", func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		w.WriteHeader(http.StatusOK)
		json.NewEncoder(w).Encode(map[string]any{
			"status":  "healthy",
			"service": "justping-backend",
			"browser": renderer.Available(),
		})
	})

	port := os.Getenv("PORT")
	if port == "" {
		port = "3002"
	}

	srv := &http.Server{
		Addr:              ":" + port,
		Handler:           mux,
		ReadHeaderTimeout: 10 * time.Second,
	}

	go func() {
		log.Printf("Server starting on port %s\n", port)
		log.Printf("Monitor API: http://localhost:%s/api/monitors\n", port)
		if err := srv.ListenAndServe(); err != nil && err != http.ErrServerClosed {
			log.Fatal(err)
		}
	}()

	// Wait for SIGINT/SIGTERM so the deferred cleanup above actually runs —
	// containers stop with SIGTERM, and an orphaned Chromium leaks memory.
	quit := make(chan os.Signal, 1)
	signal.Notify(quit, os.Interrupt, syscall.SIGTERM)
	<-quit
	log.Println("Shutting down...")

	ctx, cancel := context.WithTimeout(context.Background(), 15*time.Second)
	defer cancel()
	if err := srv.Shutdown(ctx); err != nil {
		log.Printf("Server shutdown error: %v", err)
	}
}
