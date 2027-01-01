package handlers

import (
	"net"
	"net/http"
	"net/netip"
	"sync"
	"time"
)

// Visitors can try the element picker on the landing page without an account.
// Each render costs a browser tab, so they get a small allowance each and
// share a few slots, leaving room for signed-in users and scheduled checks.
const (
	guestRenderLimit  = 10
	guestRenderWindow = 10 * time.Minute
	guestRenderSlots  = 2
)

var (
	guestRenders = newRateLimiter(guestRenderLimit, guestRenderWindow)
	guestSlots   = make(chan struct{}, guestRenderSlots)
)

// isPageFetch reports whether our own page made the request with fetch().
// Without this check, a link to /api/render would show any site under our
// domain to people who aren't signed in, which is handy for phishing.
func isPageFetch(r *http.Request) bool {
	site := r.Header.Get("Sec-Fetch-Site")
	return r.Header.Get("Sec-Fetch-Dest") == "empty" && (site == "same-origin" || site == "same-site")
}

// clientKey identifies a visitor. The reverse proxy overwrites X-Forwarded-For
// with the real address, so callers can't choose their own. One IPv6 customer
// usually holds a whole /64, so those addresses count as one visitor.
func clientKey(r *http.Request) string {
	host := r.Header.Get("X-Forwarded-For")
	if host == "" {
		host, _, _ = net.SplitHostPort(r.RemoteAddr)
	}
	addr, err := netip.ParseAddr(host)
	if err != nil {
		return "unknown"
	}
	addr = addr.Unmap().WithZone("")
	if addr.Is6() {
		if prefix, err := addr.Prefix(64); err == nil {
			return prefix.String()
		}
	}
	return addr.String()
}

// rateLimiter allows each key a number of hits per fixed window.
type rateLimiter struct {
	mu     sync.Mutex
	limit  int
	window time.Duration
	hits   map[string]*hitCount
	sweep  time.Time
}

type hitCount struct {
	n     int
	reset time.Time
}

func newRateLimiter(limit int, window time.Duration) *rateLimiter {
	return &rateLimiter{limit: limit, window: window, hits: map[string]*hitCount{}}
}

func (l *rateLimiter) allow(key string, now time.Time) bool {
	l.mu.Lock()
	defer l.mu.Unlock()

	if now.After(l.sweep) {
		for k, h := range l.hits {
			if !now.Before(h.reset) {
				delete(l.hits, k)
			}
		}
		l.sweep = now.Add(l.window)
	}

	h := l.hits[key]
	if h == nil || !now.Before(h.reset) {
		h = &hitCount{reset: now.Add(l.window)}
		l.hits[key] = h
	}
	if h.n >= l.limit {
		return false
	}
	h.n++
	return true
}
