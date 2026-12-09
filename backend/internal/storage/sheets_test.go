package storage

import (
	"context"
	"crypto/rand"
	"crypto/rsa"
	"crypto/x509"
	"encoding/pem"
	"errors"
	"io"
	"net/http"
	"net/url"
	"strings"
	"testing"
	"time"

	"github.com/vache4ogan/AI_EDULab_website/backend/internal/config"
	"github.com/vache4ogan/AI_EDULab_website/backend/internal/domain"
)

type roundTripFunc func(*http.Request) (*http.Response, error)

func (f roundTripFunc) RoundTrip(r *http.Request) (*http.Response, error) {
	return f(r)
}

func jsonResponse(status int, body string) *http.Response {
	return &http.Response{
		StatusCode: status,
		Header:     http.Header{"Content-Type": []string{"application/json"}},
		Body:       io.NopCloser(strings.NewReader(body)),
	}
}

func TestGoogleSheetsCreateApplicationRejectsUnpublishedProjectBeforeAppend(t *testing.T) {
	cfg := config.Config{
		StorageProvider:         "google_sheets",
		SheetsWriteEnabled:      true,
		SheetsSpreadsheetID:     "sheet-123",
		SheetsResearchRange:     "Research!A2:V",
		SheetsApplicationsRange: "Applications!A2:S",
		OAuthClientID:           "cid",
		OAuthClientSecret:       "csecret",
		OAuthRefreshToken:       "rtoken",
	}

	appendCalled := false
	repo := NewGoogleSheetsRepository(cfg)
	repo.accessToken = "test-token"
	repo.tokenExpiry = time.Now().Add(time.Hour)
	repo.client = &http.Client{
		Transport: roundTripFunc(func(r *http.Request) (*http.Response, error) {
			if r.Method == http.MethodPost && strings.Contains(r.URL.Path, ":append") {
				appendCalled = true
				return jsonResponse(http.StatusOK, `{}`), nil
			}
			// Return empty sheet (project was deleted or unpublished)
			return jsonResponse(http.StatusOK, `{"values":[]}`), nil
		}),
	}

	rid := "RES-2026-001"
	_, err := repo.CreateApplication(context.Background(), domain.CreateApplicationInput{
		ApplicationType: "project",
		ResearchID:      &rid,
		StudentFullName: "Иван Тестов",
		StudentEmail:    "ivan@example.com",
		UniversityType:  "innopolis",
		EducationLevel:  "master",
		StudentTrack:    "newcomer",
		Skills:          "Go, Python",
		Motivation:      "Хочу участвовать в этом проекте.",
	})
	if !errors.Is(err, ErrResearchUnavailable) {
		t.Fatalf("expected ErrResearchUnavailable, got %v", err)
	}
	if appendCalled {
		t.Fatal("appendRow must not be called when project is unavailable")
	}
}

func TestGoogleSheetsCreateApplicationUsesVerifiedProjectWithoutRefetch(t *testing.T) {
	cfg := config.Config{
		StorageProvider:         "google_sheets",
		SheetsWriteEnabled:      true,
		SheetsSpreadsheetID:     "sheet-123",
		SheetsResearchRange:     "Research!A2:V",
		SheetsApplicationsRange: "Applications!A2:S",
		OAuthClientID:           "cid",
		OAuthClientSecret:       "csecret",
		OAuthRefreshToken:       "rtoken",
	}

	getCalled := false
	appendCalled := false
	repo := NewGoogleSheetsRepository(cfg)
	repo.accessToken = "test-token"
	repo.tokenExpiry = time.Now().Add(time.Hour)
	repo.client = &http.Client{
		Transport: roundTripFunc(func(r *http.Request) (*http.Response, error) {
			if r.Method == http.MethodGet {
				getCalled = true
				return jsonResponse(http.StatusOK, `{"values":[]}`), nil
			}
			if r.Method == http.MethodPost && strings.Contains(r.URL.Path, ":append") {
				appendCalled = true
				return jsonResponse(http.StatusOK, `{}`), nil
			}
			return jsonResponse(http.StatusNotFound, `{}`), nil
		}),
	}

	rid := "RES-2026-001"
	app, err := repo.CreateApplication(context.Background(), domain.CreateApplicationInput{
		ApplicationType: "project",
		ResearchID:      &rid,
		Research: &domain.PublicResearchItem{
			ID:             rid,
			Title:          "AI Tutor Research",
			LabID:          "lab-ai-edu",
			LabName:        "Лаборатория ИИ в образовании",
			SupervisorName: "Иван Иванов",
		},
		StudentFullName: "Иван Тестов",
		StudentEmail:    "ivan@example.com",
		UniversityType:  "innopolis",
		EducationLevel:  "master",
		StudentTrack:    "newcomer",
		Skills:          "Go, Python",
		Motivation:      "Хочу участвовать в этом проекте.",
	})
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if getCalled {
		t.Fatal("should not re-fetch research from Sheets when verified snapshot is provided")
	}
	if !appendCalled {
		t.Fatal("expected appendRow to be called")
	}
	if app.ResearchID == nil || *app.ResearchID != rid {
		t.Fatalf("expected researchId %q, got %v", rid, app.ResearchID)
	}
	if app.ResearchTitle == nil || *app.ResearchTitle != "AI Tutor Research" {
		t.Fatalf("expected researchTitle to be populated, got %v", app.ResearchTitle)
	}
}

func TestGoogleSheetsServiceAccountTokenExchange(t *testing.T) {
	key, err := rsa.GenerateKey(rand.Reader, 2048)
	if err != nil {
		t.Fatal(err)
	}
	der, err := x509.MarshalPKCS8PrivateKey(key)
	if err != nil {
		t.Fatal(err)
	}
	pemKey := string(pem.EncodeToMemory(&pem.Block{Type: "PRIVATE KEY", Bytes: der}))

	cfg := config.Config{
		StorageProvider:          "google_sheets",
		SheetsSpreadsheetID:      "sheet-123",
		ServiceAccountEmail:      "bot@project.iam.gserviceaccount.com",
		ServiceAccountPrivateKey: pemKey,
	}

	tokenCalls := 0
	repo := NewGoogleSheetsRepository(cfg)
	repo.client = &http.Client{
		Transport: roundTripFunc(func(r *http.Request) (*http.Response, error) {
			tokenCalls++
			if r.URL.String() != googleTokenURL {
				t.Fatalf("unexpected token URL: %s", r.URL.String())
			}
			bodyBytes, _ := io.ReadAll(r.Body)
			vals, err := url.ParseQuery(string(bodyBytes))
			if err != nil {
				t.Fatal(err)
			}
			if vals.Get("grant_type") != "urn:ietf:params:oauth:grant-type:jwt-bearer" {
				t.Fatalf("unexpected grant_type: %s", vals.Get("grant_type"))
			}
			assertion := vals.Get("assertion")
			if parts := strings.Split(assertion, "."); len(parts) != 3 {
				t.Fatalf("expected 3-part JWT assertion, got %d parts", len(parts))
			}
			return jsonResponse(http.StatusOK, `{"access_token":"sa-token-123","expires_in":3600}`), nil
		}),
	}

	tok1, err := repo.getAccessToken(context.Background())
	if err != nil {
		t.Fatalf("getAccessToken failed: %v", err)
	}
	if tok1 != "sa-token-123" {
		t.Fatalf("expected sa-token-123, got %q", tok1)
	}
	// Second call should hit in-memory cache
	tok2, err := repo.getAccessToken(context.Background())
	if err != nil || tok2 != "sa-token-123" || tokenCalls != 1 {
		t.Fatalf("expected cached token (calls=%d, tok=%q, err=%v)", tokenCalls, tok2, err)
	}
}
