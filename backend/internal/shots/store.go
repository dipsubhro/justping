// Package shots stores monitor screenshots on the local filesystem.
//
// Layout is <root>/<monitorID>/<name>.png. Keys handed back to callers are the
// "<monitorID>/<name>.png" suffix, which is what gets persisted on documents
// and what the HTTP layer resolves.
package shots

import (
	"fmt"
	"os"
	"path/filepath"
	"regexp"
	"strings"
	"time"
)

// BaselineName is the fixed key suffix for a monitor's current baseline.
const BaselineName = "baseline.png"

// safeSegment guards against path traversal and odd filenames. Monitor IDs are
// Mongo ObjectIDs and generated names are timestamps, so this is deliberately
// strict.
var safeSegment = regexp.MustCompile(`^[A-Za-z0-9_.-]+$`)

// Store writes screenshots under a root directory.
type Store struct {
	Root string
}

// NewStore builds a Store rooted at SCREENSHOT_DIR, defaulting to ./data/screenshots.
func NewStore() *Store {
	root := os.Getenv("SCREENSHOT_DIR")
	if root == "" {
		root = "./data/screenshots"
	}
	return &Store{Root: root}
}

// Key builds a storage key for a monitor and file name.
func Key(monitorID, name string) string {
	return monitorID + "/" + name
}

// TimestampedName returns a unique PNG name for an event capture.
func TimestampedName(prefix string) string {
	return fmt.Sprintf("%s-%d.png", prefix, time.Now().UnixNano())
}

// Put writes data under the monitor's directory and returns its key.
func (s *Store) Put(monitorID, name string, data []byte) (string, error) {
	if !safeSegment.MatchString(monitorID) || !safeSegment.MatchString(name) {
		return "", fmt.Errorf("invalid screenshot path segment")
	}
	dir := filepath.Join(s.Root, monitorID)
	if err := os.MkdirAll(dir, 0o755); err != nil {
		return "", fmt.Errorf("create screenshot dir: %w", err)
	}

	full := filepath.Join(dir, name)
	// Write to a temp file then rename, so a reader never sees a half-written
	// PNG if a check runs while the dashboard is loading one.
	tmp, err := os.CreateTemp(dir, ".tmp-*")
	if err != nil {
		return "", fmt.Errorf("create temp screenshot: %w", err)
	}
	tmpName := tmp.Name()
	if _, err := tmp.Write(data); err != nil {
		tmp.Close()
		os.Remove(tmpName)
		return "", fmt.Errorf("write screenshot: %w", err)
	}
	if err := tmp.Close(); err != nil {
		os.Remove(tmpName)
		return "", fmt.Errorf("close screenshot: %w", err)
	}
	if err := os.Rename(tmpName, full); err != nil {
		os.Remove(tmpName)
		return "", fmt.Errorf("commit screenshot: %w", err)
	}

	return Key(monitorID, name), nil
}

// Path resolves a key to an on-disk path, rejecting anything that escapes Root.
func (s *Store) Path(key string) (string, error) {
	parts := strings.Split(key, "/")
	if len(parts) != 2 {
		return "", fmt.Errorf("malformed screenshot key")
	}
	for _, p := range parts {
		if !safeSegment.MatchString(p) {
			return "", fmt.Errorf("invalid screenshot key")
		}
	}
	return filepath.Join(s.Root, parts[0], parts[1]), nil
}

// Get reads the bytes stored under key.
func (s *Store) Get(key string) ([]byte, error) {
	path, err := s.Path(key)
	if err != nil {
		return nil, err
	}
	return os.ReadFile(path)
}

// Delete removes a single stored screenshot. A missing file is not an error.
func (s *Store) Delete(key string) error {
	path, err := s.Path(key)
	if err != nil {
		return err
	}
	if err := os.Remove(path); err != nil && !os.IsNotExist(err) {
		return err
	}
	return nil
}

// DeleteMonitor removes every screenshot belonging to a monitor.
func (s *Store) DeleteMonitor(monitorID string) error {
	if !safeSegment.MatchString(monitorID) {
		return fmt.Errorf("invalid monitor id")
	}
	if err := os.RemoveAll(filepath.Join(s.Root, monitorID)); err != nil && !os.IsNotExist(err) {
		return err
	}
	return nil
}
