package renderer

import (
	"errors"
	"log"
	"os"

	"justping/backend/internal/netguard"

	"github.com/go-rod/rod"
	"github.com/go-rod/rod/lib/launcher"
)

var globalBrowser *rod.Browser

// ErrNoBrowser is returned by capture/render helpers when no browser is available.
var ErrNoBrowser = errors.New("headless browser not available")

// InitBrowser connects to a shared headless Chromium.
//
// Resolution order:
//  1. CHROME_CDP_URL  — attach to an already-running browser (sidecar container).
//  2. CHROME_BIN      — launch this binary.
//  3. launcher.LookPath() — launch a browser already installed on the system.
//  4. go-rod's bundled download.
//
// Step 3 matters: plain launcher.New() never checks for an installed browser
// (only NewUserMode does), so without it go-rod always falls through to the
// download — which has no working source on linux/arm64, because its platform
// table has no linux_arm64 entry and the Playwright arm64 mirror now 400s.
//
// Launched browsers send all traffic through the netguard proxy, so pages cannot
// reach internal services. A CHROME_CDP_URL browser is launched elsewhere and
// does NOT get this protection; isolate its network instead.
//
// Returns an error rather than panicking: the renderer only powers the element
// picker, so the API and the monitor scheduler must still run without it.
func InitBrowser() error {
	if ws := os.Getenv("CHROME_CDP_URL"); ws != "" {
		browser := rod.New().ControlURL(ws)
		if err := browser.Connect(); err != nil {
			return err
		}
		globalBrowser = browser
		log.Printf("[renderer] Connected to browser at %s", ws)
		return nil
	}

	proxyAddr, err := netguard.StartProxy()
	if err != nil {
		return err
	}

	l := launcher.New().
		Set("proxy-server", "http://"+proxyAddr).
		// Chromium skips the proxy for loopback unless told otherwise.
		Set("proxy-bypass-list", "<-loopback>").
		Set("force-webrtc-ip-handling-policy", "disable_non_proxied_udp").
		Headless(true).
		Set("no-sandbox", "").
		Set("disable-setuid-sandbox", "").
		Set("disable-dev-shm-usage", "").
		Set("disable-gpu", "")

	if bin := os.Getenv("CHROME_BIN"); bin != "" {
		l = l.Bin(bin)
		log.Printf("[renderer] Using browser binary from CHROME_BIN: %s", bin)
	} else if path, found := launcher.LookPath(); found {
		l = l.Bin(path)
		log.Printf("[renderer] Using system browser: %s", path)
	} else {
		log.Printf("[renderer] No system browser found, falling back to download")
	}

	controlURL, err := l.Launch()
	if err != nil {
		return err
	}

	browser := rod.New().ControlURL(controlURL)
	if err := browser.Connect(); err != nil {
		return err
	}

	globalBrowser = browser
	log.Println("[renderer] Headless browser started")
	return nil
}

// GetBrowser returns the shared browser instance, or nil when unavailable.
func GetBrowser() *rod.Browser {
	return globalBrowser
}

// Available reports whether a browser is connected.
func Available() bool {
	return globalBrowser != nil
}

// CloseBrowser shuts the browser down gracefully.
func CloseBrowser() {
	if globalBrowser == nil {
		return
	}
	if err := globalBrowser.Close(); err != nil {
		log.Printf("[renderer] Error closing browser: %v", err)
	}
	globalBrowser = nil
	log.Println("[renderer] Headless browser closed")
}
