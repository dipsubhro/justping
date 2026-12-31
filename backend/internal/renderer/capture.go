package renderer

import (
	"context"
	"fmt"
	"time"

	"justping/backend/internal/netguard"

	"github.com/go-rod/rod/lib/proto"
)

const (
	captureTimeout = 45 * time.Second

	// A fixed viewport is essential: the capture is compared pixel-for-pixel
	// against the previous one, so a varying width would reflow the page and
	// register as a change on every single check.
	defaultViewportWidth  = 1280
	defaultViewportHeight = 900

	// How long an element must hold still before we photograph it. Absorbs
	// entry animations and late-loading images.
	stableWindow = 600 * time.Millisecond
)

// CaptureOptions describes one screenshot request.
type CaptureOptions struct {
	URL string
	// Selector is the pinned element. Empty captures the whole viewport.
	Selector string
	Width    int
	Height   int
}

// CaptureElement renders URL and returns a PNG of the pinned element.
func CaptureElement(opts CaptureOptions) ([]byte, error) {
	browser := GetBrowser()
	if browser == nil {
		return nil, ErrNoBrowser
	}

	if err := netguard.ValidateURL(opts.URL); err != nil {
		return nil, err
	}

	width, height := opts.Width, opts.Height
	if width <= 0 {
		width = defaultViewportWidth
	}
	if height <= 0 {
		height = defaultViewportHeight
	}

	ctx, cancel := context.WithTimeout(context.Background(), captureTimeout)
	defer cancel()

	page, err := browser.Page(proto.TargetCreateTarget{URL: "about:blank"})
	if err != nil {
		return nil, fmt.Errorf("create page: %w", err)
	}
	defer page.Close()

	page = page.Context(ctx)

	if err := page.SetViewport(&proto.EmulationSetDeviceMetricsOverride{
		Width:             width,
		Height:            height,
		DeviceScaleFactor: 1,
		Mobile:            false,
	}); err != nil {
		return nil, fmt.Errorf("set viewport: %w", err)
	}

	if err := page.Navigate(opts.URL); err != nil {
		return nil, fmt.Errorf("navigate: %w", err)
	}
	if err := page.WaitLoad(); err != nil {
		return nil, fmt.Errorf("wait load: %w", err)
	}

	// Both are best-effort: plenty of SPAs never go fully idle or fully stable,
	// and a noisy page should still produce a capture rather than an error.
	_ = page.WaitIdle(time.Second)
	_ = page.WaitStable(stableWindow)

	if opts.Selector == "" {
		data, err := page.Screenshot(false, &proto.PageCaptureScreenshot{
			Format: proto.PageCaptureScreenshotFormatPng,
		})
		if err != nil {
			return nil, fmt.Errorf("screenshot page: %w", err)
		}
		return data, nil
	}

	el, err := page.Element(opts.Selector)
	if err != nil {
		return nil, fmt.Errorf("find element %q: %w", opts.Selector, err)
	}
	if err := el.ScrollIntoView(); err != nil {
		return nil, fmt.Errorf("scroll to element: %w", err)
	}
	if err := el.WaitVisible(); err != nil {
		return nil, fmt.Errorf("element not visible: %w", err)
	}
	_ = el.WaitStable(stableWindow)

	data, err := el.Screenshot(proto.PageCaptureScreenshotFormatPng, 0)
	if err != nil {
		return nil, fmt.Errorf("screenshot element: %w", err)
	}
	return data, nil
}
