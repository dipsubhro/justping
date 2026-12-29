package imagediff

import (
	"bytes"
	"image"
	"image/color"
	"image/png"
	"testing"
)

// solid builds a w×h PNG filled with c.
func solid(t *testing.T, w, h int, c color.RGBA) []byte {
	t.Helper()
	img := image.NewRGBA(image.Rect(0, 0, w, h))
	for y := 0; y < h; y++ {
		for x := 0; x < w; x++ {
			img.Set(x, y, c)
		}
	}
	var buf bytes.Buffer
	if err := png.Encode(&buf, img); err != nil {
		t.Fatalf("encode: %v", err)
	}
	return buf.Bytes()
}

// withPatch builds a w×h PNG of base colour with a pw×ph rectangle of patch
// colour in the top-left corner.
func withPatch(t *testing.T, w, h, pw, ph int, base, patch color.RGBA) []byte {
	t.Helper()
	img := image.NewRGBA(image.Rect(0, 0, w, h))
	for y := 0; y < h; y++ {
		for x := 0; x < w; x++ {
			if x < pw && y < ph {
				img.Set(x, y, patch)
			} else {
				img.Set(x, y, base)
			}
		}
	}
	var buf bytes.Buffer
	if err := png.Encode(&buf, img); err != nil {
		t.Fatalf("encode: %v", err)
	}
	return buf.Bytes()
}

var (
	white = color.RGBA{255, 255, 255, 255}
	black = color.RGBA{0, 0, 0, 255}
)

func TestIdenticalImagesDoNotChange(t *testing.T) {
	img := solid(t, 100, 100, white)

	res, err := Compare(img, img, 0)
	if err != nil {
		t.Fatalf("Compare: %v", err)
	}
	if res.Changed {
		t.Errorf("identical images reported as changed (ratio %f)", res.Ratio)
	}
	if res.DiffPixels != 0 {
		t.Errorf("expected 0 diff pixels, got %d", res.DiffPixels)
	}
}

func TestSmallChangeStaysBelowThreshold(t *testing.T) {
	before := solid(t, 100, 100, white)
	// 20 px out of 10,000 = 0.2%, under the 0.5% default.
	after := withPatch(t, 100, 100, 20, 1, white, black)

	res, err := Compare(before, after, 0)
	if err != nil {
		t.Fatalf("Compare: %v", err)
	}
	if res.Changed {
		t.Errorf("0.2%% change should be ignored, got ratio %f", res.Ratio)
	}
	if res.DiffPixels != 20 {
		t.Errorf("expected 20 diff pixels, got %d", res.DiffPixels)
	}
}

func TestLargeChangeIsDetected(t *testing.T) {
	before := solid(t, 100, 100, white)
	// 2,000 px out of 10,000 = 20%.
	after := withPatch(t, 100, 100, 100, 20, white, black)

	res, err := Compare(before, after, 0)
	if err != nil {
		t.Fatalf("Compare: %v", err)
	}
	if !res.Changed {
		t.Fatalf("20%% change should be detected, got ratio %f", res.Ratio)
	}
	if len(res.DiffPNG) == 0 {
		t.Error("expected a diff image for a detected change")
	}
	if _, err := png.Decode(bytes.NewReader(res.DiffPNG)); err != nil {
		t.Errorf("diff image is not valid PNG: %v", err)
	}
}

func TestCustomThresholdIsRespected(t *testing.T) {
	before := solid(t, 100, 100, white)
	after := withPatch(t, 100, 100, 100, 20, white, black) // 20%

	// A 50% threshold should swallow a 20% change.
	res, err := Compare(before, after, 0.5)
	if err != nil {
		t.Fatalf("Compare: %v", err)
	}
	if res.Changed {
		t.Errorf("20%% change should be under a 50%% threshold, got ratio %f", res.Ratio)
	}
}

func TestResizeCountsAsChange(t *testing.T) {
	before := solid(t, 100, 100, white)
	after := solid(t, 120, 100, white)

	res, err := Compare(before, after, 0)
	if err != nil {
		t.Fatalf("Compare: %v", err)
	}
	if !res.Changed {
		t.Error("a dimension change should count as changed")
	}
	if !res.SizeChanged {
		t.Error("SizeChanged should be set")
	}
	if len(res.DiffPNG) != 0 {
		t.Error("no pixel diff should be produced for mismatched sizes")
	}
}

func TestInvalidInputIsAnError(t *testing.T) {
	good := solid(t, 10, 10, white)

	if _, err := Compare(nil, good, 0); err == nil {
		t.Error("expected an error for empty baseline")
	}
	if _, err := Compare(good, []byte("not a png"), 0); err == nil {
		t.Error("expected an error for malformed capture")
	}
}
