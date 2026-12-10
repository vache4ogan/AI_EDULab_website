package storage

import (
	"context"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"net/http"
	"net/url"
	"os"
	"sort"
	"strings"
	"sync"
	"time"

	"golang.org/x/oauth2"
	"golang.org/x/oauth2/google"
	"golang.org/x/oauth2/jwt"

	"github.com/vache4ogan/AI_EDULab_website/backend/internal/config"
	"github.com/vache4ogan/AI_EDULab_website/backend/internal/domain"
)

const (
	legacyTaskSheetID   = 1595717852
	sourceID            = "ID"
	taskTitle           = "Продукт/Агент"
	taskDescription     = "Красткое описание"
	taskAudience        = "ЦА"
	taskOpen            = "Открытый беклог"
	taken               = "Взяли в разработку"
	topicTitle          = "Тема"
	topicDirection      = "Направление исследований"
	topicSupervisor     = "Потенциальные научные руководители"
	paperTitle          = "Название статьи"
	graduateTitle       = "Название (если уже сформировано)"
	portalID            = "ID портала"
	portalRecord        = "Данные записи портала"
	taskSelection       = "Выбранная задача (из беклога)"
	topicSelection      = "Выбранная тема (из беклога)"
	taskSelectionID     = "ID выбранной задачи"
	topicSelectionID    = "ID выбранной темы"
	researchSelectionID = "ID другой записи"
	claimEmail          = "Email"
	claimRecord         = "Данные заявки портала"
	taskSourceID        = "Исходный ID задачи"
	topicSourceID       = "Исходный ID темы"
)

type PortalSheetsRepository struct {
	client  *http.Client
	baseURL string
	cfg     config.Config
	writeMu sync.Mutex
}

func NewPortalSheetsRepository(cfg config.Config) (*PortalSheetsRepository, error) {
	const scope = "https://www.googleapis.com/auth/spreadsheets"
	var credentials *jwt.Config
	if cfg.SheetsCredentialsJSON == "" && cfg.SheetsCredentialsFile == "" {
		credentials = &jwt.Config{
			Email: cfg.ServiceAccountEmail, PrivateKey: []byte(cfg.ServiceAccountPrivateKey), Scopes: []string{scope},
		}
	} else {
		data := []byte(cfg.SheetsCredentialsJSON)
		if len(data) == 0 {
			var err error
			data, err = os.ReadFile(cfg.SheetsCredentialsFile)
			if err != nil {
				return nil, fmt.Errorf("чтение ключа сервисного аккаунта: %w", err)
			}
		}
		var err error
		credentials, err = google.JWTConfigFromJSON(data, scope)
		if err != nil {
			return nil, errors.New("некорректный JSON ключа сервисного аккаунта Google")
		}
	}
	credentials.TokenURL = "https://oauth2.googleapis.com/token"
	baseClient := &http.Client{Timeout: 8 * time.Second}
	ctx := context.WithValue(context.Background(), oauth2.HTTPClient, baseClient)
	return &PortalSheetsRepository{
		cfg: cfg, baseURL: "https://sheets.googleapis.com/v4", client: &http.Client{
			Timeout:   10 * time.Second,
			Transport: &oauth2.Transport{Source: credentials.TokenSource(ctx)},
		},
	}, nil
}

func (r *PortalSheetsRepository) StorageStatus() domain.StorageStatus {
	return domain.StorageStatus{Mode: "google_sheets", WriteEnabled: r.cfg.SheetsWriteEnabled, SpreadsheetConfigured: true, ServiceAccountConfigured: true}
}

func (r *PortalSheetsRepository) legacyTasks() sheetRef {
	return sheetRef{r.cfg.SheetsTasksID, legacyTaskSheetID, "DEV MVP"}
}

func (r *PortalSheetsRepository) siteTasks() sheetRef {
	return sheetRef{r.cfg.SheetsTasksID, 1849376153, "Задачи с лендинга"}
}

func (r *PortalSheetsRepository) topics() sheetRef {
	return sheetRef{r.cfg.SheetsTopicsID, 1940256413, "Направления тем преподавателей"}
}

func (r *PortalSheetsRepository) papers() sheetRef {
	return sheetRef{r.cfg.SheetsSpreadsheetID, 0, "Статьи"}
}

func (r *PortalSheetsRepository) graduates() sheetRef {
	return sheetRef{r.cfg.SheetsSpreadsheetID, 1557126841, "Магистранты, Аспиранты"}
}

func (r *PortalSheetsRepository) claims() sheetRef {
	return sheetRef{r.cfg.SheetsSpreadsheetID, 1604856510, "Направления исследований"}
}

func (r *PortalSheetsRepository) requireWrites() error {
	if !r.cfg.SheetsWriteEnabled {
		return errors.New("запись в Google Sheets отключена (GOOGLE_SHEETS_WRITE_ENABLED=false)")
	}
	return nil
}

// InitSheets creates the site task sheet and adds the tracking columns to the claims sheet.
func (r *PortalSheetsRepository) InitSheets(ctx context.Context) error {
	if err := r.requireWrites(); err != nil {
		return err
	}
	r.writeMu.Lock()
	defer r.writeMu.Unlock()
	if err := r.initSiteTasks(ctx); err != nil {
		return err
	}
	table, err := r.readClaims(ctx)
	if err != nil {
		return err
	}
	patch := table.patch()
	for _, name := range []string{taskSelectionID, topicSelectionID} {
		patch.column(name)
		patch.columnProperties(name, map[string]any{"hiddenByUser": false, "pixelSize": 180}, "hiddenByUser,pixelSize")
	}
	patch.column(claimRecord)
	for _, name := range []string{claimRecord, researchSelectionID, portalID, claimEmail, taskSourceID, topicSourceID} {
		if _, exists := table.columns[name]; exists {
			patch.columnProperties(name, map[string]any{"hiddenByUser": true}, "hiddenByUser")
		}
	}
	return r.apply(ctx, patch)
}

func (r *PortalSheetsRepository) initSiteTasks(ctx context.Context) error {
	ref := r.siteTasks()
	var metadata struct {
		Sheets []struct {
			Properties struct {
				SheetID int
				Title   string
			}
		}
	}
	if err := r.google(ctx, http.MethodGet, url.PathEscape(ref.book)+"?fields=sheets.properties(sheetId,title)", nil, &metadata); err != nil {
		return err
	}
	for _, sheet := range metadata.Sheets {
		if sheet.Properties.SheetID == ref.id && sheet.Properties.Title == ref.title {
			_, err := r.readTable(ctx, ref, sourceID, taskTitle, taskDescription, taskAudience, taskOpen, taken, portalRecord)
			return err
		}
		if sheet.Properties.SheetID == ref.id || sheet.Properties.Title == ref.title {
			return fmt.Errorf("конфликт имени или gid для листа %q", ref.title)
		}
	}
	headers := []string{sourceID, taskTitle, taskAudience, taskOpen, taken, taskDescription, "Сложность", "Переиспользование", "Статус портфеля", "Контур", "Научный руководитель", "Контакт руководителя", topicDirection, portalRecord}
	values := make([]map[string]any, 0, len(headers))
	for _, header := range headers {
		values = append(values, map[string]any{
			"userEnteredValue":  map[string]string{"stringValue": header},
			"userEnteredFormat": map[string]any{"textFormat": map[string]bool{"bold": true}},
		})
	}
	requests := []map[string]any{
		{"addSheet": map[string]any{"properties": map[string]any{
			"sheetId": ref.id, "title": ref.title,
			"gridProperties": map[string]int{"frozenRowCount": 1, "columnCount": len(headers), "rowCount": 1000},
		}}},
		{"updateCells": map[string]any{
			"start":  map[string]int{"sheetId": ref.id},
			"rows":   []any{map[string]any{"values": values}},
			"fields": "userEnteredValue,userEnteredFormat",
		}},
		{"updateDimensionProperties": map[string]any{
			"range":      map[string]any{"sheetId": ref.id, "dimension": "COLUMNS", "startIndex": 0, "endIndex": len(headers)},
			"properties": map[string]int{"pixelSize": 180}, "fields": "pixelSize",
		}},
	}
	return r.google(ctx, http.MethodPost, url.PathEscape(ref.book)+":batchUpdate", map[string]any{"requests": requests}, nil)
}

type catalogSheet struct {
	ref      sheetRef
	category string
	title    string
	required []string
}

func (r *PortalSheetsRepository) catalog() []catalogSheet {
	return []catalogSheet{
		{r.legacyTasks(), "student_task", taskTitle, []string{sourceID, taskTitle, taskDescription, taken}},
		{r.siteTasks(), "student_task", taskTitle, []string{sourceID, taskTitle, taskDescription, taskAudience, taskOpen, taken, portalRecord}},
		{r.topics(), "research", topicTitle, []string{sourceID, topicTitle, topicDirection, topicSupervisor, taken}},
		{r.papers(), "paper", paperTitle, []string{paperTitle, "Название журнала", "Научный руководитель / Преподаватель", "Научный руководитель / Преподаватель, контакт ТГ"}},
		{r.graduates(), "thesis", graduateTitle, []string{graduateTitle, "Научный руководитель", topicDirection}},
	}
}

func (r *PortalSheetsRepository) ListAllResearch(ctx context.Context) ([]domain.ResearchItem, error) {
	// Each catalog sheet can be fetched independently.
	type result struct {
		items []domain.ResearchItem
		err   error
	}
	sources := r.catalog()
	results := make(chan result, len(sources))
	for _, source := range sources {
		go func() {
			t, err := r.readTable(ctx, source.ref, source.required...)
			if err != nil {
				results <- result{err: err}
				return
			}
			results <- result{items: r.catalogRows(t, source)}
		}()
	}
	items := make([]domain.ResearchItem, 0)
	for range sources {
		result := <-results
		if result.err != nil {
			return nil, result.err
		}
		items = append(items, result.items...)
	}
	sort.Slice(items, func(i, j int) bool {
		if items[i].CreatedAt == items[j].CreatedAt {
			return items[i].Title < items[j].Title
		}
		return items[i].CreatedAt > items[j].CreatedAt
	})
	return items, nil
}

func (r *PortalSheetsRepository) catalogRows(t sheetTable, source catalogSheet) []domain.ResearchItem {
	ids := make(map[string]int)
	for i := 1; i < len(t.rows); i++ {
		if t.get(i, source.title) != "" {
			ids[t.get(i, sourceID)]++
		}
	}
	items := make([]domain.ResearchItem, 0, len(t.rows)-1)
	occurrence := make(map[string]int)
	for i := 1; i < len(t.rows); i++ {
		title := t.get(i, source.title)
		if title == "" {
			continue
		}
		var item domain.ResearchItem
		if raw := t.get(i, portalRecord); raw != "" {
			if err := json.Unmarshal([]byte(raw), &item); err != nil || item.ID == "" {
				continue
			}
		}
		fromPortal := item.ID != ""
		if !fromPortal {
			id := t.get(i, sourceID)
			identity := id
			if id == "" || ids[id] > 1 {
				identity = strings.Join([]string{id, title, t.get(i, "Контур"), t.get(i, taskAudience), t.get(i, taskDescription)}, "\x00")
				occurrence[identity]++
				identity = fmt.Sprintf("%s\x00%d", identity, occurrence[identity])
			}
			item.ID = t.get(i, portalID)
			if item.ID == "" {
				sum := sha256.Sum256([]byte(fmt.Sprintf("%d\x00%s", source.ref.id, identity)))
				item.ID = "sheet-" + hex.EncodeToString(sum[:16])
			}
			item.Category = source.category
			item.LabID, item.LabName = "lab-ai-edu", "Лаборатория Университета Иннополис"
			item.TargetAudience = "both"
			item.IsPublic = source.category == "student_task" || source.category == "research"
			item.Status = "planned"
			item.IsOpenForStudents = item.IsPublic
			item.RequiredSkills = []string{}
		}
		item.Title = title
		item.SourceID = t.get(i, sourceID)
		item.SourceSheetID = source.ref.id
		switch source.category {
		case "student_task":
			item.ShortSummary = t.get(i, taskDescription)
			if item.CustomFields == nil {
				item.CustomFields = make(map[string]string)
			}
			for name, header := range map[string]string{
				"taskScope": "Контур", "taskAudience": taskAudience, "taskPortfolio": "Статус портфеля", "taskComplexity": "Сложность",
			} {
				if value := t.get(i, header); value != "" {
					item.CustomFields[name] = value
				}
			}
			if source.ref.id == r.siteTasks().id {
				item.IsOpenForStudents = sheetChecked(t.get(i, taskOpen))
			}
			if !fromPortal {
				item.Description = item.ShortSummary
				item.ResearchDirection = t.get(i, "Контур")
			} else {
				item.TargetAudience = parseEnum(t.get(i, taskAudience), validAudiences, item.TargetAudience)
				item.SupervisorName = t.get(i, "Научный руководитель")
				item.SupervisorContact = t.get(i, "Контакт руководителя")
				item.ResearchDirection = t.get(i, topicDirection)
			}
		case "research":
			item.ResearchDirection = t.get(i, topicDirection)
			item.SupervisorName = t.get(i, topicSupervisor)
			if item.CustomFields == nil {
				item.CustomFields = make(map[string]string)
			}
			item.CustomFields["relatedTasks"] = t.get(i, "С какими задачами свзаны")
			item.CustomFields["specialtyCode"] = t.get(i, "Код научной специальности")
		case "paper":
			item.SupervisorName = t.get(i, "Научный руководитель / Преподаватель")
			item.SupervisorContact = t.get(i, "Научный руководитель / Преподаватель, контакт ТГ")
		case "thesis":
			item.ResearchDirection = t.get(i, topicDirection)
			item.SupervisorName = t.get(i, "Научный руководитель")
		}
		if sheetChecked(t.get(i, taken)) {
			item.Status, item.IsOpenForStudents = "active", false
		}
		items = append(items, item)
	}
	return items
}

func sheetChecked(value string) bool {
	return strings.EqualFold(value, "true") || strings.EqualFold(value, "истина")
}

func (r *PortalSheetsRepository) ListPublicResearch(ctx context.Context, filters domain.ResearchFilters) ([]domain.PublicResearchItem, error) {
	items, err := r.ListAllResearch(ctx)
	if err != nil {
		return nil, err
	}
	public := make([]domain.PublicResearchItem, 0, len(items))
	for _, item := range items {
		if item.IsPublic {
			public = append(public, item.ToPublic())
		}
	}
	return FilterPublicResearch(public, filters), nil
}

func (r *PortalSheetsRepository) GetResearchByID(ctx context.Context, id string) (*domain.ResearchItem, error) {
	items, err := r.ListAllResearch(ctx)
	if err != nil {
		return nil, err
	}
	for _, item := range items {
		if item.ID == id {
			return &item, nil
		}
	}
	return nil, nil
}

func (r *PortalSheetsRepository) GetPublicResearchByID(ctx context.Context, id string) (*domain.PublicResearchItem, error) {
	item, err := r.GetResearchByID(ctx, id)
	if err != nil || item == nil || !item.IsPublic {
		return nil, err
	}
	public := item.ToPublic()
	return &public, nil
}
