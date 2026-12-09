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
