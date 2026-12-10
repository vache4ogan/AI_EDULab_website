package storage

import (
	"context"
	"strings"

	"github.com/vache4ogan/AI_EDULab_website/backend/internal/domain"
)

func telegramHandle(value string) string {
	value = strings.TrimSpace(value)
	for _, prefix := range []string{"https://t.me/", "http://t.me/", "t.me/", "@"} {
		if strings.HasPrefix(strings.ToLower(value), prefix) {
			return strings.TrimSuffix(value[len(prefix):], "/")
		}
	}
	return value
}

func (r *PortalSheetsRepository) StudentBacklog(ctx context.Context, category string) ([]domain.ResearchItem, map[string]domain.StudentApplication, error) {
	items := make([]domain.ResearchItem, 0)
	for _, source := range r.catalog() {
		if source.category != category {
			continue
		}
		table, err := r.readTable(ctx, source.ref, source.required...)
		if err != nil {
			return nil, nil, err
		}
		for _, item := range r.catalogRows(table, source) {
			if item.IsPublic && item.Category == category {
				items = append(items, item)
			}
		}
	}
	applications, err := r.ListApplications(ctx)
	if err != nil {
		return nil, nil, err
	}
	claims := make(map[string]domain.StudentApplication)
	for _, app := range applications {
		if app.ResearchID != nil && claims[*app.ResearchID].ID == "" {
			claims[*app.ResearchID] = app
		}
	}
	return items, claims, nil
}

func (r *PortalSheetsRepository) ClaimBacklogItem(ctx context.Context, category, id string, claim domain.ClaimInput) (domain.ResearchItem, domain.StudentApplication, error) {
	if err := r.requireWrites(); err != nil {
		return domain.ResearchItem{}, domain.StudentApplication{}, err
	}
	r.writeMu.Lock()
	defer r.writeMu.Unlock()
	for _, source := range r.catalog() {
		if source.category != category {
			continue
		}
		table, err := r.readTable(ctx, source.ref, source.required...)
		if err != nil {
			return domain.ResearchItem{}, domain.StudentApplication{}, err
		}
		for _, item := range r.catalogRows(table, source) {
			if item.ID != id || !item.IsPublic || item.Category != category {
				continue
			}
			if !item.IsOpenForStudents {
				return domain.ResearchItem{}, domain.StudentApplication{}, ErrAlreadyTaken
			}
			public := item.ToPublic()
			app, err := r.saveApplication(ctx, domain.CreateApplicationInput{
				ApplicationType: "project", StudentFullName: claim.StudentFullName, StudentEmail: claim.StudentEmail,
				StudentTelegram: claim.StudentTelegram, UniversityName: claim.University, EducationLevel: claim.ProgramType,
				EducationProgram: claim.StudyProgram, Course: claim.StudyYear, Motivation: claim.Comment,
			}, &public)
			return item, app, err
		}
	}
	return domain.ResearchItem{}, domain.StudentApplication{}, ErrNotFound
}

func SheetsStudentTask(item domain.ResearchItem, app domain.StudentApplication) domain.StudentTask {
	source := "faculty"
	if item.SourceSheetID == legacyTaskSheetID {
		source = "backlog"
	}
	status := "free"
	if !item.IsOpenForStudents || app.ID != "" {
		status = "taken"
	}
	return domain.StudentTask{
		ID: item.ID, ExternalID: item.SourceID, Source: source, Title: item.Title, Description: item.Description,
		ExpectedResult: item.ExpectedOutcomes, AdditionalInfo: item.CustomFields["taskAdditionalInfo"],
		Contour: item.CustomFields["taskScope"], TargetAudience: item.CustomFields["taskAudience"],
		PortfolioStatus: item.CustomFields["taskPortfolio"], Complexity: item.CustomFields["taskComplexity"],
		Timeline: item.Timeline, SupervisorName: item.SupervisorName,
		Status: status, CanResubmit: item.IsOpenForStudents && app.ID != "", TakenAt: app.CreatedAt, CreatedAt: item.CreatedAt, UpdatedAt: item.UpdatedAt,
	}
}

func SheetsStudentTopic(item domain.ResearchItem, app domain.StudentApplication) domain.StudentTopic {
	status := "free"
	if !item.IsOpenForStudents || app.ID != "" {
		status = "taken"
	}
	return domain.StudentTopic{
		ID: item.ID, ExternalID: item.SourceID, Title: item.Title, Direction: item.ResearchDirection,
		PotentialSupervisors: item.SupervisorName, RelatedTasks: item.CustomFields["relatedTasks"], SpecialtyCode: item.CustomFields["specialtyCode"],
		Description: item.Description, ExpectedResult: item.ExpectedOutcomes,
		Status: status, CanResubmit: item.IsOpenForStudents && app.ID != "", TakenAt: app.CreatedAt, CreatedAt: item.CreatedAt, UpdatedAt: item.UpdatedAt,
	}
}
