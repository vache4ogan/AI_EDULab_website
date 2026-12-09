package auth

import (
	"crypto/hmac"
	"crypto/sha256"
	"crypto/subtle"
	"encoding/base64"
	"encoding/json"
	"net/http"
	"strings"
	"time"

	"github.com/vache4ogan/AI_EDULab_website/backend/internal/config"
)

const (
	CookieName = "iu_lab_faculty_session"
	SessionTTL = 12 * time.Hour
)

type Service struct {
	cfg config.Config
}

func New(cfg config.Config) *Service {
	return &Service{cfg: cfg}
}

func (s *Service) IsConfigured() bool {
	return s.cfg.AuthConfigured
}

func (s *Service) IsDemoPasswordMode() bool {
	return s.cfg.UsingDemoPass
}

func timingSafeEqual(a, b string) bool {
	hashA := sha256.Sum256([]byte(a))
	hashB := sha256.Sum256([]byte(b))
	return subtle.ConstantTimeCompare(hashA[:], hashB[:]) == 1
}

func (s *Service) sign(payload string) string {
	mac := hmac.New(sha256.New, []byte(s.cfg.SessionSecret))
	mac.Write([]byte(payload))
	return base64.RawURLEncoding.EncodeToString(mac.Sum(nil))
}

func (s *Service) VerifyPassword(input string) bool {
	if !s.cfg.AuthConfigured {
		return false
	}
	return timingSafeEqual(input, s.cfg.FacultyPassword)
}

type sessionPayload struct {
	Role string `json:"role"`
	Exp  int64  `json:"exp"`
}

func (s *Service) CreateSessionToken() (string, error) {
	p := sessionPayload{
		Role: "faculty",
		Exp:  time.Now().Add(SessionTTL).UnixMilli(),
	}
	raw, err := json.Marshal(p)
	if err != nil {
		return "", err
	}
	encoded := base64.RawURLEncoding.EncodeToString(raw)
	sig := s.sign(encoded)
	return encoded + "." + sig, nil
}

func (s *Service) VerifySessionToken(token string) bool {
	if token == "" || !s.cfg.AuthConfigured {
		return false
	}
	parts := strings.Split(token, ".")
	if len(parts) != 2 {
		return false
	}
	expectedSig := s.sign(parts[0])
	if !timingSafeEqual(parts[1], expectedSig) {
		return false
	}
	raw, err := base64.RawURLEncoding.DecodeString(parts[0])
	if err != nil {
		return false
	}
	var p sessionPayload
	if err := json.Unmarshal(raw, &p); err != nil {
		return false
	}
	return p.Role == "faculty" && p.Exp > time.Now().UnixMilli()
}

func (s *Service) IsAuthenticated(r *http.Request) bool {
	c, err := r.Cookie(CookieName)
	if err != nil {
		return false
	}
	return s.VerifySessionToken(c.Value)
}

func (s *Service) SetSessionCookie(w http.ResponseWriter, token string) {
	http.SetCookie(w, &http.Cookie{
		Name:     CookieName,
		Value:    token,
		Path:     "/",
		HttpOnly: true,
		SameSite: http.SameSiteLaxMode,
		Secure:   s.cfg.IsProd(),
		MaxAge:   int(SessionTTL.Seconds()),
	})
}

func (s *Service) ClearSessionCookie(w http.ResponseWriter) {
	http.SetCookie(w, &http.Cookie{
		Name:     CookieName,
		Value:    "",
		Path:     "/",
		HttpOnly: true,
		SameSite: http.SameSiteLaxMode,
		Secure:   s.cfg.IsProd(),
		MaxAge:   -1,
	})
}
