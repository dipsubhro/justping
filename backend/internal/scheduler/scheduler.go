// Package scheduler periodically re-captures each active monitor and raises an
// alert when the pinned element changes visually.
package scheduler

import (
	"context"
	"log"
	"math/rand"
	"os"
	"strconv"
	"sync"
	"time"

	"justping/backend/internal/database"
	"justping/backend/internal/imagediff"
	"justping/backend/internal/models"
	"justping/backend/internal/renderer"
	"justping/backend/internal/shots"

	"go.mongodb.org/mongo-driver/bson"
	"go.mongodb.org/mongo-driver/bson/primitive"
	"go.mongodb.org/mongo-driver/mongo/options"
)

const (
	// How often we look for monitors that have come due.
	defaultTick = 30 * time.Second
	// Upper bound on monitors pulled per tick, so a large backlog drains over
	// several ticks instead of flooding the worker pool.
	batchLimit = 50
	// Consecutive failures before a monitor is parked in "error".
	maxFailures = 5
)

// Scheduler owns the periodic capture loop.
type Scheduler struct {
	store   *shots.Store
	tick    time.Duration
	workers int

	stop     chan struct{}
	stopOnce sync.Once
	wg       sync.WaitGroup
}

// New builds a Scheduler. Worker count comes from JUSTPING_WORKERS and defaults
// to 3 — each worker drives a full page render, so this is deliberately low.
func New(store *shots.Store) *Scheduler {
	workers := 3
	if v := os.Getenv("JUSTPING_WORKERS"); v != "" {
		if n, err := strconv.Atoi(v); err == nil && n > 0 {
			workers = n
		}
	}
	return &Scheduler{
		store:   store,
		tick:    defaultTick,
		workers: workers,
		stop:    make(chan struct{}),
	}
}

// Start begins the background loop.
func (s *Scheduler) Start() {
	s.wg.Add(1)
	go func() {
		defer s.wg.Done()
		log.Printf("[scheduler] started (tick=%s, workers=%d)", s.tick, s.workers)

		ticker := time.NewTicker(s.tick)
		defer ticker.Stop()

		for {
			select {
			case <-s.stop:
				log.Println("[scheduler] stopped")
				return
			case <-ticker.C:
				s.runOnce()
			}
		}
	}()
}

// Stop halts the loop and waits for the current pass to finish.
func (s *Scheduler) Stop() {
	s.stopOnce.Do(func() { close(s.stop) })
	s.wg.Wait()
}

// runOnce processes every monitor that is currently due.
func (s *Scheduler) runOnce() {
	if !renderer.Available() {
		// Without a browser there is nothing to capture. Say so once per tick
		// rather than marking every monitor as failed.
		log.Println("[scheduler] skipping pass: no browser available")
		return
	}

	ctx, cancel := context.WithTimeout(context.Background(), 10*time.Minute)
	defer cancel()

	due, err := s.dueMonitors(ctx)
	if err != nil {
		log.Printf("[scheduler] failed to load due monitors: %v", err)
		return
	}
	if len(due) == 0 {
		return
	}

	log.Printf("[scheduler] %d monitor(s) due", len(due))

	sem := make(chan struct{}, s.workers)
	var wg sync.WaitGroup

	for _, m := range due {
		select {
		case <-s.stop:
			wg.Wait()
			return
		default:
		}

		wg.Add(1)
		sem <- struct{}{}
		go func(monitor models.Monitor) {
			defer wg.Done()
			defer func() { <-sem }()
			defer func() {
				if r := recover(); r != nil {
					log.Printf("[scheduler] panic checking monitor %s: %v", monitor.ID.Hex(), r)
				}
			}()
			s.checkMonitor(ctx, monitor)
		}(m)
	}

	wg.Wait()
}

func (s *Scheduler) dueMonitors(ctx context.Context) ([]models.Monitor, error) {
	collection := database.GetMonitorsCollection()
	now := time.Now()

	filter := bson.M{
		"status": "active",
		"$or": []bson.M{
			{"nextCheckAt": bson.M{"$lte": now}},
			{"nextCheckAt": bson.M{"$exists": false}},
			{"nextCheckAt": nil},
		},
	}

	opts := options.Find().
		SetSort(bson.D{{Key: "nextCheckAt", Value: 1}}).
		SetLimit(batchLimit)

	cursor, err := collection.Find(ctx, filter, opts)
	if err != nil {
		return nil, err
	}
	defer cursor.Close(ctx)

	var monitors []models.Monitor
	if err := cursor.All(ctx, &monitors); err != nil {
		return nil, err
	}
	return monitors, nil
}

// checkMonitor captures the monitor once and reconciles the result.
func (s *Scheduler) checkMonitor(ctx context.Context, m models.Monitor) {
	id := m.ID.Hex()

	png, err := renderer.CaptureElement(renderer.CaptureOptions{
		URL:      m.URL,
		Selector: m.Selector,
	})
	if err != nil {
		log.Printf("[scheduler] capture failed for %s (%s): %v", id, m.URL, err)
		s.recordFailure(ctx, m, err.Error())
		return
	}

	// First successful capture just establishes the baseline.
	if m.BaselineKey == "" {
		key, err := s.store.Put(id, shots.BaselineName, png)
		if err != nil {
			log.Printf("[scheduler] failed to store baseline for %s: %v", id, err)
			s.recordFailure(ctx, m, err.Error())
			return
		}
		s.recordSuccess(ctx, m, bson.M{"baselineKey": key})
		log.Printf("[scheduler] baseline captured for %s", id)
		return
	}

	baseline, err := s.store.Get(m.BaselineKey)
	if err != nil {
		// Baseline file vanished — re-seed rather than alerting spuriously.
		log.Printf("[scheduler] baseline missing for %s, re-seeding: %v", id, err)
		key, putErr := s.store.Put(id, shots.BaselineName, png)
		if putErr != nil {
			s.recordFailure(ctx, m, putErr.Error())
			return
		}
		s.recordSuccess(ctx, m, bson.M{"baselineKey": key})
		return
	}

	result, err := imagediff.Compare(baseline, png, m.DiffThreshold)
	if err != nil {
		log.Printf("[scheduler] diff failed for %s: %v", id, err)
		s.recordFailure(ctx, m, err.Error())
		return
	}

	if !result.Changed {
		s.recordSuccess(ctx, m, nil)
		return
	}

	log.Printf("[scheduler] change detected on %s: %.4f%% of pixels", id, result.Ratio*100)

	extra := bson.M{"hasChanged": true}

	if m.AlertsEnabled {
		if err := s.raiseAlert(ctx, m, baseline, png, result); err != nil {
			log.Printf("[scheduler] failed to raise alert for %s: %v", id, err)
		}
	}

	// Roll the baseline forward so the next check compares against what the
	// page looks like now, not what it looked like before the change.
	if key, err := s.store.Put(id, shots.BaselineName, png); err == nil {
		extra["baselineKey"] = key
	} else {
		log.Printf("[scheduler] failed to roll baseline for %s: %v", id, err)
	}

	// A "first_change" monitor has done its job.
	if m.Duration != nil && m.Duration.Type == "first_change" {
		extra["status"] = "paused"
	}

	s.recordSuccess(ctx, m, extra)
}

// raiseAlert persists before/after/diff images and writes the alert document.
func (s *Scheduler) raiseAlert(ctx context.Context, m models.Monitor, before, after []byte, result *imagediff.Result) error {
	id := m.ID.Hex()

	beforeKey, err := s.store.Put(id, shots.TimestampedName("before"), before)
	if err != nil {
		return err
	}
	afterKey, err := s.store.Put(id, shots.TimestampedName("after"), after)
	if err != nil {
		return err
	}

	var diffKey string
	if len(result.DiffPNG) > 0 {
		if k, err := s.store.Put(id, shots.TimestampedName("diff"), result.DiffPNG); err == nil {
			diffKey = k
		}
	}

	alert := models.Alert{
		ID:          primitive.NewObjectID(),
		UserID:      m.UserID,
		MonitorID:   m.ID,
		Checked:     false,
		ReceivedAt:  time.Now(),
		URL:         m.URL,
		Selector:    m.Selector,
		DiffRatio:   result.Ratio,
		SizeChanged: result.SizeChanged,
		BeforeKey:   beforeKey,
		AfterKey:    afterKey,
		DiffKey:     diffKey,
	}

	_, err = database.GetAlertsCollection().InsertOne(ctx, alert)
	return err
}

// recordSuccess clears error state and schedules the next check.
func (s *Scheduler) recordSuccess(ctx context.Context, m models.Monitor, extra bson.M) {
	now := time.Now()
	set := bson.M{
		"lastChecked": now,
		"updatedAt":   now,
		"nextCheckAt": nextCheck(now, m),
		"failureCount": 0,
	}
	for k, v := range extra {
		set[k] = v
	}

	// Honour an end date once the monitor has run its course.
	if m.Duration != nil && m.Duration.Type == "until_date" && m.Duration.EndDate != "" {
		if end, err := parseEndDate(m.Duration.EndDate); err == nil && now.After(end) {
			set["status"] = "paused"
		}
	}

	update := bson.M{"$set": set, "$unset": bson.M{"lastError": ""}}
	if _, err := database.GetMonitorsCollection().UpdateOne(ctx, bson.M{"_id": m.ID}, update); err != nil {
		log.Printf("[scheduler] failed to update monitor %s: %v", m.ID.Hex(), err)
	}
}

// recordFailure applies linear backoff and parks the monitor after repeated failures.
func (s *Scheduler) recordFailure(ctx context.Context, m models.Monitor, reason string) {
	now := time.Now()
	failures := m.FailureCount + 1

	// Back off linearly so a site that's down doesn't get hammered.
	backoff := m.Frequency.Interval() * time.Duration(failures)
	if max := 6 * time.Hour; backoff > max {
		backoff = max
	}

	set := bson.M{
		"lastChecked":  now,
		"updatedAt":    now,
		"lastError":    truncate(reason, 500),
		"failureCount": failures,
		"nextCheckAt":  now.Add(backoff),
	}
	if failures >= maxFailures {
		set["status"] = "error"
		log.Printf("[scheduler] monitor %s parked after %d consecutive failures", m.ID.Hex(), failures)
	}

	if _, err := database.GetMonitorsCollection().UpdateOne(ctx, bson.M{"_id": m.ID}, bson.M{"$set": set}); err != nil {
		log.Printf("[scheduler] failed to record failure for %s: %v", m.ID.Hex(), err)
	}
}

// nextCheck adds the monitor's interval plus up to 10% jitter, so monitors
// created together don't permanently run in lockstep.
func nextCheck(from time.Time, m models.Monitor) time.Time {
	interval := m.Frequency.Interval()
	jitter := time.Duration(rand.Int63n(int64(interval/10) + 1))
	return from.Add(interval + jitter)
}

func parseEndDate(s string) (time.Time, error) {
	for _, layout := range []string{time.RFC3339, "2006-01-02"} {
		if t, err := time.Parse(layout, s); err == nil {
			return t, nil
		}
	}
	return time.Time{}, os.ErrInvalid
}

func truncate(s string, n int) string {
	if len(s) <= n {
		return s
	}
	return s[:n]
}
