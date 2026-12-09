package security

import (
	"crypto/sha256"
	"encoding/hex"
	"math"
	"net"
	"net/http"
	"strings"
	"sync"
	"time"
)

const (
	DefaultWindow      = 10 * time.Minute
	DefaultMaxRequests = 15
	DuplicateCooldown  = 60 * time.Second
	MaxStoreEntries    = 10_000
)

type rateEntry struct {
	count       int
	windowStart time.Time
}

type Guard struct {
	mu          sync.Mutex
	trustProxy  bool
	rateLimits  map[string]rateEntry
	submissions map[string]time.Time
}

func NewGuard(trustProxy bool) *Guard {
	return &Guard{
		trustProxy:  trustProxy,
		rateLimits:  make(map[string]rateEntry),
		submissions: make(map[string]time.Time),
	}
}

func (g *Guard) ClientFingerprint(r *http.Request) string {
	if g.trustProxy {
		if ip := strings.TrimSpace(r.Header.Get("X-Real-IP")); ip != "" {
			return ip
		}
		if xff := r.Header.Get("X-Forwarded-For"); xff != "" {
			parts := strings.Split(xff, ",")
			for i := len(parts) - 1; i >= 0; i-- {
				if ip := strings.TrimSpace(parts[i]); ip != "" {
					return ip
				}
			}
		}
	}
	host, _, err := net.SplitHostPort(r.RemoteAddr)
	if err == nil && host != "" {
		return host
	}
	sum := sha256.Sum256([]byte(r.UserAgent()))
	return hex.EncodeToString(sum[:8])
}

func CheckHoneypot(value string) bool {
	return strings.TrimSpace(value) != ""
}

func (g *Guard) AllowRate(key string, maxReq int, window time.Duration) (bool, int) {
	g.mu.Lock()
	defer g.mu.Unlock()

	now := time.Now()
	if len(g.rateLimits) > 500 {
		for k, v := range g.rateLimits {
			if now.Sub(v.windowStart) > window {
				delete(g.rateLimits, k)
			}
		}
		if len(g.rateLimits) >= MaxStoreEntries {
			clear(g.rateLimits)
		}
	}

	rec, exists := g.rateLimits[key]
	if !exists || now.Sub(rec.windowStart) > window {
		g.rateLimits[key] = rateEntry{count: 1, windowStart: now}
		return true, 0
	}

	if rec.count >= maxReq {
		retry := int(math.Ceil((window - now.Sub(rec.windowStart)).Seconds()))
		if retry < 1 {
			retry = 1
		}
		return false, retry
	}

	rec.count++
	g.rateLimits[key] = rec
	return true, 0
}

func hashKey(raw string) string {
	sum := sha256.Sum256([]byte(raw))
	return hex.EncodeToString(sum[:])
}

func (g *Guard) cleanupSubmissionsLocked(now time.Time) {
	for k, ts := range g.submissions {
		if now.Sub(ts) > DuplicateCooldown {
			delete(g.submissions, k)
		}
	}
	if len(g.submissions) >= MaxStoreEntries {
		clear(g.submissions)
	}
}

func (g *Guard) IsDuplicate(payloadKey string) bool {
	g.mu.Lock()
	defer g.mu.Unlock()

	now := time.Now()
	g.cleanupSubmissionsLocked(now)
	ts, exists := g.submissions[hashKey(payloadKey)]
	return exists && now.Sub(ts) < DuplicateCooldown
}

func (g *Guard) RecordSubmission(payloadKey string) {
	g.mu.Lock()
	defer g.mu.Unlock()

	now := time.Now()
	g.cleanupSubmissionsLocked(now)
	g.submissions[hashKey(payloadKey)] = now
}
