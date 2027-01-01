package handlers

import (
	"net/http"
	"net/http/httptest"
	"testing"
	"time"
)

func TestRateLimiter(t *testing.T) {
	l := newRateLimiter(2, time.Minute)
	now := time.Now()
	for i, want := range []bool{true, true, false} {
		if got := l.allow("a", now); got != want {
			t.Errorf("hit %d: got %v, want %v", i+1, got, want)
		}
	}
	if !l.allow("b", now) {
		t.Error("one visitor used up another's allowance")
	}
	if !l.allow("a", now.Add(time.Minute)) {
		t.Error("allowance did not reset after the window")
	}
	l.allow("c", now.Add(3*time.Minute))
	if len(l.hits) != 1 {
		t.Errorf("expired visitors not removed: %d left", len(l.hits))
	}
}

func TestClientKey(t *testing.T) {
	for _, tc := range []struct{ forwarded, want string }{
		{"198.51.100.7", "198.51.100.7"},
		{"::ffff:198.51.100.7", "198.51.100.7"},
		{"2001:db8:1:2:aaaa::1", "2001:db8:1:2::/64"},
		{"2001:db8:1:2:bbbb::9", "2001:db8:1:2::/64"},
		{"", "192.0.2.1"}, // httptest's RemoteAddr
		{"nonsense", "unknown"},
	} {
		r := httptest.NewRequest(http.MethodGet, "/api/render", nil)
		r.Header.Set("X-Forwarded-For", tc.forwarded)
		if got := clientKey(r); got != tc.want {
			t.Errorf("%q: got %q, want %q", tc.forwarded, got, tc.want)
		}
	}
}

func TestGuestRender(t *testing.T) {
	authService := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		w.Write([]byte("null"))
	}))
	defer authService.Close()
	t.Setenv("AUTH_SERVICE_URL", authService.URL)
	guestRenders = newRateLimiter(1, time.Minute)
	defer func() { guestRenders = newRateLimiter(guestRenderLimit, guestRenderWindow) }()

	get := func(target, dest, site string) int {
		r := httptest.NewRequest(http.MethodGet, "/api/render?url="+target, nil)
		r.Header.Set("Sec-Fetch-Dest", dest)
		r.Header.Set("Sec-Fetch-Site", site)
		w := httptest.NewRecorder()
		HandleRender(w, r)
		return w.Code
	}

	const page = "https://example.com"
	for _, tc := range []struct {
		name, target, dest, site string
		want                     int
	}{
		{"opened as a link", page, "document", "none", http.StatusUnauthorized},
		{"embedded by another site", page, "iframe", "cross-site", http.StatusUnauthorized},
		{"fetched by another site", page, "empty", "cross-site", http.StatusUnauthorized},
		{"private address", "http://127.0.0.1", "empty", "same-origin", http.StatusBadRequest},
		// No browser runs in tests, so reaching the renderer gives a 502.
		{"from our page", page, "empty", "same-origin", http.StatusBadGateway},
		{"over the limit", page, "empty", "same-origin", http.StatusTooManyRequests},
	} {
		if got := get(tc.target, tc.dest, tc.site); got != tc.want {
			t.Errorf("%s: got %d, want %d", tc.name, got, tc.want)
		}
	}
}
