package storage

import (
	"context"
	"crypto/rand"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"strings"

	"github.com/vache4ogan/AI_EDULab_website/backend/internal/domain"
)

func portalRecordID(prefix string) (string, error) {
	var id [16]byte
	if _, err := rand.Read(id[:]); err != nil {
		return "", err
	}
	return prefix + "-" + hex.EncodeToString(id[:]), nil
}

func (r *PortalSheetsRepository) CreateResearch(ctx context.Context, input domain.CreateResearchInput) (domain.ResearchItem, error) {
	return r.saveResearch(ctx, input, "")
}

func (r *PortalSheetsRepository) saveResearch(ctx context.Context, input domain.CreateResearchInput, updateID string) (domain.ResearchItem, error) {
	if err := r.requireWrites(); err != nil {
		return domain.ResearchItem{}, err
	}
	sources := r.catalog()
	source := sources[2]
	switch input.Category {
	case "student_task":
		source = sources[1]
	case "paper":
		source = sources[3]
	case "thesis":
		source = sources[4]
	}
	r.writeMu.Lock()
	defer r.writeMu.Unlock()
	table, err := r.readTable(ctx, source.ref, source.required...)
	if err != nil {
		return domain.ResearchItem{}, err
	}
	item := newResearch(input)
	item.ID, err = portalRecordID("RES")
	if err != nil {
		return domain.ResearchItem{}, err
	}
	row := len(table.rows)
	patch := table.patch()
	if updateID != "" || input.Category == "student_task" {
		for i := 1; i < len(table.rows); i++ {
			var previous domain.ResearchItem
			if json.Unmarshal([]byte(table.get(i, portalRecord)), &previous) != nil || previous.ID == "" {
				continue
			}
			matches := updateID != "" && previous.ID == updateID
			if updateID == "" {
				matches = previous.LabID == item.LabID &&
					sameValue(table.get(i, taskTitle), item.Title) &&
					sameValue(table.get(i, "Контакт руководителя"), item.SupervisorContact)
				if input.SupervisorContact == "" {
					matches = matches && sameValue(table.get(i, "Научный руководитель"), item.SupervisorName)
				}
			}
			if matches {
				row, item.ID, item.CreatedAt = i, previous.ID, previous.CreatedAt
				if updateID != "" && input.Category == "student_task" && sheetChecked(table.get(i, taken)) {
					input.TakenInDevelopment = true
				}
				break
			}
		}
		if updateID != "" && row == len(table.rows) {
			return domain.ResearchItem{}, ErrNotFound
		}
	}
	patch.set(row, source.title, item.Title)
	switch input.Category {
	case "student_task":
		item.SourceID = item.ID
		patch.set(row, sourceID, item.SourceID)
		audience := item.CustomFields["taskAudience"]
		if audience == "" {
			audience = item.TargetAudience
		}
		patch.set(row, taskAudience, audience)
		patch.set(row, taskDescription, item.ShortSummary)
		if input.TakenInDevelopment {
			item.Status, item.IsOpenForStudents = "active", false
		}
		patch.set(row, taskOpen, item.IsOpenForStudents)
		patch.set(row, taken, input.TakenInDevelopment)
		patch.set(row, "Научный руководитель", item.SupervisorName)
		patch.set(row, "Контакт руководителя", item.SupervisorContact)
		patch.set(row, topicDirection, item.ResearchDirection)
		for key, header := range map[string]string{"taskComplexity": "Сложность", "taskReuse": "Переиспользование", "taskPortfolio": "Статус портфеля", "taskScope": "Контур"} {
			if value, ok := input.CustomFields[key]; ok || row == len(table.rows) {
				patch.set(row, header, value)
			}
		}
		patch.checkbox(row, taskOpen)
		patch.checkbox(row, taken)
	case "paper":
		patch.set(row, portalID, item.ID)
		patch.set(row, "Название журнала", input.CustomFields["targetVenue"])
		patch.set(row, "Научный руководитель / Преподаватель", item.SupervisorName)
		patch.set(row, "Научный руководитель / Преподаватель, контакт ТГ", item.SupervisorContact)
		for key, header := range map[string]string{
			"paperStatus": "Статус подачи", "paperSubmitted": "Дата подачи",
			"paperPublication": "Дата публикации, если известна или ориентировочно",
			"paperAuthors":     "Автор (ы)", "paperAuthorContact": "Автор, контакт ТГ",
			"paperFee": "Требуется ли оплата", "paperFeeAmount": "Если оплата требуется, сколько",
		} {
			if value, exists := input.CustomFields[key]; exists {
				patch.set(row, header, value)
			}
		}
	case "thesis":
		patch.set(row, portalID, item.ID)
		patch.set(row, "Программа", input.CustomFields["degreeLevel"])
		patch.set(row, "ФИО", input.CustomFields["graduateName"])
		patch.set(row, "Контакт ТГ", input.CustomFields["graduateTelegram"])
		patch.set(row, "Научный руководитель", item.SupervisorName)
		patch.set(row, topicDirection, item.ResearchDirection)
	default:
		item.SourceID = item.ID
		patch.set(row, sourceID, item.SourceID)
		patch.set(row, topicDirection, item.ResearchDirection)
		patch.set(row, topicSupervisor, item.SupervisorName)
		patch.set(row, "С какими задачами свзаны", input.CustomFields["relatedTasks"])
		patch.set(row, "Код научной специальности", input.CustomFields["specialtyCode"])
		patch.set(row, taken, false)
		patch.checkbox(row, taken)
	}
	raw, err := json.Marshal(item)
	if err != nil {
		return domain.ResearchItem{}, err
	}
	patch.set(row, portalRecord, string(raw))
	if err := r.apply(ctx, patch); err != nil {
		return domain.ResearchItem{}, err
	}
	return item, nil
}

func sameValue(a, b string) bool {
	return strings.EqualFold(strings.Join(strings.Fields(a), " "), strings.Join(strings.Fields(b), " "))
}

func (r *PortalSheetsRepository) readClaims(ctx context.Context) (sheetTable, error) {
	return r.readTable(ctx, r.claims(), "ФИО", "Контакт (ТГ)", "Тип программы", "Программа обучения", "Курс", taskSelection, topicSelection)
}

func (r *PortalSheetsRepository) ListApplications(ctx context.Context) ([]domain.StudentApplication, error) {
	table, err := r.readClaims(ctx)
	if err != nil {
		return nil, err
	}
	apps := make([]domain.StudentApplication, 0, len(table.rows)-1)
	for i := len(table.rows) - 1; i > 0; i-- {
		var app domain.StudentApplication
		if raw := table.get(i, claimRecord); raw != "" {
			if err := json.Unmarshal([]byte(raw), &app); err != nil {
				return nil, errors.New("некорректные данные заявки в Google Sheets")
			}
		}
		name := table.get(i, "ФИО")
		if name == "" {
			continue
		}
		app.StudentFullName = name
		app.StudentTelegram = table.get(i, "Контакт (ТГ)")
		app.EducationProgram = table.get(i, "Программа обучения")
		app.Course = table.get(i, "Курс")
		if app.StudentEmail == "" {
			app.StudentEmail = table.get(i, claimEmail)
		}
		if app.ID == "" {
			app.ID = fmt.Sprintf("sheet-claim-%d", i+1)
			app.Status = "new"
			app.ApplicationType = "general"
		}
		if title := table.get(i, taskSelection); title != "" {
			app.ResearchTitle = strPtr(title)
			app.ResearchID = optPtr(table.get(i, taskSelectionID))
			app.ApplicationType = "project"
		} else if title := table.get(i, topicSelection); title != "" {
			app.ResearchTitle = strPtr(title)
			app.ResearchID = optPtr(table.get(i, topicSelectionID))
			app.ApplicationType = "project"
		}
		apps = append(apps, app)
	}
	return apps, nil
}

func (r *PortalSheetsRepository) CreateApplication(ctx context.Context, input domain.CreateApplicationInput) (domain.StudentApplication, error) {
	if err := r.requireWrites(); err != nil {
		return domain.StudentApplication{}, err
	}
	r.writeMu.Lock()
	defer r.writeMu.Unlock()
	if input.ApplicationType != "project" {
		return domain.StudentApplication{}, ErrResearchUnavailable
	}
	related, err := r.verifySelection(ctx, input)
	if err != nil {
		return domain.StudentApplication{}, err
	}
	return r.saveApplication(ctx, input, related)
}

// saveApplication writes one choice while the caller holds writeMu.
func (r *PortalSheetsRepository) saveApplication(ctx context.Context, input domain.CreateApplicationInput, related *domain.PublicResearchItem) (domain.StudentApplication, error) {
	table, err := r.readClaims(ctx)
	if err != nil {
		return domain.StudentApplication{}, err
	}
	app := newApplication(input, related)
	app.ResearchSourceID = related.SourceID
	app.ID, err = portalRecordID("APP")
	if err != nil {
		return domain.StudentApplication{}, err
	}
	row := len(table.rows)
	idColumn, titleColumn := topicSelectionID, topicSelection
	if related.Category == "student_task" {
		idColumn, titleColumn = taskSelectionID, taskSelection
	}
	for i := 1; i < len(table.rows); i++ {
		if table.get(i, idColumn) != related.ID {
			continue
		}
		var previous domain.StudentApplication
		if raw := table.get(i, claimRecord); raw != "" {
			if err := json.Unmarshal([]byte(raw), &previous); err != nil {
				return domain.StudentApplication{}, errors.New("некорректные данные существующей заявки")
			}
		}
		email := previous.StudentEmail
		if email == "" {
			email = table.get(i, claimEmail)
		}
		telegram := telegramHandle(table.get(i, "Контакт (ТГ)"))
		sameStudent := telegram != "" && strings.EqualFold(telegram, telegramHandle(app.StudentTelegram))
		if email != "" && app.StudentEmail != "" {
			sameStudent = sameValue(email, app.StudentEmail)
		}
		if !sameStudent {
			return domain.StudentApplication{}, ErrAlreadyTaken
		}
		row = i
		app.WasUpdated = true
		if app.StudentEmail == "" {
			app.StudentEmail = email
		}
		if app.StudentTelegram == "" {
			app.StudentTelegram = table.get(i, "Контакт (ТГ)")
		}
		if previous.ID != "" {
			app.ID, app.CreatedAt, app.Status = previous.ID, previous.CreatedAt, previous.Status
		} else if id := table.get(i, portalID); id != "" {
			app.ID = id
		}
		break
	}
	patch := table.patch()
	patch.set(row, "ФИО", app.StudentFullName)
	patch.set(row, "Контакт (ТГ)", app.StudentTelegram)
	patch.set(row, "Тип программы", educationLabels[app.EducationLevel])
	patch.set(row, "Программа обучения", app.EducationProgram)
	patch.set(row, "Курс", app.Course)
	patch.set(row, idColumn, related.ID)
	patch.set(row, titleColumn, related.Title)
	raw, err := json.Marshal(app)
	if err != nil {
		return domain.StudentApplication{}, err
	}
	patch.set(row, claimRecord, string(raw))
	if err := r.apply(ctx, patch); err != nil {
		return domain.StudentApplication{}, err
	}
	return app, nil
}

func (r *PortalSheetsRepository) verifySelection(ctx context.Context, input domain.CreateApplicationInput) (*domain.PublicResearchItem, error) {
	selected := input.ResearchRecord
	if selected == nil || selected.ID != deref(input.ResearchID) || !domain.AcceptsStudentApplications(selected.Category) {
		return nil, ErrResearchUnavailable
	}
	for _, source := range r.catalog() {
		if source.ref.id != selected.SourceSheetID {
			continue
		}
		table, err := r.readTable(ctx, source.ref, source.required...)
		if err != nil {
			return nil, err
		}
		for _, item := range r.catalogRows(table, source) {
			if item.ID == selected.ID && domain.AcceptsStudentApplications(item.Category) && item.IsPublic && item.IsOpenForStudents &&
				(item.TargetAudience == "both" || item.TargetAudience == input.UniversityType) {
				public := item.ToPublic()
				return &public, nil
			}
		}
		break
	}
	return nil, ErrResearchUnavailable
}

var educationLabels = map[string]string{"bachelor": "Бакалавриат", "master": "Магистратура", "phd": "Аспирантура", "other": "Другое"}
