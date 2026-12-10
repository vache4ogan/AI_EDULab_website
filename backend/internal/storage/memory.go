package storage

import (
	"context"
	"sort"
	"sync"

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

	item := newResearch(input)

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

	app := newApplication(input, related)

	r.applications = append([]domain.StudentApplication{app}, r.applications...)
	return app, nil
}
