package storage

import (
	"bytes"
	"context"
	"crypto"
	"crypto/rand"
	"crypto/rsa"
	"crypto/sha256"
	"encoding/base64"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"sort"
	"strings"
	"sync"
	"time"

	"github.com/vache4ogan/AI_EDULab_website/backend/internal/config"
	"github.com/vache4ogan/AI_EDULab_website/backend/internal/domain"
)

const (
	googleTokenURL    = "https://oauth2.googleapis.com/token"
	googleSheetsScope = "https://www.googleapis.com/auth/spreadsheets"
)

// GoogleSheetsRepository accesses a private Google Sheet via Service Account JWT
// or OAuth 2.0 + Refresh Token using standard net/http and zero external dependencies.
type GoogleSheetsRepository struct {
	cfg    config.Config
	client *http.Client

	tokenMu     sync.Mutex
	accessToken string
	tokenExpiry time.Time
}

func NewGoogleSheetsRepository(cfg config.Config) *GoogleSheetsRepository {
	return &GoogleSheetsRepository{
		cfg:    cfg,
		client: &http.Client{Timeout: 10 * time.Second},
	}
}

func (r *GoogleSheetsRepository) StorageStatus() domain.StorageStatus {
	return domain.StorageStatus{
		Mode:                  "google_sheets",
		WriteEnabled:          r.cfg.SheetsWriteEnabled,
		SpreadsheetConfigured: r.cfg.SheetsSpreadsheetID != "",
		OAuthConfigured:       r.cfg.IsGoogleAuthConfigured(),
	}
}

func buildServiceAccountJWT(email, pemKey string, now time.Time) (string, error) {
	rsaKey, err := config.ParseServiceAccountPrivateKey(pemKey)
	if err != nil {
		return "", err
	}

	headerJSON, err := json.Marshal(map[string]string{
		"alg": "RS256",
		"typ": "JWT",
	})
	if err != nil {
		return "", err
	}
	claimsJSON, err := json.Marshal(map[string]any{
		"iss":   email,
		"scope": googleSheetsScope,
		"aud":   googleTokenURL,
		"iat":   now.Unix(),
		"exp":   now.Add(time.Hour).Unix(),
	})
	if err != nil {
		return "", err
	}

	signingInput := base64.RawURLEncoding.EncodeToString(headerJSON) + "." +
		base64.RawURLEncoding.EncodeToString(claimsJSON)
	digest := sha256.Sum256([]byte(signingInput))
	sig, err := rsa.SignPKCS1v15(rand.Reader, rsaKey, crypto.SHA256, digest[:])
	if err != nil {
		return "", fmt.Errorf("sign service account jwt: %w", err)
	}
	return signingInput + "." + base64.RawURLEncoding.EncodeToString(sig), nil
}

func (r *GoogleSheetsRepository) getAccessToken(ctx context.Context) (string, error) {
	r.tokenMu.Lock()
	defer r.tokenMu.Unlock()

	if r.accessToken != "" && time.Now().Before(r.tokenExpiry.Add(-60*time.Second)) {
		return r.accessToken, nil
	}

	var form url.Values
	if r.cfg.IsGoogleServiceAccountConfigured() {
		assertion, err := buildServiceAccountJWT(r.cfg.ServiceAccountEmail, r.cfg.ServiceAccountPrivateKey, time.Now())
		if err != nil {
			return "", err
		}
		form = url.Values{
			"grant_type": {"urn:ietf:params:oauth:grant-type:jwt-bearer"},
			"assertion":  {assertion},
		}
	} else {
		form = url.Values{
			"client_id":     {r.cfg.OAuthClientID},
			"client_secret": {r.cfg.OAuthClientSecret},
			"refresh_token": {r.cfg.OAuthRefreshToken},
			"grant_type":    {"refresh_token"},
		}
	}

	req, err := http.NewRequestWithContext(
		ctx,
		http.MethodPost,
		googleTokenURL,
		strings.NewReader(form.Encode()),
	)
	if err != nil {
		return "", err
	}
	req.Header.Set("Content-Type", "application/x-www-form-urlencoded")

	resp, err := r.client.Do(req)
	if err != nil {
		return "", fmt.Errorf("oauth token exchange failed: %w", err)
	}
	defer resp.Body.Close()

	body, _ := io.ReadAll(io.LimitReader(resp.Body, 1<<20))
	if resp.StatusCode != http.StatusOK {
		return "", fmt.Errorf("oauth token exchange returned HTTP %d", resp.StatusCode)
	}

	var parsed struct {
		AccessToken string `json:"access_token"`
		ExpiresIn   int    `json:"expires_in"`
	}
	if err := json.Unmarshal(body, &parsed); err != nil || parsed.AccessToken == "" {
		return "", errors.New("invalid oauth token response")
	}

	r.accessToken = parsed.AccessToken
	r.tokenExpiry = time.Now().Add(time.Duration(parsed.ExpiresIn) * time.Second)
	return r.accessToken, nil
}

func (r *GoogleSheetsRepository) getRange(ctx context.Context, sheetRange string) ([][]string, error) {
	token, err := r.getAccessToken(ctx)
	if err != nil {
		return nil, err
	}

	endpoint := fmt.Sprintf(
		"https://sheets.googleapis.com/v4/spreadsheets/%s/values/%s",
		url.PathEscape(r.cfg.SheetsSpreadsheetID),
		url.PathEscape(sheetRange),
	)
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, endpoint, nil)
	if err != nil {
		return nil, err
	}
	req.Header.Set("Authorization", "Bearer "+token)

	resp, err := r.client.Do(req)
	if err != nil {
		return nil, err
	}
	defer resp.Body.Close()

	body, _ := io.ReadAll(io.LimitReader(resp.Body, 8<<20))
	if resp.StatusCode != http.StatusOK {
		return nil, fmt.Errorf("sheets values.get returned HTTP %d", resp.StatusCode)
	}

	var parsed struct {
		Values [][]any `json:"values"`
	}
	if err := json.Unmarshal(body, &parsed); err != nil {
		return nil, err
	}

	rows := make([][]string, 0, len(parsed.Values))
	for _, rawRow := range parsed.Values {
		strRow := make([]string, len(rawRow))
		for i, v := range rawRow {
			strRow[i] = fmt.Sprint(v)
		}
		rows = append(rows, strRow)
	}
	return rows, nil
}

func (r *GoogleSheetsRepository) appendRow(ctx context.Context, sheetRange string, row []any) error {
	token, err := r.getAccessToken(ctx)
	if err != nil {
		return err
	}

	endpoint := fmt.Sprintf(
		"https://sheets.googleapis.com/v4/spreadsheets/%s/values/%s:append?valueInputOption=RAW&insertDataOption=INSERT_ROWS",
		url.PathEscape(r.cfg.SheetsSpreadsheetID),
		url.PathEscape(sheetRange),
	)
	payload, err := json.Marshal(map[string]any{"values": [][]any{row}})
	if err != nil {
		return err
	}

	req, err := http.NewRequestWithContext(ctx, http.MethodPost, endpoint, bytes.NewReader(payload))
	if err != nil {
		return err
	}
	req.Header.Set("Authorization", "Bearer "+token)
	req.Header.Set("Content-Type", "application/json")

	resp, err := r.client.Do(req)
	if err != nil {
		return err
	}
	defer resp.Body.Close()

	if resp.StatusCode < 200 || resp.StatusCode >= 300 {
		return fmt.Errorf("sheets values.append returned HTTP %d", resp.StatusCode)
	}
	return nil
}

func (r *GoogleSheetsRepository) ListAllResearch(ctx context.Context) ([]domain.ResearchItem, error) {

	rows, err := r.getRange(ctx, r.cfg.SheetsResearchRange)
	if err != nil {
		return nil, err
	}

	items := make([]domain.ResearchItem, 0, len(rows))
	for _, row := range rows {
		if item, ok := RowToResearch(row); ok {
			items = append(items, item)
		}
	}
	sort.Slice(items, func(i, j int) bool {
		return items[i].CreatedAt > items[j].CreatedAt
	})
	return items, nil
}

func (r *GoogleSheetsRepository) ListPublicResearch(ctx context.Context, filters domain.ResearchFilters) ([]domain.PublicResearchItem, error) {
	all, err := r.ListAllResearch(ctx)
	if err != nil {
		return nil, err
	}
	pub := make([]domain.PublicResearchItem, 0, len(all))
	for _, item := range all {
		if item.IsPublic {
			pub = append(pub, item.ToPublic())
		}
	}
	return FilterPublicResearch(pub, filters), nil
}

func (r *GoogleSheetsRepository) GetResearchByID(ctx context.Context, id string) (*domain.ResearchItem, error) {
	all, err := r.ListAllResearch(ctx)
	if err != nil {
		return nil, err
	}
	for _, item := range all {
		if item.ID == id {
			cp := item
			return &cp, nil
		}
	}
	return nil, nil
}

func (r *GoogleSheetsRepository) GetPublicResearchByID(ctx context.Context, id string) (*domain.PublicResearchItem, error) {
	all, err := r.ListAllResearch(ctx)
	if err != nil {
		return nil, err
	}
	for _, item := range all {
		if item.ID == id && item.IsPublic {
			pub := item.ToPublic()
			return &pub, nil
		}
	}
	return nil, nil
}

func (r *GoogleSheetsRepository) CreateResearch(ctx context.Context, input domain.CreateResearchInput) (domain.ResearchItem, error) {
	if !r.cfg.SheetsWriteEnabled {
		return domain.ResearchItem{}, errors.New("запись в Google Sheets отключена (GOOGLE_SHEETS_WRITE_ENABLED=false)")
	}

	labName := "Лаборатория Университета Иннополис"
	if lab, ok := FindLabByID(input.LabID); ok {
		labName = lab.Name
	}

	now := time.Now().UTC().Format(time.RFC3339Nano)
	item := domain.ResearchItem{
		ID:                GenerateID("RES"),
		LabID:             input.LabID,
		LabName:           labName,
		Category:          input.Category,
		Title:             input.Title,
		ShortSummary:      input.ShortSummary,
		Description:       input.Description,
		ResearchDirection: input.ResearchDirection,
		SupervisorName:    input.SupervisorName,
		SupervisorRole:    input.SupervisorRole,
		SupervisorContact: input.SupervisorContact,
		RequiredHelp:      input.RequiredHelp,
		RequiredSkills:    input.RequiredSkills,
		ExpectedOutcomes:  input.ExpectedOutcomes,
		Timeline:          input.Timeline,
		TargetAudience:    input.TargetAudience,
		IsOpenForStudents: input.IsOpenForStudents,
		IsPublic:          input.IsPublic,
		Status:            input.Status,
		CreatedAt:         now,
		UpdatedAt:         now,
		CustomFields:      input.CustomFields,
	}

	if err := r.appendRow(ctx, r.cfg.SheetsResearchRange, ResearchToRow(item)); err != nil {
		return domain.ResearchItem{}, err
	}
	return item, nil
}

func (r *GoogleSheetsRepository) ListApplications(ctx context.Context) ([]domain.StudentApplication, error) {

	rows, err := r.getRange(ctx, r.cfg.SheetsApplicationsRange)
	if err != nil {
		return nil, err
	}

	apps := make([]domain.StudentApplication, 0, len(rows))
	for _, row := range rows {
		if app, ok := RowToApplication(row); ok {
			apps = append(apps, app)
		}
	}
	sort.Slice(apps, func(i, j int) bool {
		return apps[i].CreatedAt > apps[j].CreatedAt
	})
	return apps, nil
}

func (r *GoogleSheetsRepository) CreateApplication(ctx context.Context, input domain.CreateApplicationInput) (domain.StudentApplication, error) {
	if !r.cfg.SheetsWriteEnabled {
		return domain.StudentApplication{}, errors.New("запись заявок в Google Sheets отключена (GOOGLE_SHEETS_WRITE_ENABLED=false)")
	}

	var related *domain.PublicResearchItem
	if input.ApplicationType == "project" {
		if input.Research != nil {
			related = input.Research
		} else if input.ResearchID != nil && *input.ResearchID != "" {
			var err error
			related, err = r.GetPublicResearchByID(ctx, *input.ResearchID)
			if err != nil {
				return domain.StudentApplication{}, err
			}
		}
		if related == nil {
			return domain.StudentApplication{}, ErrResearchUnavailable
		}
	}

	var researchID, researchTitle, labID, labName, supervisorName *string
	if related != nil {
		researchID = strPtr(related.ID)
		researchTitle = strPtr(related.Title)
		labID = strPtr(related.LabID)
		labName = strPtr(related.LabName)
		supervisorName = strPtr(related.SupervisorName)
	} else if input.PreferredLabID != nil && *input.PreferredLabID != "" {
		if lab, ok := FindLabByID(*input.PreferredLabID); ok {
			labID = strPtr(lab.ID)
			labName = strPtr(lab.Name)
		}
	}
	if labName == nil {
		labName = strPtr("Любая подходящая лаборатория")
	}

	uniName := input.UniversityName
	if input.UniversityType == "innopolis" {
		uniName = "Университет Иннополис"
	}

	app := domain.StudentApplication{
		ID:                  GenerateID("APP"),
		ApplicationType:     input.ApplicationType,
		ResearchID:          researchID,
		ResearchTitle:       researchTitle,
		LabID:               labID,
		LabName:             labName,
		SupervisorName:      supervisorName,
		StudentFullName:     input.StudentFullName,
		StudentEmail:        input.StudentEmail,
		UniversityType:      input.UniversityType,
		UniversityName:      uniName,
		EducationLevel:      input.EducationLevel,
		StudentTrack:        input.StudentTrack,
		CurrentResearchInfo: input.CurrentResearchInfo,
		Skills:              input.Skills,
		Motivation:          input.Motivation,
		Links:               input.Links,
		Status:              "new",
		CreatedAt:           time.Now().UTC().Format(time.RFC3339Nano),
	}

	if err := r.appendRow(ctx, r.cfg.SheetsApplicationsRange, ApplicationToRow(app)); err != nil {
		return domain.StudentApplication{}, err
	}
	return app, nil
}
