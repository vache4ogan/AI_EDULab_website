package storage

import (
	"context"
	"sort"
	"sync"
	"time"

	"github.com/vache4ogan/AI_EDULab_website/backend/internal/config"
	"github.com/vache4ogan/AI_EDULab_website/backend/internal/domain"
)

type DemoRepository struct {
	mu           sync.RWMutex
	cfg          config.Config
	research     []domain.ResearchItem
	applications []domain.StudentApplication
}

func NewDemoRepository(cfg config.Config) *DemoRepository {
	return &DemoRepository{
		cfg:          cfg,
		research:     SeedResearch(),
		applications: SeedApplications(),
	}
}

func (r *DemoRepository) StorageStatus() domain.StorageStatus {
	return domain.StorageStatus{
		Mode:                  "demo",
		WriteEnabled:          r.cfg.DemoWriteEnabled,
		SpreadsheetConfigured: r.cfg.SheetsSpreadsheetID != "",
		OAuthConfigured:       r.cfg.IsGoogleOAuthConfigured(),
	}
}

func (r *DemoRepository) ListAllResearch(_ context.Context) ([]domain.ResearchItem, error) {
	r.mu.RLock()
	defer r.mu.RUnlock()

	items := make([]domain.ResearchItem, len(r.research))
	copy(items, r.research)
	sort.Slice(items, func(i, j int) bool {
		return items[i].CreatedAt > items[j].CreatedAt
	})
	return items, nil
}

func (r *DemoRepository) ListPublicResearch(ctx context.Context, filters domain.ResearchFilters) ([]domain.PublicResearchItem, error) {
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

func (r *DemoRepository) GetResearchByID(_ context.Context, id string) (*domain.ResearchItem, error) {
	r.mu.RLock()
	defer r.mu.RUnlock()

	for _, item := range r.research {
		if item.ID == id {
			cp := item
			return &cp, nil
		}
	}
	return nil, nil
}

func (r *DemoRepository) GetPublicResearchByID(_ context.Context, id string) (*domain.PublicResearchItem, error) {
	r.mu.RLock()
	defer r.mu.RUnlock()

	for _, item := range r.research {
		if item.ID == id && item.IsPublic {
			pub := item.ToPublic()
			return &pub, nil
		}
	}
	return nil, nil
}

func (r *DemoRepository) CreateResearch(_ context.Context, input domain.CreateResearchInput) (domain.ResearchItem, error) {
	r.mu.Lock()
	defer r.mu.Unlock()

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

	r.research = append([]domain.ResearchItem{item}, r.research...)
	return item, nil
}

func (r *DemoRepository) ListApplications(_ context.Context) ([]domain.StudentApplication, error) {
	r.mu.RLock()
	defer r.mu.RUnlock()

	apps := make([]domain.StudentApplication, len(r.applications))
	copy(apps, r.applications)
	sort.Slice(apps, func(i, j int) bool {
		return apps[i].CreatedAt > apps[j].CreatedAt
	})
	return apps, nil
}

func (r *DemoRepository) CreateApplication(_ context.Context, input domain.CreateApplicationInput) (domain.StudentApplication, error) {
	r.mu.Lock()
	defer r.mu.Unlock()

	var related *domain.PublicResearchItem
	if input.ApplicationType == "project" {
		if input.Research != nil {
			related = input.Research
		} else if input.ResearchID != nil && *input.ResearchID != "" {
			for _, item := range r.research {
				if item.ID == *input.ResearchID && item.IsPublic {
					pub := item.ToPublic()
					related = &pub
					break
				}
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

	r.applications = append([]domain.StudentApplication{app}, r.applications...)
	return app, nil
}
