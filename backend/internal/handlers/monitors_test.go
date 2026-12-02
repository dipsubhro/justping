package handlers

import (
	"testing"
	"time"

	"justping/backend/internal/models"

	"go.mongodb.org/mongo-driver/bson"
)

var testNow = time.Date(2026, 6, 15, 12, 0, 0, 0, time.UTC)

func mustUpdate(t *testing.T, m models.Monitor, req models.UpdateMonitorRequest) (set, unset bson.M) {
	t.Helper()
	update, err := buildMonitorUpdate(m, req, testNow)
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	unset, _ = update["$unset"].(bson.M)
	return update["$set"].(bson.M), unset
}

func TestResumeClearsFailuresAndChecksNow(t *testing.T) {
	m := models.Monitor{Status: "error", FailureCount: 5, LastError: "timeout", LastChecked: testNow.Add(-time.Hour)}
	set, unset := mustUpdate(t, m, models.UpdateMonitorRequest{Status: "active"})

	if set["status"] != "active" || set["failureCount"] != 0 || set["nextCheckAt"] != testNow {
		t.Fatalf("unexpected set: %v", set)
	}
	if _, ok := unset["lastError"]; !ok {
		t.Fatal("lastError should be cleared")
	}
}

func TestResumeRespectsMinimumGap(t *testing.T) {
	last := testNow.Add(-minCheckGap / 2)
	set, _ := mustUpdate(t, models.Monitor{LastChecked: last}, models.UpdateMonitorRequest{Status: "active"})
	if set["nextCheckAt"] != last.Add(minCheckGap) {
		t.Fatalf("nextCheckAt = %v", set["nextCheckAt"])
	}
}

func TestResumeAfterEndDateNeedsNewDuration(t *testing.T) {
	m := models.Monitor{Duration: &models.Duration{Type: "until_date", EndDate: "2026-06-01"}}
	if _, err := buildMonitorUpdate(m, models.UpdateMonitorRequest{Status: "active"}, testNow); err == nil {
		t.Fatal("expected an error for a finished monitor")
	}
	mustUpdate(t, m, models.UpdateMonitorRequest{Status: "active", Duration: &models.Duration{Type: "forever"}})
}

func TestPartialUpdateLeavesOtherFieldsAlone(t *testing.T) {
	off := false
	m := models.Monitor{Frequency: models.Frequency{Value: 1, Unit: "hours"}}
	set, _ := mustUpdate(t, m, models.UpdateMonitorRequest{AlertsEnabled: &off, Frequency: m.Frequency})
	if len(set) != 2 || set["alertsEnabled"] != false {
		t.Fatalf("expected only updatedAt and alertsEnabled, got %v", set)
	}
}

func TestFrequencyChangeReschedules(t *testing.T) {
	m := models.Monitor{Frequency: models.Frequency{Value: 24, Unit: "hours"}}
	set, _ := mustUpdate(t, m, models.UpdateMonitorRequest{Frequency: models.Frequency{Value: 5, Unit: "minutes"}})
	if set["nextCheckAt"] != testNow.Add(5*time.Minute) {
		t.Fatalf("nextCheckAt = %v", set["nextCheckAt"])
	}
}

func TestInvalidStatusRejected(t *testing.T) {
	if _, err := buildMonitorUpdate(models.Monitor{}, models.UpdateMonitorRequest{Status: "error"}, testNow); err == nil {
		t.Fatal("expected an error")
	}
}
