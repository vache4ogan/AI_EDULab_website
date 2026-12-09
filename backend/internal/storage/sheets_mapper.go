package storage

import (
	"encoding/json"
	"strings"
	"time"

	"github.com/vache4ogan/AI_EDULab_website/backend/internal/domain"
)

var (
	validCategories  = map[string]bool{"research": true, "paper": true, "thesis": true, "conference": true, "student_task": true}
	validStatuses    = map[string]bool{"active": true, "planned": true, "recruiting": true, "completed": true}
	validAudiences   = map[string]bool{"innopolis": true, "external": true, "both": true}
	validAppStatuses = map[string]bool{"new": true, "in_review": true, "accepted": true, "rejected": true}
	validAppTypes    = map[string]bool{"project": true, "general": true, "ongoing_research": true}
	validUniTypes    = map[string]bool{"innopolis": true, "external": true}
	validEduLevels   = map[string]bool{"bachelor": true, "master": true, "phd": true, "other": true}
	validTracks      = map[string]bool{"newcomer": true, "already_researching": true}
)

func parseEnum(val string, allowed map[string]bool, fallback string) string {
	t := strings.TrimSpace(val)
	if allowed[t] {
		return t
	}
	return fallback
}

// sanitizeCell escapes leading formula characters as defense-in-depth alongside RAW input.
func sanitizeCell(v string) string {
	if v == "" {
		return ""
	}
	switch v[0] {
	case '=', '+', '-', '@', '\t', '\r':
		return "'" + v
	default:
		return v
	}
}

func cell(row []string, idx int) string {
	if idx >= len(row) {
		return ""
	}
	return strings.TrimSpace(row[idx])
}

func boolStr(v bool) string {
	if v {
		return "TRUE"
	}
	return "FALSE"
}

func deref(p *string) string {
	if p == nil {
		return ""
	}
	return *p
}

func optPtr(s string) *string {
	if s == "" {
		return nil
	}
	return &s
}

func ResearchToRow(item domain.ResearchItem) []any {
	cfJSON := "{}"
	if len(item.CustomFields) > 0 {
		if raw, err := json.Marshal(item.CustomFields); err == nil {
			cfJSON = string(raw)
		}
	}
	return []any{
		item.ID,
		item.LabID,
		sanitizeCell(item.LabName),
		item.Category,
		sanitizeCell(item.Title),
		sanitizeCell(item.ShortSummary),
		sanitizeCell(item.Description),
		sanitizeCell(item.ResearchDirection),
		sanitizeCell(item.SupervisorName),
		sanitizeCell(item.SupervisorRole),
		sanitizeCell(item.SupervisorContact),
		sanitizeCell(item.RequiredHelp),
		sanitizeCell(strings.Join(item.RequiredSkills, ", ")),
		sanitizeCell(item.ExpectedOutcomes),
		sanitizeCell(item.Timeline),
		item.TargetAudience,
		boolStr(item.IsOpenForStudents),
		boolStr(item.IsPublic),
		item.Status,
		item.CreatedAt,
		item.UpdatedAt,
		cfJSON,
	}
}

func RowToResearch(row []string) (domain.ResearchItem, bool) {
	if len(row) < 5 || cell(row, 0) == "" {
		return domain.ResearchItem{}, false
	}

	var cf map[string]string
	if raw := cell(row, 21); raw != "" {
		_ = json.Unmarshal([]byte(raw), &cf)
	}

	skills := []string{}
	for _, s := range strings.Split(cell(row, 12), ",") {
		if t := strings.TrimSpace(s); t != "" {
			skills = append(skills, t)
		}
	}

	now := time.Now().UTC().Format(time.RFC3339Nano)
	createdAt := cell(row, 19)
	if createdAt == "" {
		createdAt = now
	}
	updatedAt := cell(row, 20)
	if updatedAt == "" {
		updatedAt = createdAt
	}

	labID := cell(row, 1)
	if labID == "" {
		labID = "lab-ai-edu"
	}
	labName := cell(row, 2)
	if labName == "" {
		labName = "Лаборатория Университета Иннополис"
	}

	return domain.ResearchItem{
		ID:                cell(row, 0),
		LabID:             labID,
		LabName:           labName,
		Category:          parseEnum(cell(row, 3), validCategories, "research"),
		Title:             cell(row, 4),
		ShortSummary:      cell(row, 5),
		Description:       cell(row, 6),
		ResearchDirection: cell(row, 7),
		SupervisorName:    cell(row, 8),
		SupervisorRole:    cell(row, 9),
		SupervisorContact: cell(row, 10),
		RequiredHelp:      cell(row, 11),
		RequiredSkills:    skills,
		ExpectedOutcomes:  cell(row, 13),
		Timeline:          cell(row, 14),
		TargetAudience:    parseEnum(cell(row, 15), validAudiences, "both"),
		IsOpenForStudents: strings.EqualFold(cell(row, 16), "TRUE"),
		IsPublic:          strings.EqualFold(cell(row, 17), "TRUE"),
		Status:            parseEnum(cell(row, 18), validStatuses, "active"),
		CreatedAt:         createdAt,
		UpdatedAt:         updatedAt,
		CustomFields:      cf,
	}, true
}

func ApplicationToRow(app domain.StudentApplication) []any {
	return []any{
		app.ID,
		app.CreatedAt,
		app.Status,
		app.ApplicationType,
		deref(app.ResearchID),
		sanitizeCell(deref(app.ResearchTitle)),
		deref(app.LabID),
		sanitizeCell(deref(app.LabName)),
		sanitizeCell(deref(app.SupervisorName)),
		sanitizeCell(app.StudentFullName),
		sanitizeCell(app.StudentEmail),
		app.UniversityType,
		sanitizeCell(app.UniversityName),
		app.EducationLevel,
		app.StudentTrack,
		sanitizeCell(app.CurrentResearchInfo),
		sanitizeCell(app.Skills),
		sanitizeCell(app.Motivation),
		sanitizeCell(app.Links),
	}
}

func RowToApplication(row []string) (domain.StudentApplication, bool) {
	if len(row) < 11 || cell(row, 0) == "" {
		return domain.StudentApplication{}, false
	}

	createdAt := cell(row, 1)
	if createdAt == "" {
		createdAt = time.Now().UTC().Format(time.RFC3339Nano)
	}

	return domain.StudentApplication{
		ID:                  cell(row, 0),
		CreatedAt:           createdAt,
		Status:              parseEnum(cell(row, 2), validAppStatuses, "new"),
		ApplicationType:     parseEnum(cell(row, 3), validAppTypes, "project"),
		ResearchID:          optPtr(cell(row, 4)),
		ResearchTitle:       optPtr(cell(row, 5)),
		LabID:               optPtr(cell(row, 6)),
		LabName:             optPtr(cell(row, 7)),
		SupervisorName:      optPtr(cell(row, 8)),
		StudentFullName:     cell(row, 9),
		StudentEmail:        cell(row, 10),
		UniversityType:      parseEnum(cell(row, 11), validUniTypes, "innopolis"),
		UniversityName:      cell(row, 12),
		EducationLevel:      parseEnum(cell(row, 13), validEduLevels, "bachelor"),
		StudentTrack:        parseEnum(cell(row, 14), validTracks, "newcomer"),
		CurrentResearchInfo: cell(row, 15),
		Skills:              cell(row, 16),
		Motivation:          cell(row, 17),
		Links:               cell(row, 18),
	}, true
}
