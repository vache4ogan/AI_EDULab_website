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
	count     int
	expiresAt time.Time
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
		// The HTTPS ingress must replace this with a single peer address.
		if ip := net.ParseIP(strings.TrimSpace(r.Header.Get("X-Forwarded-For"))); ip != nil {
			return ip.String()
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
			if !now.Before(v.expiresAt) {
				delete(g.rateLimits, k)
			}
		}
	}

	rec, exists := g.rateLimits[key]
	if !exists || !now.Before(rec.expiresAt) {
		if !exists && len(g.rateLimits) >= MaxStoreEntries {
			return false, 1
		}
		g.rateLimits[key] = rateEntry{count: 1, expiresAt: now.Add(window)}
		return true, 0
	}

	if rec.count >= maxReq {
		retry := int(math.Ceil(rec.expiresAt.Sub(now).Seconds()))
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

// ReserveSubmission excludes concurrent submissions until the caller reports
// whether persistence succeeded. A failed write releases the key for retry.
func (g *Guard) ReserveSubmission(payloadKey string) (finish func(saved bool), allowed bool) {
	g.mu.Lock()
	defer g.mu.Unlock()

	now := time.Now()
	for key, until := range g.submissions {
		if !until.IsZero() && !now.Before(until) {
			delete(g.submissions, key)
		}
	}

	key := hashKey(payloadKey)
	if _, exists := g.submissions[key]; exists || len(g.submissions) >= MaxStoreEntries {
		return nil, false
	}
	g.submissions[key] = time.Time{}
	return func(saved bool) {
		g.mu.Lock()
		defer g.mu.Unlock()
		if saved {
			g.submissions[key] = time.Now().Add(DuplicateCooldown)
		} else {
			delete(g.submissions, key)
		}
	}, true
}
