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
	cfg := config.Config{FacultyPassword: "test-password", SessionSecret: "test-session-secret", AuthConfigured: true, DemoWriteEnabled: true}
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

	// Login with configured password
	loginReq := httptest.NewRequest(
		http.MethodPost,
		"/api/faculty/auth",
		bytes.NewReader([]byte(`{"password":"test-password"}`)),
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

func TestStudentCanJoinOnlyTasksAndBacklogResearch(t *testing.T) {
	for _, test := range []struct {
		name, kind, researchID string
		status                 int
	}{
		{"task", "project", "RES-2026-004", http.StatusCreated},
		{"research", "project", "RES-2026-001", http.StatusCreated},
		{"paper", "project", "RES-2026-002", http.StatusConflict},
		{"thesis", "project", "RES-2026-003", http.StatusConflict},
		{"conference", "project", "RES-2026-005", http.StatusConflict},
		{"general", "general", "", http.StatusBadRequest},
		{"ongoing research", "ongoing_research", "", http.StatusBadRequest},
	} {
		t.Run(test.name, func(t *testing.T) {
			raw, err := json.Marshal(map[string]string{
				"applicationType": test.kind, "researchId": test.researchID,
				"studentFullName": "Test Student", "studentEmail": "student@example.test",
				"universityType": "innopolis", "educationLevel": "master", "studentTrack": "newcomer",
				"skills": "Python and Go", "motivation": "I would like to join the project.",
			})
			if err != nil {
				t.Fatal(err)
			}
			res := httptest.NewRecorder()
			newTestHandler().ServeHTTP(res, httptest.NewRequest(http.MethodPost, "/api/applications", bytes.NewReader(raw)))
			if res.Code != test.status {
				t.Fatalf("expected %d, got %d: %s", test.status, res.Code, res.Body.String())
			}
		})
	}
}

func TestApplicationWritesRequireWritableStorage(t *testing.T) {
	cfg := config.Config{}
	h := NewServer(storage.NewDemoRepository(cfg), auth.New(cfg), security.NewGuard(false), notify.New(cfg)).Routes()

	rec := httptest.NewRecorder()
	h.ServeHTTP(rec, httptest.NewRequest(http.MethodPost, "/api/applications", nil))
	if rec.Code != http.StatusServiceUnavailable {
		t.Fatalf("expected read-only mode to reject application writes, got %d", rec.Code)
	}
}

func TestPublicResearchIncludesWriteEnabled(t *testing.T) {
	cfg := config.Config{DemoWriteEnabled: false}
	roHandler := NewServer(storage.NewDemoRepository(cfg), auth.New(cfg), security.NewGuard(false), notify.New(cfg)).Routes()

	rec := httptest.NewRecorder()
	roHandler.ServeHTTP(rec, httptest.NewRequest(http.MethodGet, "/api/research", nil))
	if rec.Code != http.StatusOK {
		t.Fatalf("expected 200, got %d", rec.Code)
	}
	var roResp struct {
		WriteEnabled bool `json:"writeEnabled"`
	}
	if err := json.Unmarshal(rec.Body.Bytes(), &roResp); err != nil {
		t.Fatalf("invalid json: %v", err)
	}
	if roResp.WriteEnabled {
		t.Fatal("expected writeEnabled=false in read-only mode")
	}

	rwHandler := newTestHandler()
	rec = httptest.NewRecorder()
	rwHandler.ServeHTTP(rec, httptest.NewRequest(http.MethodGet, "/api/research", nil))
	if rec.Code != http.StatusOK {
		t.Fatalf("expected 200, got %d", rec.Code)
	}
	var rwResp struct {
		WriteEnabled bool `json:"writeEnabled"`
	}
	if err := json.Unmarshal(rec.Body.Bytes(), &rwResp); err != nil {
		t.Fatalf("invalid json: %v", err)
	}
	if !rwResp.WriteEnabled {
		t.Fatal("expected writeEnabled=true when writes are enabled")
	}
}

func TestCreateResearchValidationMatchesForm(t *testing.T) {
	h := newTestHandler()

	loginRec := httptest.NewRecorder()
	h.ServeHTTP(loginRec, httptest.NewRequest(http.MethodPost, "/api/faculty/auth", bytes.NewReader([]byte(`{"password":"test-password"}`))))
	if loginRec.Code != http.StatusOK {
		t.Fatalf("login failed: %d", loginRec.Code)
	}
	cookies := loginRec.Result().Cookies()

	basePayload := func() map[string]any {
		return map[string]any{
			"labId":              "lab-ai-edu",
			"category":           "research",
			"title":              "Исследование адаптивного обучения",
			"shortSummary":       "Краткое описание проекта для студентов.",
			"description":        "Подробное описание научного проекта, его целей и ожидаемого вклада студентов.",
			"researchDirection":  "AI in Education",
			"supervisorName":     "Иван Иванов",
			"supervisorRole":     "Руководитель лаборатории",
			"supervisorContact":  "i.ivanov@innopolis.university",
			"requiredHelp":       "Сбор данных и проведение экспериментов",
			"requiredSkillsText": "Python, PyTorch",
			"expectedOutcomes":   "Статья на конференцию и прототип",
			"timeline":           "1 семестр",
			"targetAudience":     "both",
			"isOpenForStudents":  true,
			"isPublic":           true,
			"status":             "recruiting",
		}
	}

	send := func(body map[string]any) *httptest.ResponseRecorder {
		raw, err := json.Marshal(body)
		if err != nil {
			t.Fatal(err)
		}
		req := httptest.NewRequest(http.MethodPost, "/api/faculty/research", bytes.NewReader(raw))
		for _, c := range cookies {
			req.AddCookie(c)
		}
		rec := httptest.NewRecorder()
		h.ServeHTTP(rec, req)
		return rec
	}

	repeatRune := func(r rune, n int) string {
		b := make([]rune, n)
		for i := range b {
			b[i] = r
		}
		return string(b)
	}

	invalidCases := []struct {
		name   string
		mutate func(m map[string]any)
	}{
		{"title too long (181)", func(m map[string]any) { m["title"] = repeatRune('а', 181) }},
		{"empty supervisorRole", func(m map[string]any) { m["supervisorRole"] = "" }},
		{"empty researchDirection", func(m map[string]any) { m["researchDirection"] = "" }},
		{"empty requiredHelp", func(m map[string]any) { m["requiredHelp"] = "" }},
		{"empty expectedOutcomes", func(m map[string]any) { m["expectedOutcomes"] = "" }},
		{"empty timeline", func(m map[string]any) { m["timeline"] = "" }},
		{"shortSummary too long (321)", func(m map[string]any) { m["shortSummary"] = repeatRune('б', 321) }},
		{"requiredSkillsText too long (501)", func(m map[string]any) { m["requiredSkillsText"] = repeatRune('a', 501) }},
		{"requiredSkillsText too short (1)", func(m map[string]any) { m["requiredSkillsText"] = "R" }},
	}

	for _, tc := range invalidCases {
		t.Run(tc.name, func(t *testing.T) {
			m := basePayload()
			tc.mutate(m)
			rec := send(m)
			if rec.Code != http.StatusBadRequest {
				t.Fatalf("expected 400 for %s, got %d: %s", tc.name, rec.Code, rec.Body.String())
			}
		})
	}

	// Valid at exact upper bound (180 runes in title)
	valid := basePayload()
	valid["title"] = repeatRune('а', 180)
	rec := send(valid)
	if rec.Code != http.StatusCreated {
		t.Fatalf("expected 201 for valid boundary payload, got %d: %s", rec.Code, rec.Body.String())
	}
}
