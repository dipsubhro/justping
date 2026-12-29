package models

import (
	"time"

	"go.mongodb.org/mongo-driver/bson"
	"go.mongodb.org/mongo-driver/bson/primitive"
)

// Alert represents a detected visual change on a monitored element.
type Alert struct {
	ID         primitive.ObjectID `json:"_id" bson:"_id,omitempty"`
	UserID     string             `json:"userId" bson:"userId"`
	MonitorID  primitive.ObjectID `json:"monitorId" bson:"monitorId"`
	Checked    bool               `json:"checked" bson:"checked"`
	ReceivedAt time.Time          `json:"receivedAt" bson:"receivedAt"`

	// URL and Selector are denormalised so an alert still reads correctly after
	// the monitor is edited or deleted.
	URL      string `json:"url,omitempty" bson:"url,omitempty"`
	Selector string `json:"selector,omitempty" bson:"selector,omitempty"`

	// DiffRatio is the fraction of pixels that changed, 0..1.
	DiffRatio float64 `json:"diffRatio" bson:"diffRatio"`
	// SizeChanged is true when the element's dimensions changed, in which case
	// no pixel diff image exists.
	SizeChanged bool `json:"sizeChanged,omitempty" bson:"sizeChanged,omitempty"`

	// Screenshot keys, resolved to URLs in AlertResponse.
	BeforeKey string `json:"-" bson:"beforeKey,omitempty"`
	AfterKey  string `json:"-" bson:"afterKey,omitempty"`
	DiffKey   string `json:"-" bson:"diffKey,omitempty"`

	// Payload retains webhook bodies from the pre-visual-diff implementation so
	// older alerts still render.
	Payload bson.Raw `json:"-" bson:"payload,omitempty"`
}

// AlertResponse is the JSON shape returned to the dashboard.
type AlertResponse struct {
	ID          primitive.ObjectID `json:"_id"`
	UserID      string             `json:"userId"`
	MonitorID   primitive.ObjectID `json:"monitorId"`
	MonitorName string             `json:"monitorName,omitempty"`
	Checked     bool               `json:"checked"`
	ReceivedAt  time.Time          `json:"receivedAt"`

	URL      string `json:"url,omitempty"`
	Selector string `json:"selector,omitempty"`

	DiffRatio   float64 `json:"diffRatio"`
	SizeChanged bool    `json:"sizeChanged,omitempty"`

	BeforeURL string `json:"beforeUrl,omitempty"`
	AfterURL  string `json:"afterUrl,omitempty"`
	DiffURL   string `json:"diffUrl,omitempty"`

	// Payload is only populated for legacy webhook alerts.
	Payload map[string]any `json:"payload,omitempty"`
}
