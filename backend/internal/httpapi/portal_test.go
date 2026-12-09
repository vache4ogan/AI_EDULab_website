package httpapi

import (
	"bytes"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"path/filepath"
	"sync"
	"testing"

	"github.com/vache4ogan/AI_EDULab_website/backend/internal/auth"
	"github.com/vache4ogan/AI_EDULab_website/backend/internal/config"
	"github.com/vache4ogan/AI_EDULab_website/backend/internal/notify"
	"github.com/vache4ogan/AI_EDULab_website/backend/internal/security"
	"github.com/vache4ogan/AI_EDULab_website/backend/internal/storage"
)

func newPortalTestHandler(t *testing.T, dataFile string) (http.Handler, []*http.Cookie) {
	t.Helper()
	cfg := config.Config{
		FacultyPassword:  "faculty-secret",
		SessionSecret:    "0123456789abcdef0123456789abcdef",
		AuthConfigured:   true,
		DemoWriteEnabled: true,
	}
	repo := storage.NewDemoRepository(cfg)
	store := storage.NewPortalStore(dataFile)
	h := NewServer(repo, auth.New(cfg), security.NewGuard(false), notify.New(cfg)).
		WithPortalStore(store).
		Routes()

	loginRec := httptest.NewRecorder()
	h.ServeHTTP(loginRec, httptest.NewRequest(http.MethodPost, "/api/faculty/auth", bytes.NewReader([]byte(`{"password":"faculty-secret"}`))))
	if loginRec.Code != http.StatusOK {
		t.Fatalf("faculty login failed: %d", loginRec.Code)
	}
	return h, loginRec.Result().Cookies()
}

func TestFacultyWorkspaceAccessibleWithoutPassword(t *testing.T) {
	h, _ := newPortalTestHandler(t, "")
	rec := httptest.NewRecorder()
	h.ServeHTTP(rec, httptest.NewRequest(http.MethodGet, "/api/faculty/workspace", nil))
	if rec.Code != http.StatusOK {
		t.Fatalf("GET /api/faculty/workspace without password: expected 200, got %d", rec.Code)
	}
}

func TestFacultyTaskAppearsInStudentsAndClaimIsAtomicAndPersistent(t *testing.T) {
	dataFile := filepath.Join(t.TempDir(), "portal-state.json")
	h, cookies := newPortalTestHandler(t, dataFile)

	// 1. Faculty creates a task
	createBody := []byte(`{
		"title": "Интеграция RAG-поиска для каталога",
		"description": "Реализовать семантический поиск по описаниям задач и тем лаборатории.",
		"expectedResult": "Работающий API поиска и UI-фильтр с тестами.",
		"additionalInfo": "Стек: Go, Next.js",
		"contour": "Обучение",
		"complexity": "2"
	}`)
	req := httptest.NewRequest(http.MethodPost, "/api/faculty/tasks", bytes.NewReader(createBody))
	for _, c := range cookies {
		req.AddCookie(c)
	}
	rec := httptest.NewRecorder()
	h.ServeHTTP(rec, req)
	if rec.Code != http.StatusCreated {
		t.Fatalf("create task failed: %d %s", rec.Code, rec.Body.String())
	}
	var createdResp struct {
		Item struct {
			ID     string `json:"id"`
			Source string `json:"source"`
			Status string `json:"status"`
		} `json:"item"`
	}
	if err := json.Unmarshal(rec.Body.Bytes(), &createdResp); err != nil {
		t.Fatal(err)
	}
	if createdResp.Item.Source != "faculty" || createdResp.Item.Status != "free" {
		t.Fatalf("unexpected created task: %+v", createdResp.Item)
	}
	taskID := createdResp.Item.ID

	// 2. Task automatically appears in public student "Делать" list
	listRec := httptest.NewRecorder()
	h.ServeHTTP(listRec, httptest.NewRequest(http.MethodGet, "/api/students/tasks", nil))
	if listRec.Code != http.StatusOK {
		t.Fatalf("list student tasks failed: %d", listRec.Code)
	}
	var listResp struct {
		Free  []map[string]any `json:"free"`
		Taken []map[string]any `json:"taken"`
	}
	if err := json.Unmarshal(listRec.Body.Bytes(), &listResp); err != nil {
		t.Fatal(err)
	}
	found := false
	for _, item := range listResp.Free {
		if item["id"] == taskID {
			found = true
			break
		}
	}
	if !found {
		t.Fatalf("faculty task %s not found in student free tasks", taskID)
	}

	// 3. Concurrent claim: exactly one 201 and one 409 Conflict
	claimPayload := []byte(`{
		"studentFullName": "Анна Смирнова",
		"studentEmail": "a.smirnova@innopolis.university",
		"studentTelegram": "@a_smirnova",
		"university": "Университет Иннополис",
		"educationLevel": "master",
		"comment": "Готова приступить на этой неделе."
	}`)
	var wg sync.WaitGroup
	codes := make([]int, 2)
	for i := 0; i < 2; i++ {
		wg.Add(1)
		go func(idx int) {
			defer wg.Done()
			r := httptest.NewRecorder()
			h.ServeHTTP(r, httptest.NewRequest(http.MethodPost, "/api/students/tasks/"+taskID+"/claim", bytes.NewReader(claimPayload)))
			codes[idx] = r.Code
		}(i)
	}
	wg.Wait()
	if !((codes[0] == http.StatusCreated && codes[1] == http.StatusConflict) ||
		(codes[0] == http.StatusConflict && codes[1] == http.StatusCreated)) {
		t.Fatalf("expected one 201 and one 409 on concurrent claim, got %v", codes)
	}

	// 4. Reload from disk: task stays in "taken" and does not leak personal claim info to students
	hReloaded, cookies2 := newPortalTestHandler(t, dataFile)
	listRec2 := httptest.NewRecorder()
	hReloaded.ServeHTTP(listRec2, httptest.NewRequest(http.MethodGet, "/api/students/tasks", nil))
	var listResp2 struct {
		Free  []map[string]any `json:"free"`
		Taken []map[string]any `json:"taken"`
	}
	if err := json.Unmarshal(listRec2.Body.Bytes(), &listResp2); err != nil {
		t.Fatal(err)
	}
	foundTaken := false
	for _, item := range listResp2.Taken {
		if item["id"] == taskID {
			foundTaken = true
			if _, leaked := item["claimedBy"]; leaked {
				t.Fatal("student personal claim info leaked in public tasks endpoint")
			}
		}
	}
	if !foundTaken {
		t.Fatalf("claimed task %s was not persisted in taken list", taskID)
	}

	// 5. Faculty workspace DOES see claimedBy details
	wsReq := httptest.NewRequest(http.MethodGet, "/api/faculty/workspace", nil)
	for _, c := range cookies2 {
		wsReq.AddCookie(c)
	}
	wsRec := httptest.NewRecorder()
	hReloaded.ServeHTTP(wsRec, wsReq)
	if wsRec.Code != http.StatusOK {
		t.Fatalf("faculty workspace failed: %d", wsRec.Code)
	}
	if !bytes.Contains(wsRec.Body.Bytes(), []byte("a.smirnova@innopolis.university")) {
		t.Fatal("expected faculty workspace to show claiming student email")
	}
}

func TestStudentTopicClaimPreventsRejoin(t *testing.T) {
	h, _ := newPortalTestHandler(t, "")
	claim := []byte(`{
		"studentFullName": "Олег Иванов",
		"studentEmail": "o.ivanov@innopolis.university"
	}`)
	r1 := httptest.NewRecorder()
	h.ServeHTTP(r1, httptest.NewRequest(http.MethodPost, "/api/students/topics/TOP-BL-001/claim", bytes.NewReader(claim)))
	if r1.Code != http.StatusCreated {
		t.Fatalf("first topic claim expected 201, got %d: %s", r1.Code, r1.Body.String())
	}
	r2 := httptest.NewRecorder()
	h.ServeHTTP(r2, httptest.NewRequest(http.MethodPost, "/api/students/topics/TOP-BL-001/claim", bytes.NewReader(claim)))
	if r2.Code != http.StatusConflict {
		t.Fatalf("second topic claim expected 409, got %d", r2.Code)
	}
}

func TestFacultyBatchGraduatesPartialFieldsAndEdit(t *testing.T) {
	h, cookies := newPortalTestHandler(t, "")

	// Batch add 2 students with partial fields (one with only fullName, one with only thesisTopic)
	batch := []byte(`{
		"items": [
			{"fullName": "Мария Соколова", "degreeLevel": "master"},
			{"thesisTopic": "Адаптивное оценивание в STEM", "degreeLevel": "phd", "supervisorName": "А. Смирнов"}
		]
	}`)
	req := httptest.NewRequest(http.MethodPost, "/api/faculty/graduates", bytes.NewReader(batch))
	for _, c := range cookies {
		req.AddCookie(c)
	}
	rec := httptest.NewRecorder()
	h.ServeHTTP(rec, req)
	if rec.Code != http.StatusCreated {
		t.Fatalf("batch graduates expected 201, got %d: %s", rec.Code, rec.Body.String())
	}
	var resp struct {
		Items []struct {
			ID string `json:"id"`
		} `json:"items"`
	}
	if err := json.Unmarshal(rec.Body.Bytes(), &resp); err != nil {
		t.Fatal(err)
	}
	if len(resp.Items) != 2 {
		t.Fatalf("expected 2 created graduates, got %d", len(resp.Items))
	}

	// Edit first graduate
	upd := []byte(`{"fullName": "Мария Соколова", "degreeLevel": "master", "thesisTopic": "Новая тема ВКР"}`)
	updReq := httptest.NewRequest(http.MethodPut, "/api/faculty/graduates/"+resp.Items[0].ID, bytes.NewReader(upd))
	for _, c := range cookies {
		updReq.AddCookie(c)
	}
	updRec := httptest.NewRecorder()
	h.ServeHTTP(updRec, updReq)
	if updRec.Code != http.StatusOK {
		t.Fatalf("update graduate expected 200, got %d: %s", updRec.Code, updRec.Body.String())
	}
}
