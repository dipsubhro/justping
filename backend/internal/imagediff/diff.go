// Package imagediff compares two PNG screenshots and reports whether the
// visible content changed in a way a human would notice.
package imagediff

import (
	"bytes"
	"fmt"
	"image"
	"image/png"

	"github.com/n7olkachev/imgdiff/pkg/imgdiff"
)

const (
	// PixelThreshold is the per-pixel YIQ colour-distance tolerance. Pixels closer
	// than this are treated as identical, which absorbs antialiasing and subpixel
	// font rendering noise.
	PixelThreshold = 0.1

	// DefaultChangeRatio is the fraction of pixels that must differ before a
	// capture counts as changed. 0.5% is low enough to catch a price or a
	// headline, high enough to ignore a blinking caret.
	DefaultChangeRatio = 0.005
)

// Result describes the outcome of comparing a baseline against a new capture.
type Result struct {
	Changed     bool
	Ratio       float64
	DiffPixels  uint64
	TotalPixels uint64
	// SizeChanged is true when the two captures had different dimensions, which
	// is treated as a change without a pixel comparison.
	SizeChanged bool
	// DiffPNG is a visualisation of the changed pixels. Only populated when
	// Changed is true and both captures had matching dimensions.
	DiffPNG []byte
}

// Compare decodes two PNGs and reports whether they differ by more than
// changeRatio. Pass 0 for changeRatio to use DefaultChangeRatio.
func Compare(beforePNG, afterPNG []byte, changeRatio float64) (*Result, error) {
	if changeRatio <= 0 {
		changeRatio = DefaultChangeRatio
	}

	before, err := decodePNG(beforePNG)
	if err != nil {
		return nil, fmt.Errorf("decode baseline: %w", err)
	}
	after, err := decodePNG(afterPNG)
	if err != nil {
		return nil, fmt.Errorf("decode capture: %w", err)
	}

	bb, ab := before.Bounds(), after.Bounds()

	// imgdiff allocates its diff canvas from the first image's bounds and walks
	// both at the same coordinates, so mismatched sizes would silently compare
	// against zero pixels. Treat a resize as a change outright.
	if bb.Dx() != ab.Dx() || bb.Dy() != ab.Dy() {
		return &Result{
			Changed:     true,
			Ratio:       1,
			SizeChanged: true,
			TotalPixels: uint64(bb.Dx() * bb.Dy()),
		}, nil
	}

	total := uint64(bb.Dx() * bb.Dy())
	if total == 0 {
		// A zero-area element can't be compared; report no change rather than
		// alerting on every run.
		return &Result{}, nil
	}

	res := imgdiff.Diff(before, after, &imgdiff.Options{
		Threshold: PixelThreshold,
		DiffImage: true,
	})

	ratio := float64(res.DiffPixelsCount) / float64(total)
	out := &Result{
		Changed:     ratio >= changeRatio,
		Ratio:       ratio,
		DiffPixels:  res.DiffPixelsCount,
		TotalPixels: total,
	}

	if out.Changed && res.Image != nil {
		if encoded, err := encodePNG(res.Image); err == nil {
			out.DiffPNG = encoded
		}
	}

	return out, nil
}

func decodePNG(data []byte) (image.Image, error) {
	if len(data) == 0 {
		return nil, fmt.Errorf("empty image data")
	}
	return png.Decode(bytes.NewReader(data))
}

func encodePNG(img image.Image) ([]byte, error) {
	var buf bytes.Buffer
	if err := png.Encode(&buf, img); err != nil {
		return nil, err
	}
	return buf.Bytes(), nil
}
