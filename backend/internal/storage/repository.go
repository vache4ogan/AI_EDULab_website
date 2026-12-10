package storage

import (
	"context"
	"crypto/rand"
	"encoding/hex"
	"errors"
	"fmt"
	"strings"
	"time"

	"github.com/vache4ogan/AI_EDULab_website/backend/internal/domain"
)

// ErrResearchUnavailable is returned when a project application targets a research item
// that no longer exists or is no longer public.
var ErrResearchUnavailable = errors.New("выбранное исследование недоступно для подачи заявки")

// Repository isolates all data access so Google Sheets can be swapped for PostgreSQL
// without changing HTTP handlers or frontend contracts.
type Repository interface {
	StorageStatus() domain.StorageStatus
	ListPublicResearch(ctx context.Context, filters domain.ResearchFilters) ([]domain.PublicResearchItem, error)
	ListAllResearch(ctx context.Context) ([]domain.ResearchItem, error)
	GetResearchByID(ctx context.Context, id string) (*domain.ResearchItem, error)
	GetPublicResearchByID(ctx context.Context, id string) (*domain.PublicResearchItem, error)
	CreateResearch(ctx context.Context, input domain.CreateResearchInput) (domain.ResearchItem, error)
	ListApplications(ctx context.Context) ([]domain.StudentApplication, error)
	CreateApplication(ctx context.Context, input domain.CreateApplicationInput) (domain.StudentApplication, error)
}

func GenerateID(prefix string) string {
	b := make([]byte, 4)
	_, _ = rand.Read(b)
	return fmt.Sprintf("%s-%d-%s", prefix, time.Now().UTC().Year(), strings.ToUpper(hex.EncodeToString(b)))
}

func FilterPublicResearch(items []domain.PublicResearchItem, f domain.ResearchFilters) []domain.PublicResearchItem {
	q := strings.ToLower(strings.TrimSpace(f.Query))
	out := make([]domain.PublicResearchItem, 0, len(items))

	for _, item := range items {
		if f.LabID != "" && f.LabID != "all" && item.LabID != f.LabID {
			continue
		}
		if f.Category != "" && f.Category != "all" && item.Category != f.Category {
			continue
		}
		if f.Direction != "" && f.Direction != "all" && item.ResearchDirection != f.Direction {
			continue
		}
		if f.Audience != "" && f.Audience != "all" {
			if f.Audience == "external" && item.TargetAudience == "innopolis" {
				continue
			}
			if f.Audience == "innopolis" && item.TargetAudience == "external" {
				continue
			}
		}
		if f.OnlyOpen && !item.IsOpenForStudents {
			continue
		}
		if q != "" {
			haystack := strings.ToLower(strings.Join([]string{
				item.ID,
				item.Title,
				item.ShortSummary,
				item.Description,
				item.LabName,
				item.ResearchDirection,
				item.SupervisorName,
				item.RequiredHelp,
				strings.Join(item.RequiredSkills, " "),
			}, " "))
			if !strings.Contains(haystack, q) {
				continue
			}
		}
		out = append(out, item)
	}
	return out
}

func newResearch(input domain.CreateResearchInput) domain.ResearchItem {
	labName := "Лаборатория Университета Иннополис"
	if lab, ok := FindLabByID(input.LabID); ok {
		labName = lab.Name
	}

	now := time.Now().UTC().Format(time.RFC3339Nano)
	return domain.ResearchItem{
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

}

func newApplication(input domain.CreateApplicationInput, related *domain.PublicResearchItem) domain.StudentApplication {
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

	return domain.StudentApplication{
		ID:                  GenerateID("APP"),
		ApplicationType:     input.ApplicationType,
		ResearchID:          researchID,
		ResearchTitle:       researchTitle,
		LabID:               labID,
		LabName:             labName,
		SupervisorName:      supervisorName,
		StudentFullName:     input.StudentFullName,
		StudentEmail:        input.StudentEmail,
		StudentTelegram:     input.StudentTelegram,
		EducationProgram:    input.EducationProgram,
		Course:              input.Course,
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

}
