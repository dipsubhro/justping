package models

import (
	"time"

	"go.mongodb.org/mongo-driver/bson/primitive"
)

type Monitor struct {
	ID          primitive.ObjectID `json:"_id" bson:"_id,omitempty"`
	UserID      string             `json:"userId" bson:"userId"`
	WebsiteName string             `json:"websiteName" bson:"websiteName"`
	TargetType  string             `json:"targetType" bson:"targetType"`
	URL         string             `json:"url" bson:"url"`
	Selector    string             `json:"selector,omitempty" bson:"selector,omitempty"`
	Status      string             `json:"status" bson:"status"` // active, paused, error
	LastChecked time.Time          `json:"lastChecked" bson:"lastChecked"`
	Frequency   Frequency          `json:"frequency" bson:"frequency"`
	HasChanged  bool               `json:"hasChanged" bson:"hasChanged"`
	CreatedAt   time.Time          `json:"createdAt" bson:"createdAt"`
	UpdatedAt   time.Time          `json:"updatedAt" bson:"updatedAt"`
	Duration    *Duration          `json:"duration,omitempty" bson:"duration,omitempty"`

	AlertsEnabled      bool   `json:"alertsEnabled" bson:"alertsEnabled"`
	NotificationMethod string `json:"notificationMethod,omitempty" bson:"notificationMethod,omitempty"`
	DetectionMode      string `json:"detectionMode,omitempty" bson:"detectionMode,omitempty"`

	// --- visual diffing ---

	// BaselineKey points at the screenshot the next check is compared against.
	BaselineKey string `json:"baselineKey,omitempty" bson:"baselineKey,omitempty"`
	// DiffThreshold is the fraction of pixels that must differ to count as a
	// change. Zero means use the package default.
	DiffThreshold float64 `json:"diffThreshold,omitempty" bson:"diffThreshold,omitempty"`
	// NextCheckAt is when the scheduler should next capture this monitor.
	NextCheckAt time.Time `json:"nextCheckAt,omitempty" bson:"nextCheckAt,omitempty"`
	// LastError records why the most recent check failed, if it did.
	LastError string `json:"lastError,omitempty" bson:"lastError,omitempty"`
	// FailureCount is consecutive failed checks; reset on success.
	FailureCount int `json:"failureCount,omitempty" bson:"failureCount,omitempty"`
}

type Frequency struct {
	Value int    `json:"value" bson:"value"`
	Unit  string `json:"unit" bson:"unit"` // minutes, hours, days
}

// Interval converts a Frequency into a duration, falling back to 5 minutes for
// a missing or unrecognised unit.
func (f Frequency) Interval() time.Duration {
	if f.Value <= 0 {
		return 5 * time.Minute
	}
	switch f.Unit {
	case "minutes":
		return time.Duration(f.Value) * time.Minute
	case "hours":
		return time.Duration(f.Value) * time.Hour
	case "days":
		return time.Duration(f.Value) * 24 * time.Hour
	default:
		return 5 * time.Minute
	}
}

type Duration struct {
	Type    string `json:"type" bson:"type"` // "forever", "until_date", "first_change"
	EndDate string `json:"endDate,omitempty" bson:"endDate,omitempty"`
}

// Ended reports whether an "until_date" duration has run out. A missing or
// unparseable end date never ends.
func (d *Duration) Ended(now time.Time) bool {
	if d == nil || d.Type != "until_date" {
		return false
	}
	for _, layout := range []string{time.RFC3339, "2006-01-02"} {
		if end, err := time.Parse(layout, d.EndDate); err == nil {
			return now.After(end)
		}
	}
	return false
}

type CreateMonitorRequest struct {
	WebsiteName        string    `json:"websiteName"`
	TargetType         string    `json:"targetType"`
	URL                string    `json:"url"`
	Selector           string    `json:"selector,omitempty"`
	Frequency          Frequency `json:"frequency,omitempty"`
	Duration           Duration  `json:"duration,omitempty"`
	AlertsEnabled      bool      `json:"alertsEnabled"`
	NotificationMethod string    `json:"notificationMethod,omitempty"`
	DetectionMode      string    `json:"detectionMode,omitempty"`
	DiffThreshold      float64   `json:"diffThreshold,omitempty"`
}

// UpdateMonitorRequest is a partial update: absent fields are left alone.
type UpdateMonitorRequest struct {
	WebsiteName   string    `json:"websiteName"`
	TargetType    string    `json:"targetType"`
	URL           string    `json:"url"`
	Selector      string    `json:"selector"`
	Frequency     Frequency `json:"frequency"`
	Duration      *Duration `json:"duration"`
	AlertsEnabled *bool     `json:"alertsEnabled"`
	// Status may be "active" (resume) or "paused".
	Status string `json:"status"`
}
