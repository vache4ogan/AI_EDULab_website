package storage

import (
	"context"
	"encoding/json"
	"strings"

	"github.com/vache4ogan/AI_EDULab_website/backend/internal/domain"
)

func (r *PortalSheetsRepository) SaveBacklogTask(ctx context.Context, id string, task domain.StudentTask) (domain.StudentTask, error) {
	item, err := r.saveResearch(ctx, domain.CreateResearchInput{
		LabID: "lab-ai-edu", Category: "student_task", Title: task.Title, ShortSummary: task.Description,
		Description: task.Description, ResearchDirection: task.Contour, ExpectedOutcomes: task.ExpectedResult,
		Timeline: task.Timeline, SupervisorName: task.SupervisorName,
		IsPublic: true, IsOpenForStudents: task.Status != "taken", TakenInDevelopment: task.Status == "taken",
		TargetAudience: "both", Status: "recruiting", RequiredSkills: []string{},
		CustomFields: map[string]string{
			"taskScope": task.Contour, "taskAudience": task.TargetAudience, "taskPortfolio": task.PortfolioStatus,
			"taskComplexity": task.Complexity, "taskAdditionalInfo": task.AdditionalInfo,
		},
	}, id)
	if err != nil {
		return domain.StudentTask{}, err
	}
	task = SheetsStudentTask(item, domain.StudentApplication{})
	return task, nil
}

func (r *PortalSheetsRepository) SavePaper(ctx context.Context, id string, paper domain.PlannedPaper) (domain.PlannedPaper, error) {
	fee := "Нет"
	if paper.PaymentRequired {
		fee = "Да"
	}
	item, err := r.saveResearch(ctx, domain.CreateResearchInput{
		Category: "paper", LabID: "lab-ai-edu", Title: paper.Title, SupervisorName: paper.SupervisorName,
		SupervisorContact: paper.SupervisorTelegram, TargetAudience: "both", Status: "planned",
		CustomFields: map[string]string{
			"paperStatus": paper.SubmissionStatus, "paperSubmitted": paper.SubmissionDate,
			"paperPublication": paper.PublicationDate, "paperAuthors": paper.Authors, "targetVenue": paper.Journal,
			"paperAuthorContact": paper.AuthorTelegram, "paperFee": fee, "paperFeeAmount": paper.PaymentAmount,
			"paperNotes": paper.Notes,
		},
	}, id)
	if err != nil {
		return domain.PlannedPaper{}, err
	}
	paper.ID, paper.CreatedAt, paper.UpdatedAt = item.ID, item.CreatedAt, item.UpdatedAt
	return paper, nil
}

func (r *PortalSheetsRepository) SaveGraduates(ctx context.Context, id string, graduates []domain.GraduateStudent) ([]domain.GraduateStudent, error) {
	if err := r.requireWrites(); err != nil {
		return nil, err
	}
	r.writeMu.Lock()
	defer r.writeMu.Unlock()
	table, err := r.readTable(ctx, r.graduates(), "Программа", "ФИО", "Контакт ТГ", topicDirection, "Научный руководитель", graduateTitle)
	if err != nil {
		return nil, err
	}
	patch := table.patch()
	results := make([]domain.GraduateStudent, 0, len(graduates))
	for i, graduate := range graduates {
		row := len(table.rows) + i
		item := newResearch(domain.CreateResearchInput{
			LabID: "lab-ai-edu", Category: "thesis", Title: graduate.ThesisTopic,
			SupervisorName: graduate.SupervisorName, ResearchDirection: graduate.ResearchDirection,
			TargetAudience: "both", Status: "planned",
			CustomFields: map[string]string{
				"degreeLevel": graduate.DegreeLevel, "graduateName": graduate.FullName, "graduateTelegram": graduate.Contact,
				"graduateSpecialty": graduate.SpecialtyCode, "graduateDefense": graduate.ExpectedDefense, "graduateNotes": graduate.Notes,
			},
		})
		if id != "" {
			var previous domain.ResearchItem
			row, previous, err = findOwnedRecord(table, id)
			if err != nil {
				return nil, err
			}
			item.ID, item.CreatedAt = previous.ID, previous.CreatedAt
		} else {
			item.ID, err = portalRecordID("RES")
			if err != nil {
				return nil, err
			}
		}
		program := graduate.StudyProgram
		if program == "" {
			program = educationLabels[graduate.DegreeLevel]
		}
		patch.set(row, "Программа", program)
		patch.set(row, "ФИО", graduate.FullName)
		patch.set(row, "Контакт ТГ", graduate.Contact)
		patch.set(row, "Научный руководитель", graduate.SupervisorName)
		patch.set(row, topicDirection, graduate.ResearchDirection)
		patch.set(row, graduateTitle, graduate.ThesisTopic)
		patch.set(row, portalID, item.ID)
		raw, err := json.Marshal(item)
		if err != nil {
			return nil, err
		}
		patch.set(row, portalRecord, string(raw))
		graduate.ID, graduate.CreatedAt, graduate.UpdatedAt = item.ID, item.CreatedAt, item.UpdatedAt
		results = append(results, graduate)
	}
	if err := r.apply(ctx, patch); err != nil {
		return nil, err
	}
	return results, nil
}

func findOwnedRecord(table sheetTable, id string) (int, domain.ResearchItem, error) {
	for row := 1; row < len(table.rows); row++ {
		var item domain.ResearchItem
		if json.Unmarshal([]byte(table.get(row, portalRecord)), &item) == nil && item.ID == id {
			return row, item, nil
		}
	}
	return 0, domain.ResearchItem{}, ErrNotFound
}

func (r *PortalSheetsRepository) DeleteFacultyRecord(ctx context.Context, category, id string) error {
	if err := r.requireWrites(); err != nil {
		return err
	}
	ref := r.papers()
	if category == "student_task" {
		ref = r.siteTasks()
	}
	r.writeMu.Lock()
	defer r.writeMu.Unlock()
	table, err := r.readTable(ctx, ref)
	if err != nil {
		return err
	}
	row, _, err := findOwnedRecord(table, id)
	if err != nil {
		return err
	}
	patch := table.patch()
	patch.requests = append(patch.requests, map[string]any{"deleteDimension": map[string]any{
		"range": map[string]any{"sheetId": ref.id, "dimension": "ROWS", "startIndex": row, "endIndex": row + 1},
	}})
	return r.apply(ctx, patch)
}

func (r *PortalSheetsRepository) FacultyWorkspace(ctx context.Context, directions []domain.FacultyDirection) (domain.FacultyWorkspace, error) {
	workspace := domain.FacultyWorkspace{
		Directions: directions, Papers: []domain.PlannedPaper{}, Graduates: []domain.GraduateStudent{},
		Tasks: []domain.StudentTask{}, Topics: []domain.StudentTopic{},
	}
	for _, source := range r.catalog() {
		switch source.category {
		case "student_task", "research":
			table, err := r.readTable(ctx, source.ref, source.required...)
			if err != nil {
				return workspace, err
			}
			for _, item := range r.catalogRows(table, source) {
				if source.category == "student_task" {
					workspace.Tasks = append(workspace.Tasks, SheetsStudentTask(item, domain.StudentApplication{}))
				} else if item.Category == "research" {
					workspace.Topics = append(workspace.Topics, SheetsStudentTopic(item, domain.StudentApplication{}))
				}
			}
		case "paper", "thesis":
			table, err := r.readTable(ctx, source.ref, source.required...)
			if err != nil {
				return workspace, err
			}
			for row := 1; row < len(table.rows); row++ {
				var item domain.ResearchItem
				_ = json.Unmarshal([]byte(table.get(row, portalRecord)), &item)
				id := item.ID
				if id == "" {
					id = table.get(row, portalID)
				}
				if source.category == "paper" && table.get(row, paperTitle) != "" {
					fee := table.get(row, "Требуется ли оплата")
					workspace.Papers = append(workspace.Papers, domain.PlannedPaper{
						ID: id, Title: table.get(row, paperTitle), Authors: table.get(row, "Автор (ы)"),
						Journal: table.get(row, "Название журнала"), AuthorTelegram: table.get(row, "Автор, контакт ТГ"),
						SubmissionStatus: table.get(row, "Статус подачи"), SubmissionDate: table.get(row, "Дата подачи"),
						PublicationDate:    table.get(row, "Дата публикации, если известна или ориентировочно"),
						SupervisorName:     table.get(row, "Научный руководитель / Преподаватель"),
						SupervisorTelegram: table.get(row, "Научный руководитель / Преподаватель, контакт ТГ"),
						PaymentRequired:    sheetChecked(fee) || strings.EqualFold(fee, "да"),
						PaymentAmount:      table.get(row, "Если оплата требуется, сколько"), Notes: item.CustomFields["paperNotes"],
						CreatedAt: item.CreatedAt, UpdatedAt: item.UpdatedAt,
					})
				}
				if source.category == "thesis" && (table.get(row, "ФИО") != "" || table.get(row, graduateTitle) != "") {
					workspace.Graduates = append(workspace.Graduates, domain.GraduateStudent{
						ID: id, FullName: table.get(row, "ФИО"), Contact: table.get(row, "Контакт ТГ"),
						DegreeLevel: item.CustomFields["degreeLevel"], StudyProgram: table.get(row, "Программа"),
						ThesisTopic: table.get(row, graduateTitle), SupervisorName: table.get(row, "Научный руководитель"),
						ResearchDirection: table.get(row, topicDirection), SpecialtyCode: item.CustomFields["graduateSpecialty"],
						ExpectedDefense: item.CustomFields["graduateDefense"], Notes: item.CustomFields["graduateNotes"],
						CreatedAt: item.CreatedAt, UpdatedAt: item.UpdatedAt,
					})
				}
			}
		}
	}
	apps, err := r.ListApplications(ctx)
	if err != nil {
		return workspace, err
	}
	claims := make(map[string]domain.StudentApplication)
	for _, app := range apps {
		if app.ResearchID != nil && claims[*app.ResearchID].ID == "" {
			claims[*app.ResearchID] = app
		}
	}
	for i := range workspace.Tasks {
		task := &workspace.Tasks[i]
		if app, ok := claims[task.ID]; ok {
			task.Status, task.TakenAt, task.ClaimedBy = "taken", app.CreatedAt, claimsDetails(app)
		}
	}
	for i := range workspace.Topics {
		topic := &workspace.Topics[i]
		if app, ok := claims[topic.ID]; ok {
			topic.Status, topic.TakenAt, topic.ClaimedBy = "taken", app.CreatedAt, claimsDetails(app)
		}
	}
	return workspace, nil
}

func claimsDetails(app domain.StudentApplication) *domain.StudentClaim {
	return &domain.StudentClaim{
		StudentFullName: app.StudentFullName, StudentEmail: app.StudentEmail, StudentTelegram: app.StudentTelegram,
		University: app.UniversityName, EducationLevel: app.EducationLevel, ProgramType: app.EducationLevel,
		StudyProgram: app.EducationProgram, StudyYear: app.Course, Comment: app.Motivation, ClaimedAt: app.CreatedAt,
	}
}
