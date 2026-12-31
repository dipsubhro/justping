# Build stage
FROM golang:1.21-alpine AS builder

WORKDIR /app

# Install git for potential private dependencies
RUN apk add --no-cache git

# Copy go mod files
COPY go.mod go.sum ./

# Download dependencies
RUN go mod download

# Copy source code
COPY . .

# Build the application
RUN CGO_ENABLED=0 GOOS=linux go build -a -installsuffix cgo -o main ./cmd/api

# Runtime stage
#
# Debian rather than Alpine on purpose. The scheduler needs a real Chromium, and
# go-rod's bundled download is not an option here: its platform table has no
# linux_arm64 entry, and the Playwright arm64 mirror it falls back to now
# returns HTTP 400. Debian ships a genuine arm64 chromium package, and the
# downloaded build is glibc-linked anyway, so it could never run on musl.
FROM debian:bookworm-slim

WORKDIR /app

RUN apt-get update && apt-get install -y --no-install-recommends \
        chromium \
        ca-certificates \
        fonts-liberation \
        fonts-dejavu-core \
    && rm -rf /var/lib/apt/lists/*

# Point go-rod at the distro browser so it never attempts a download.
ENV CHROME_BIN=/usr/bin/chromium
ENV SCREENSHOT_DIR=/app/data/screenshots

# Copy binary from builder
COPY --from=builder /app/main .

# Chromium runs with --no-sandbox, so never run it as root.
RUN useradd --create-home app \
    && mkdir -p /app/data/screenshots \
    && chown -R app:app /app/data
USER app

# Expose port
EXPOSE 3002

# Run the binary
CMD ["./main"]
