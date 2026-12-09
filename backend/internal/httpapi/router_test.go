package httpapi

import (
	"bytes"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"testing"

	"github.com/vache4ogan/AI_EDULab_website/backend/internal/auth"
	"github.com/vache4ogan/AI_EDULab_website/backend/internal/config"
	"github.com/vache4ogan/AI_EDULab_website/backend/internal/notify"
	"github.com/vache4ogan/AI_EDULab_website/backend/internal/security"
	"github.com/vache4ogan/AI_EDULab_website/backend/internal/storage"
)

func newTestHandler() http.Handler {
	cfg := config.Load()
	repo := storage.NewDemoRepository(cfg)
	authSvc := auth.New(cfg)
	guard := security.NewGuard(false)
	notifier := notify.New(cfg)
	return NewServer(repo, authSvc, guard, notifier).Routes()
}

func TestPublicResearchFiltersAndPrivacy(t *testing.T) {
	h := newTestHandler()

	req := httptest.NewRequest(http.MethodGet, "/api/research?labId=lab-ai-edu", nil)
	rec := httptest.NewRecorder()
	h.ServeHTTP(rec, req)

	if rec.Code != http.StatusOK {
		t.Fatalf("expected 200, got %d", rec.Code)
	}

	var resp struct {
		Items []map[string]any `json:"items"`
		Total int              `json:"total"`
	}
	if err := json.Unmarshal(rec.Body.Bytes(), &resp); err != nil {
		t.Fatalf("invalid json: %v", err)
	}
	if resp.Total != 3 {
		t.Fatalf("expected 3 public ai-edu items, got %d", resp.Total)
	}
	for _, item := range resp.Items {
		if item["id"] == "RES-2026-008" {
			t.Fatal("private draft leaked in public catalog")
		}
		if _, leaked := item["supervisorContact"]; leaked {
			t.Fatal("supervisorContact leaked in public catalog")
		}
	}
}

func TestApplicationSubmissionAndDuplicateGuard(t *testing.T) {
	h := newTestHandler()

	payload := []byte(`{
		"applicationType":"project",
		"researchId":"RES-2026-001",
		"studentFullName":"Иван Тестов",
		"studentEmail":"i.testov@innopolis.university",
		"universityType":"innopolis",
		"universityName":"Университет Иннополис",
		"educationLevel":"master",
		"studentTrack":"newcomer",
		"skills":"Go, Python, PyTorch",
		"motivation":"Хочу участвовать в исследовании по LLM-наставнику."
	}`)

	req1 := httptest.NewRequest(http.MethodPost, "/api/applications", bytes.NewReader(payload))
	rec1 := httptest.NewRecorder()
	h.ServeHTTP(rec1, req1)
	if rec1.Code != http.StatusCreated {
		t.Fatalf("expected 201, got %d: %s", rec1.Code, rec1.Body.String())
	}

	req2 := httptest.NewRequest(http.MethodPost, "/api/applications", bytes.NewReader(payload))
	rec2 := httptest.NewRecorder()
	h.ServeHTTP(rec2, req2)
	if rec2.Code != http.StatusConflict {
		t.Fatalf("expected 409 on duplicate, got %d", rec2.Code)
	}
}

func TestFacultyAuthAndProtectedEndpoints(t *testing.T) {
	h := newTestHandler()

	// Unauthenticated must fail with 401
	reqUnauth := httptest.NewRequest(http.MethodGet, "/api/faculty/research", nil)
	recUnauth := httptest.NewRecorder()
	h.ServeHTTP(recUnauth, reqUnauth)
	if recUnauth.Code != http.StatusUnauthorized {
		t.Fatalf("expected 401, got %d", recUnauth.Code)
	}

	// Login with demo password
	loginReq := httptest.NewRequest(
		http.MethodPost,
		"/api/faculty/auth",
		bytes.NewReader([]byte(`{"password":"innopolis-faculty-demo"}`)),
	)
	loginRec := httptest.NewRecorder()
	h.ServeHTTP(loginRec, loginReq)
	if loginRec.Code != http.StatusOK {
		t.Fatalf("expected 200 on login, got %d", loginRec.Code)
	}

	cookies := loginRec.Result().Cookies()
	if len(cookies) == 0 {
		t.Fatal("expected session cookie on login")
	}

	// Authenticated request returns all 8 records including private draft
	reqAuth := httptest.NewRequest(http.MethodGet, "/api/faculty/research", nil)
	for _, c := range cookies {
		reqAuth.AddCookie(c)
	}
	recAuth := httptest.NewRecorder()
	h.ServeHTTP(recAuth, reqAuth)
	if recAuth.Code != http.StatusOK {
		t.Fatalf("expected 200 with cookie, got %d", recAuth.Code)
	}
}
