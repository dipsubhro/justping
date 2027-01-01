package handlers

import (
	"justping/backend/internal/auth"
	"justping/backend/internal/netguard"
	"justping/backend/internal/renderer"
	"log"
	"net/http"
	"os"
	"time"
)

// HandleRender serves GET /api/render?url=<encoded-url>
// It renders the target URL in a headless browser and returns sanitized HTML.
// Visitors without an account can use it from our own pages, within limits.
func HandleRender(w http.ResponseWriter, r *http.Request) {
	enableCORS(w)

	if r.Method == http.MethodOptions {
		w.WriteHeader(http.StatusOK)
		return
	}

	if r.Method != http.MethodGet {
		http.Error(w, "method not allowed", http.StatusMethodNotAllowed)
		return
	}

	authServiceURL := os.Getenv("AUTH_SERVICE_URL")
	if authServiceURL == "" {
		authServiceURL = "http://localhost:8787"
	}
	_, authErr := auth.VerifySession(r, authServiceURL)
	guest := authErr != nil
	if guest && !isPageFetch(r) {
		http.Error(w, "Unauthorized", http.StatusUnauthorized)
		return
	}

	targetURL := r.URL.Query().Get("url")
	if targetURL == "" {
		http.Error(w, "missing required query param: url", http.StatusBadRequest)
		return
	}
	if err := netguard.ValidateURL(targetURL); err != nil {
		http.Error(w, err.Error(), http.StatusBadRequest)
		return
	}

	if guest {
		select {
		case guestSlots <- struct{}{}:
			defer func() { <-guestSlots }()
		default:
			http.Error(w, "busy, try again shortly", http.StatusServiceUnavailable)
			return
		}
		if !guestRenders.allow(clientKey(r), time.Now()) {
			http.Error(w, "too many pages, sign in to keep going", http.StatusTooManyRequests)
			return
		}
	}

	log.Printf("[render] rendering %s", targetURL)

	html, err := renderer.RenderPage(targetURL)
	if err != nil {
		log.Printf("[render] error rendering %s: %v", targetURL, err)
		http.Error(w, "failed to render page: "+err.Error(), http.StatusBadGateway)
		return
	}

	// Third-party HTML served from our own origin: sandbox it so opening this URL
	// directly cannot run script against the user's session.
	w.Header().Set("Content-Security-Policy", "sandbox; script-src 'none'")
	w.Header().Set("X-Content-Type-Options", "nosniff")
	w.Header().Set("Content-Type", "text/html; charset=utf-8")
	w.WriteHeader(http.StatusOK)
	_, _ = w.Write([]byte(html))
}
