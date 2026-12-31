# JustPing Backend

Go service backing JustPing: monitor and alert CRUD, the element-picker
renderer, and the visual-diff scheduler that actually detects changes.

## How detection works

Each monitor stores a CSS selector for the element a user pinned. The scheduler
periodically re-renders the page in a headless Chromium, screenshots just that
element, and compares it to the stored baseline pixel-by-pixel.

If more than `diffThreshold` of the pixels differ (default 0.5%), it writes an
alert with before / after / diff images and rolls the baseline forward. Pixel
comparison uses a YIQ colour-distance tolerance, which absorbs antialiasing and
subpixel font rendering rather than firing on every repaint.

A fixed 1280×900 viewport is used for every capture — a varying width would
reflow the page and register as a change on each check.

## Setup

```bash
cp .env.example .env     # then edit
go mod download
go run cmd/api/main.go
```

Listens on `PORT` (default `3002`).

### Browser

Capture needs a real Chromium. Resolution order:

1. `CHROME_CDP_URL` — attach to a running browser (e.g. a sidecar container)
2. `CHROME_BIN` — launch this binary
3. an installed Chrome/Chromium found on the system
4. go-rod's bundled download

Prefer 1–3. The bundled download has **no working source on linux/arm64**:
go-rod's platform table has no `linux_arm64` entry, and the Playwright arm64
mirror it falls back to now returns HTTP 400. The Docker image installs Debian's
chromium and sets `CHROME_BIN` for this reason.

Browser traffic goes through `internal/netguard`, which refuses connections to
private, loopback and metadata addresses. Set `ALLOW_PRIVATE_TARGETS=true` to
monitor local pages in development. This does not cover `CHROME_CDP_URL`.

The API starts without a browser — capture and `/api/render` are disabled, but
monitor and alert endpoints still serve.

## Endpoints

| Method | Path | Auth | Purpose |
|---|---|---|---|
| GET | `/api/monitors` | yes | List the user's monitors |
| POST | `/api/monitors/create` | yes | Create a monitor; seeds a baseline in the background |
| GET/PUT/DELETE | `/api/monitors/{id}` | yes | Fetch, update, or delete (also drops its alerts and screenshots) |
| GET | `/api/alerts` | yes | List alerts with screenshot URLs |
| POST | `/api/alerts/mark-checked` | yes | Mark all unread alerts read |
| GET | `/api/shots/{monitorID}/{file}.png` | yes | Serve a screenshot, scoped to its owner |
| GET | `/api/render?url=` | yes | Sanitised HTML for the element picker |
| GET | `/health` | no | Liveness, plus whether a browser is attached |

Sessions are verified against the auth service at `AUTH_SERVICE_URL`.

## Scheduler behaviour

- Wakes every 30s and claims up to 50 monitors whose `nextCheckAt` has passed.
- Runs `JUSTPING_WORKERS` checks concurrently (default 3).
- Adds up to 10% jitter to each interval so monitors don't run in lockstep.
- On failure: records the error, backs off linearly up to 6 hours, and parks the
  monitor in `error` after 5 consecutive failures.
- A monitor with duration `first_change` pauses itself after its first alert;
  `until_date` pauses once the end date passes.

## Layout

```
cmd/api            entrypoint, routes, graceful shutdown
internal/handlers  HTTP handlers
internal/scheduler periodic capture + diff loop
internal/renderer  headless browser: page render and element capture
internal/imagediff PNG comparison
internal/shots     screenshot storage on disk
internal/models    Monitor and Alert documents
internal/database  MongoDB connection
internal/auth      session verification
```
