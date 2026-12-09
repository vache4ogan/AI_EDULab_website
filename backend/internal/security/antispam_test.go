package security

import (
	"fmt"
	"net/http/httptest"
	"testing"
	"time"
)

func TestRateCleanupPreservesLongerWindows(t *testing.T) {
	guard := NewGuard(false)
	guard.rateLimits["login"] = rateEntry{count: 5, expiresAt: time.Now().Add(4 * time.Minute)}
	for i := 0; i < 501; i++ {
		guard.rateLimits[fmt.Sprint(i)] = rateEntry{expiresAt: time.Now().Add(-time.Minute)}
	}
	guard.AllowRate("app", DefaultMaxRequests, DefaultWindow)
	if allowed, _ := guard.AllowRate("login", 5, 15*time.Minute); allowed {
		t.Fatal("application rate cleanup reset an active login limit")
	}
	if got := len(guard.rateLimits); got != 2 {
		t.Fatalf("expected two active entries, got %d", got)
	}
}

func TestReserveSubmissionLifecycle(t *testing.T) {
	guard := NewGuard(false)
	finish, allowed := guard.ReserveSubmission("application")
	if !allowed {
		t.Fatal("first submission was rejected")
	}
	if _, allowed := guard.ReserveSubmission("application"); allowed {
		t.Fatal("pending submission did not reserve the key")
	}
	finish(false)
	finish, allowed = guard.ReserveSubmission("application")
	if !allowed {
		t.Fatal("failed write did not release its key")
	}
	finish(true)
	if _, allowed := guard.ReserveSubmission("application"); allowed {
		t.Fatal("successful write did not start the cooldown")
	}
}

func TestClientFingerprintBehindProxy(t *testing.T) {
	r := httptest.NewRequest("GET", "/", nil)
	r.RemoteAddr = "192.0.2.1:1234"
	r.Header.Set("X-Real-IP", "192.0.2.5")
	r.Header.Set("X-Forwarded-For", "192.0.2.2")
	if got := NewGuard(false).ClientFingerprint(r); got != "192.0.2.1" {
		t.Fatalf("expected peer address, got %s", got)
	}
	trusted := NewGuard(true)
	if got := trusted.ClientFingerprint(r); got != "192.0.2.2" {
		t.Fatalf("expected trusted ingress address, got %s", got)
	}
	r.Header.Set("X-Forwarded-For", "192.0.2.3, 192.0.2.2")
	if got := trusted.ClientFingerprint(r); got != "192.0.2.1" {
		t.Fatalf("expected peer address for a chain, got %s", got)
	}
}
