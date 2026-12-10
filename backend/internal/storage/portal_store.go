package storage

import (
	"encoding/json"
	"errors"
	"os"
	"path/filepath"
	"sync"
	"time"

	"github.com/vache4ogan/AI_EDULab_website/backend/internal/domain"
)

var (
	ErrNotFound     = errors.New("запись не найдена")
	ErrAlreadyTaken = errors.New("запись уже занята другим студентом")
)

type portalSnapshot struct {
	Papers     []domain.PlannedPaper     `json:"papers"`
	Graduates  []domain.GraduateStudent  `json:"graduates"`
	Directions []domain.FacultyDirection `json:"directions"`
	Tasks      []domain.StudentTask      `json:"tasks"`
	Topics     []domain.StudentTopic     `json:"topics"`
}

// PortalStore persists faculty internal records and student tasks/topics
// to a local JSON file (when filePath is non-empty) so statuses survive restarts.
type PortalStore struct {
	mu       sync.Mutex
	filePath string
	data     portalSnapshot
}

func NewPortalStore(filePath string) *PortalStore {
	s := &PortalStore{
		filePath: filePath,
		data:     seedPortalSnapshot(),
	}
	if filePath != "" {
		if raw, err := os.ReadFile(filePath); err == nil && len(raw) > 0 {
			var loaded portalSnapshot
			if err := json.Unmarshal(raw, &loaded); err == nil {
				if loaded.Papers == nil {
					loaded.Papers = []domain.PlannedPaper{}
				}
				if loaded.Graduates == nil {
					loaded.Graduates = []domain.GraduateStudent{}
				}
				if loaded.Directions == nil {
					loaded.Directions = []domain.FacultyDirection{}
				}
				if loaded.Tasks == nil {
					loaded.Tasks = []domain.StudentTask{}
				}
				if loaded.Topics == nil {
					loaded.Topics = []domain.StudentTopic{}
				}
				s.data = loaded
				return s
			}
		}
		_ = s.persistLocked()
	}
	return s
}

func (s *PortalStore) persistLocked() error {
	if s.filePath == "" {
		return nil
	}
	dir := filepath.Dir(s.filePath)
	if err := os.MkdirAll(dir, 0o755); err != nil {
		return err
	}
	raw, err := json.MarshalIndent(s.data, "", "  ")
	if err != nil {
		return err
	}
	tmp := s.filePath + ".tmp"
	if err := os.WriteFile(tmp, raw, 0o600); err != nil {
		return err
	}
	return os.Rename(tmp, s.filePath)
}

func cloneClaim(c *domain.StudentClaim) *domain.StudentClaim {
	if c == nil {
		return nil
	}
	cp := *c
	return &cp
}

// ---- Student Public Reads & Claims ----

func (s *PortalStore) ListPublicTasks() (free []domain.PublicStudentTask, taken []domain.PublicStudentTask) {
	s.mu.Lock()
	defer s.mu.Unlock()

	free = make([]domain.PublicStudentTask, 0)
	taken = make([]domain.PublicStudentTask, 0)
	for _, t := range s.data.Tasks {
		pub := t.ToPublic()
		if t.Status == "taken" {
			taken = append(taken, pub)
		} else {
			free = append(free, pub)
		}
	}
	return free, taken
}

func (s *PortalStore) ClaimTask(id string, claim domain.ClaimInput) (domain.PublicStudentTask, error) {
	s.mu.Lock()
	defer s.mu.Unlock()

	for i := range s.data.Tasks {
		if s.data.Tasks[i].ID != id {
			continue
		}
		if s.data.Tasks[i].Status == "taken" {
			return domain.PublicStudentTask{}, ErrAlreadyTaken
		}
		now := time.Now().UTC().Format(time.RFC3339Nano)
		prevUpdatedAt := s.data.Tasks[i].UpdatedAt
		s.data.Tasks[i].Status = "taken"
		s.data.Tasks[i].TakenAt = now
		s.data.Tasks[i].UpdatedAt = now
		s.data.Tasks[i].ClaimedBy = &domain.StudentClaim{
			StudentFullName: claim.StudentFullName,
			StudentEmail:    claim.StudentEmail,
			StudentTelegram: claim.StudentTelegram,
			University:      claim.University,
			EducationLevel:  claim.EducationLevel,
			ProgramType:     claim.ProgramType,
			StudyProgram:    claim.StudyProgram,
			StudyYear:       claim.StudyYear,
			Comment:         claim.Comment,
			ClaimedAt:       now,
		}
		if err := s.persistLocked(); err != nil {
			// Roll back in-memory state if persistence fails
			s.data.Tasks[i].Status = "free"
			s.data.Tasks[i].TakenAt = ""
			s.data.Tasks[i].UpdatedAt = prevUpdatedAt
			s.data.Tasks[i].ClaimedBy = nil
			return domain.PublicStudentTask{}, err
		}
		return s.data.Tasks[i].ToPublic(), nil
	}
	return domain.PublicStudentTask{}, ErrNotFound
}

func (s *PortalStore) ListPublicTopics() (free []domain.PublicStudentTopic, taken []domain.PublicStudentTopic) {
	s.mu.Lock()
	defer s.mu.Unlock()

	free = make([]domain.PublicStudentTopic, 0)
	taken = make([]domain.PublicStudentTopic, 0)
	for _, t := range s.data.Topics {
		pub := t.ToPublic()
		if t.Status == "taken" {
			taken = append(taken, pub)
		} else {
			free = append(free, pub)
		}
	}
	return free, taken
}

func (s *PortalStore) ClaimTopic(id string, claim domain.ClaimInput) (domain.PublicStudentTopic, error) {
	s.mu.Lock()
	defer s.mu.Unlock()

	for i := range s.data.Topics {
		if s.data.Topics[i].ID != id {
			continue
		}
		if s.data.Topics[i].Status == "taken" {
			return domain.PublicStudentTopic{}, ErrAlreadyTaken
		}
		now := time.Now().UTC().Format(time.RFC3339Nano)
		prevUpdatedAt := s.data.Topics[i].UpdatedAt
		s.data.Topics[i].Status = "taken"
		s.data.Topics[i].TakenAt = now
		s.data.Topics[i].UpdatedAt = now
		s.data.Topics[i].ClaimedBy = &domain.StudentClaim{
			StudentFullName: claim.StudentFullName,
			StudentEmail:    claim.StudentEmail,
			StudentTelegram: claim.StudentTelegram,
			University:      claim.University,
			EducationLevel:  claim.EducationLevel,
			ProgramType:     claim.ProgramType,
			StudyProgram:    claim.StudyProgram,
			StudyYear:       claim.StudyYear,
			Comment:         claim.Comment,
			ClaimedAt:       now,
		}
		if err := s.persistLocked(); err != nil {
			s.data.Topics[i].Status = "free"
			s.data.Topics[i].TakenAt = ""
			s.data.Topics[i].UpdatedAt = prevUpdatedAt
			s.data.Topics[i].ClaimedBy = nil
			return domain.PublicStudentTopic{}, err
		}
		return s.data.Topics[i].ToPublic(), nil
	}
	return domain.PublicStudentTopic{}, ErrNotFound
}

// ---- Faculty Internal Workspace ----

func (s *PortalStore) GetFacultyWorkspace() domain.FacultyWorkspace {
	s.mu.Lock()
	defer s.mu.Unlock()

	ws := domain.FacultyWorkspace{
		Papers:     append([]domain.PlannedPaper{}, s.data.Papers...),
		Graduates:  append([]domain.GraduateStudent{}, s.data.Graduates...),
		Directions: append([]domain.FacultyDirection{}, s.data.Directions...),
		Tasks:      make([]domain.StudentTask, len(s.data.Tasks)),
		Topics:     make([]domain.StudentTopic, len(s.data.Topics)),
	}
	for i, t := range s.data.Tasks {
		t.ClaimedBy = cloneClaim(t.ClaimedBy)
		ws.Tasks[i] = t
	}
	for i, t := range s.data.Topics {
		t.ClaimedBy = cloneClaim(t.ClaimedBy)
		ws.Topics[i] = t
	}
	return ws
}

// ---- Planned Papers ----

func (s *PortalStore) CreatePaper(p domain.PlannedPaper) (domain.PlannedPaper, error) {
	s.mu.Lock()
	defer s.mu.Unlock()

	now := time.Now().UTC().Format(time.RFC3339Nano)
	p.ID = GenerateID("PAP")
	p.CreatedAt = now
	p.UpdatedAt = now
	s.data.Papers = append([]domain.PlannedPaper{p}, s.data.Papers...)
	if err := s.persistLocked(); err != nil {
		s.data.Papers = s.data.Papers[1:]
		return domain.PlannedPaper{}, err
	}
	return p, nil
}

func (s *PortalStore) UpdatePaper(id string, upd domain.PlannedPaper) (domain.PlannedPaper, error) {
	s.mu.Lock()
	defer s.mu.Unlock()

	for i := range s.data.Papers {
		if s.data.Papers[i].ID != id {
			continue
		}
		prev := s.data.Papers[i]
		upd.ID = prev.ID
		upd.CreatedAt = prev.CreatedAt
		upd.UpdatedAt = time.Now().UTC().Format(time.RFC3339Nano)
		s.data.Papers[i] = upd
		if err := s.persistLocked(); err != nil {
			s.data.Papers[i] = prev
			return domain.PlannedPaper{}, err
		}
		return upd, nil
	}
	return domain.PlannedPaper{}, ErrNotFound
}

func (s *PortalStore) DeletePaper(id string) error {
	s.mu.Lock()
	defer s.mu.Unlock()

	for i := range s.data.Papers {
		if s.data.Papers[i].ID != id {
			continue
		}
		prev := append([]domain.PlannedPaper(nil), s.data.Papers...)
		s.data.Papers = append(s.data.Papers[:i], s.data.Papers[i+1:]...)
		if err := s.persistLocked(); err != nil {
			s.data.Papers = prev
			return err
		}
		return nil
	}
	return ErrNotFound
}

// ---- Graduate Students ----

func (s *PortalStore) CreateGraduates(items []domain.GraduateStudent) ([]domain.GraduateStudent, error) {
	s.mu.Lock()
	defer s.mu.Unlock()

	now := time.Now().UTC().Format(time.RFC3339Nano)
	created := make([]domain.GraduateStudent, len(items))
	for i, item := range items {
		item.ID = GenerateID("GRD")
		item.CreatedAt = now
		item.UpdatedAt = now
		created[i] = item
	}
	prev := s.data.Graduates
	s.data.Graduates = append(created, s.data.Graduates...)
	if err := s.persistLocked(); err != nil {
		s.data.Graduates = prev
		return nil, err
	}
	return created, nil
}

func (s *PortalStore) UpdateGraduate(id string, upd domain.GraduateStudent) (domain.GraduateStudent, error) {
	s.mu.Lock()
	defer s.mu.Unlock()

	for i := range s.data.Graduates {
		if s.data.Graduates[i].ID != id {
			continue
		}
		prev := s.data.Graduates[i]
		upd.ID = prev.ID
		upd.CreatedAt = prev.CreatedAt
		upd.UpdatedAt = time.Now().UTC().Format(time.RFC3339Nano)
		s.data.Graduates[i] = upd
		if err := s.persistLocked(); err != nil {
			s.data.Graduates[i] = prev
			return domain.GraduateStudent{}, err
		}
		return upd, nil
	}
	return domain.GraduateStudent{}, ErrNotFound
}

// ---- Faculty Research Directions ----

func (s *PortalStore) CreateDirection(d domain.FacultyDirection) (domain.FacultyDirection, error) {
	s.mu.Lock()
	defer s.mu.Unlock()

	now := time.Now().UTC().Format(time.RFC3339Nano)
	d.ID = GenerateID("DIR")
	d.CreatedAt = now
	d.UpdatedAt = now
	s.data.Directions = append([]domain.FacultyDirection{d}, s.data.Directions...)
	if err := s.persistLocked(); err != nil {
		s.data.Directions = s.data.Directions[1:]
		return domain.FacultyDirection{}, err
	}
	return d, nil
}

func (s *PortalStore) UpdateDirection(id string, upd domain.FacultyDirection) (domain.FacultyDirection, error) {
	s.mu.Lock()
	defer s.mu.Unlock()

	for i := range s.data.Directions {
		if s.data.Directions[i].ID != id {
			continue
		}
		prev := s.data.Directions[i]
		upd.ID = prev.ID
		upd.CreatedAt = prev.CreatedAt
		upd.UpdatedAt = time.Now().UTC().Format(time.RFC3339Nano)
		s.data.Directions[i] = upd
		if err := s.persistLocked(); err != nil {
			s.data.Directions[i] = prev
			return domain.FacultyDirection{}, err
		}
		return upd, nil
	}
	return domain.FacultyDirection{}, ErrNotFound
}

// ---- Faculty Tasks (auto-appear in student "Делать") ----

func (s *PortalStore) CreateTask(t domain.StudentTask) (domain.StudentTask, error) {
	s.mu.Lock()
	defer s.mu.Unlock()

	now := time.Now().UTC().Format(time.RFC3339Nano)
	t.ID = GenerateID("TSK")
	t.Source = "faculty"
	if t.Status != "taken" {
		t.Status = "free"
	}
	t.TakenAt = ""
	t.ClaimedBy = nil
	t.CreatedAt = now
	t.UpdatedAt = now
	s.data.Tasks = append([]domain.StudentTask{t}, s.data.Tasks...)
	if err := s.persistLocked(); err != nil {
		s.data.Tasks = s.data.Tasks[1:]
		return domain.StudentTask{}, err
	}
	return t, nil
}

func (s *PortalStore) UpdateTask(id string, upd domain.StudentTask) (domain.StudentTask, error) {
	s.mu.Lock()
	defer s.mu.Unlock()

	for i := range s.data.Tasks {
		if s.data.Tasks[i].ID != id {
			continue
		}
		prev := s.data.Tasks[i]
		upd.ID = prev.ID
		upd.ExternalID = prev.ExternalID
		upd.Source = prev.Source
		upd.Status = prev.Status
		upd.TakenAt = prev.TakenAt
		upd.ClaimedBy = prev.ClaimedBy
		upd.CreatedAt = prev.CreatedAt
		upd.UpdatedAt = time.Now().UTC().Format(time.RFC3339Nano)
		s.data.Tasks[i] = upd
		if err := s.persistLocked(); err != nil {
			s.data.Tasks[i] = prev
			return domain.StudentTask{}, err
		}
		upd.ClaimedBy = cloneClaim(upd.ClaimedBy)
		return upd, nil
	}
	return domain.StudentTask{}, ErrNotFound
}

func (s *PortalStore) DeleteTask(id string) error {
	s.mu.Lock()
	defer s.mu.Unlock()

	for i := range s.data.Tasks {
		if s.data.Tasks[i].ID != id {
			continue
		}
		prev := append([]domain.StudentTask(nil), s.data.Tasks...)
		s.data.Tasks = append(s.data.Tasks[:i], s.data.Tasks[i+1:]...)
		if err := s.persistLocked(); err != nil {
			s.data.Tasks = prev
			return err
		}
		return nil
	}
	return ErrNotFound
}

func seedPortalSnapshot() portalSnapshot {
	ts := "2026-12-01T10:00:00.000Z"
	return portalSnapshot{
		Papers: []domain.PlannedPaper{
			{
				ID:                 "PAP-2026-001",
				SubmissionStatus:   "drafting",
				SubmissionDate:     "2027-02-15",
				PublicationDate:    "2027-07",
				Authors:            "А. Смирнов, Е. Морозова",
				Title:              "Педагогическая оценка устных ответов студентов с помощью локальных LLM",
				Journal:            "AIED 2027",
				AuthorTelegram:     "@a_smirnov_iu",
				SupervisorName:     "Алексей Смирнов",
				SupervisorTelegram: "@a_smirnov_iu",
				PaymentRequired:    false,
				Notes:              "Ожидается завершение серии экспериментов на курсе Философия II.",
				CreatedAt:          ts,
				UpdatedAt:          ts,
			},
		},
		Graduates: []domain.GraduateStudent{
			{
				ID:                "GRD-2026-001",
				FullName:          "Иван Петров",
				DegreeLevel:       "master",
				ThesisTopic:       "Автоматическая генерация диагностических заданий по карте компетенций курса",
				SupervisorName:    "Алексей Смирнов",
				ResearchDirection: "ИИ в образовании",
				SpecialtyCode:     "2.3.5",
				ExpectedDefense:   "Июнь 2027",
				Contact:           "@i_petrov_iu",
				CreatedAt:         ts,
				UpdatedAt:         ts,
			},
		},
		Directions: []domain.FacultyDirection{
			{
				ID:              "DIR-2026-001",
				FacultyName:     "Алексей Смирнов",
				FacultyRole:     "Руководитель исследовательской группы",
				DirectionName:   "ИИ в образовании и адаптивное тестирование",
				Keywords:        "LLM, RAG, Knowledge Tracing, устный экзамен",
				Description:     "Исследование и разработка мультиагентных систем для устной диагностики, генерации заданий и персонализированного обучения.",
				RelatedProjects: "MVP-01, MVP-02, MVP-04",
				Contact:         "a.smirnov@innopolis.university",
				CreatedAt:       ts,
				UpdatedAt:       ts,
			},
		},
		// Initial tasks seeded from the laboratory backlog spreadsheet (1eTFe53NC-STgInqcwla7KP_yRLW5aRmY0efvXzHilyM)
		Tasks: []domain.StudentTask{
			{
				ID:              "TSK-BL-MVP01",
				ExternalID:      "MVP-01",
				Source:          "backlog",
				Title:           "Тренажёр устных экзаменов",
				Description:     "Репетиция устного ответа: вопросы, диагностика пробелов, обратная связь по рубрике — до настоящего экзамена.",
				ExpectedResult:  "Рабочий модуль устного тренажёра с диагностикой пробелов и рубричной обратной связью.",
				AdditionalInfo:  "Переиспользование: нет · Этапы: разработка (декабрь 2026), эксперимент (январь), масштабирование (апрель-июнь).",
				Contour:         "Обучение",
				TargetAudience:  "студенты",
				PortfolioStatus: "Обсуждение со Сбером",
				Complexity:      "3",
				Timeline:        "декабрь 2026 — июнь 2027",
				Status:          "free",
				CreatedAt:       ts,
				UpdatedAt:       ts,
			},
			{
				ID:              "TSK-BL-A01",
				ExternalID:      "A-01 / MVP",
				Source:          "backlog",
				Title:           "Ментор / преподаватель",
				Description:     "Объясняет материал, диагностирует пробелы и сопровождает практику студента.",
				ExpectedResult:  "Переиспользуемый ИИ-агент ментора с интеграцией в образовательный контур.",
				AdditionalInfo:  "Переиспользование: да · Этапы: разработка (декабрь 2026), масштабирование (апрель-июнь).",
				Contour:         "Обучение",
				TargetAudience:  "студенты",
				PortfolioStatus: "Обсуждение со Сбером",
				Complexity:      "2",
				Timeline:        "декабрь 2026 — июнь 2027",
				Status:          "free",
				CreatedAt:       ts,
				UpdatedAt:       ts,
			},
			{
				ID:              "TSK-BL-A02",
				ExternalID:      "A-02 / MVP",
				Source:          "backlog",
				Title:           "Разработчик контента / персонализированного контента",
				Description:     "Создаёт образовательный и персонализированный контент по целям и материалам курса.",
				ExpectedResult:  "Пайплайн генерации учебных материалов с опорой на карту компетенций и источники курса.",
				AdditionalInfo:  "Переиспользование: да · Контур: Обучение / Методическая работа.",
				Contour:         "Обучение",
				TargetAudience:  "студенты",
				PortfolioStatus: "Обсуждение со Сбером",
				Complexity:      "2",
				Timeline:        "декабрь 2026 — июнь 2027",
				Status:          "free",
				CreatedAt:       ts,
				UpdatedAt:       ts,
			},
			{
				ID:              "TSK-BL-A03",
				ExternalID:      "A-03 / MVP",
				Source:          "backlog",
				Title:           "Разработчик заданий",
				Description:     "Разрабатывает учебные задания и критерии их оценивания.",
				ExpectedResult:  "Модуль генерации и формальной валидации заданий с рубриками оценивания.",
				AdditionalInfo:  "Переиспользование: да · Контур: Методическая работа.",
				Contour:         "Методическая работа",
				TargetAudience:  "РОП, преподаватели",
				PortfolioStatus: "Обсуждение со Сбером",
				Complexity:      "3",
				Timeline:        "декабрь 2026 — июнь 2027",
				Status:          "free",
				CreatedAt:       ts,
				UpdatedAt:       ts,
			},
			{
				ID:              "TSK-BL-MVP02",
				ExternalID:      "MVP-02",
				Source:          "backlog",
				Title:           "Тренажёр защит ВКР",
				Description:     "Репетиция устного ответа и защиты выпускной квалификационной работы: вопросы, диагностика пробелов, обратная связь по рубрике.",
				ExpectedResult:  "Прототип симулятора защиты ВКР с генерацией вопросов комиссии и оценкой аргументации.",
				AdditionalInfo:  "Связанные агенты: A-09, A-15, A-16 · Разработка: апрель, эксперимент: июнь.",
				Contour:         "Обучение",
				TargetAudience:  "студенты",
				PortfolioStatus: "Обсуждение со Сбером",
				Complexity:      "3",
				Timeline:        "апрель — декабрь 2027",
				Status:          "free",
				CreatedAt:       ts,
				UpdatedAt:       ts,
			},
			{
				ID:              "TSK-BL-A09",
				ExternalID:      "A-09 / MVP",
				Source:          "backlog",
				Title:           "Помощник в проведении исследований ВКР",
				Description:     "Помогает сформулировать тему, исследовательские вопросы и дизайн исследования.",
				ExpectedResult:  "Интерактивный агент-помощник для постановки цели, гипотез и методологии ВКР.",
				AdditionalInfo:  "Разработка: апрель, эксперимент: июнь, масштабирование: декабрь.",
				Contour:         "Обучение",
				TargetAudience:  "студенты",
				PortfolioStatus: "В бэклоге",
				Complexity:      "2",
				Timeline:        "апрель — декабрь 2027",
				Status:          "free",
				CreatedAt:       ts,
				UpdatedAt:       ts,
			},
			{
				ID:              "TSK-BL-MVP03",
				ExternalID:      "MVP-03",
				Source:          "backlog",
				Title:           "ИИ-навигатор абитуриента",
				Description:     "Консультирует абитуриентов по образовательным программам, требованиям и траекториям поступления.",
				ExpectedResult:  "Сервис навигации абитуриентов с RAG по актуальным правилам приёма и программам.",
				AdditionalInfo:  "Контур: Приём / Администрация · Сложность: 3.",
				Contour:         "Приём",
				TargetAudience:  "абитуриенты, администрация",
				PortfolioStatus: "Обсуждение со Сбером",
				Complexity:      "3",
				Timeline:        "январь — июнь 2027",
				Status:          "free",
				CreatedAt:       ts,
				UpdatedAt:       ts,
			},
			{
				ID:              "TSK-BL-A11",
				ExternalID:      "A-11",
				Source:          "backlog",
				Title:           "Конструктор карты компетенций",
				Description:     "Автоматизированное построение и проверка карты компетенций образовательной программы.",
				ExpectedResult:  "Веб-инструмент и агент для проектирования и валидации карты компетенций.",
				AdditionalInfo:  "Входит в MVP-05 (Разработчик ОП v1).",
				Contour:         "Методическая работа",
				TargetAudience:  "РОП, методисты",
				PortfolioStatus: "В бэклоге",
				Complexity:      "3",
				Timeline:        "2027",
				Status:          "free",
				CreatedAt:       ts,
				UpdatedAt:       ts,
			},
			{
				ID:              "TSK-BL-MVP07",
				ExternalID:      "MVP-07",
				Source:          "backlog",
				Title:           "AI-radar",
				Description:     "Мониторинг новых ИИ-инструментов, публикаций и практик применения ИИ в образовании.",
				ExpectedResult:  "Автоматизированный дайджест и база отслеживания трендов AI in Education.",
				AdditionalInfo:  "Контур: Обучение.",
				Contour:         "Обучение",
				TargetAudience:  "преподаватели, исследователи",
				PortfolioStatus: "В бэклоге",
				Complexity:      "2",
				Timeline:        "2027",
				Status:          "free",
				CreatedAt:       ts,
				UpdatedAt:       ts,
			},
			{
				ID:              "TSK-BL-MVP08",
				ExternalID:      "MVP-08",
				Source:          "backlog",
				Title:           "Адвокат дьявола (Агент критического оппонента)",
				Description:     "Критически проверяет аргументацию студента, находит слабые места и задаёт контрвопросы.",
				ExpectedResult:  "Диалоговый агент критического оппонента (A-13) для дебатов и подготовки к защитам.",
				AdditionalInfo:  "Связанный агент: A-13 · Контур: Обучение.",
				Contour:         "Обучение",
				TargetAudience:  "студенты",
				PortfolioStatus: "В бэклоге",
				Complexity:      "2",
				Timeline:        "2027",
				Status:          "free",
				CreatedAt:       ts,
				UpdatedAt:       ts,
			},
			{
				ID:              "TSK-BL-MVP09",
				ExternalID:      "MVP-09",
				Source:          "backlog",
				Title:           "Кейс-лаборатория (Конструктор кейсов и ролей)",
				Description:     "Генерация прикладных учебных кейсов (A-17) и ролевых сценариев (A-18) для практических занятий.",
				ExpectedResult:  "Прототип конструктора кейсов и ролей с экспортом в учебные курсы.",
				AdditionalInfo:  "Связанные агенты: A-17, A-18 · Контур: Обучение.",
				Contour:         "Обучение",
				TargetAudience:  "студенты, преподаватели",
				PortfolioStatus: "В бэклоге",
				Complexity:      "3",
				Timeline:        "2027",
				Status:          "free",
				CreatedAt:       ts,
				UpdatedAt:       ts,
			},
		},
		// Initial research topics seeded from the research backlog spreadsheet (1z99gQRmqWbrplrdJ-o7tymrwuLSFt25aDmLGDzwGZnA)
		Topics: []domain.StudentTopic{
			{
				ID:                   "TOP-BL-001",
				ExternalID:           "R-01",
				Title:                "Оценка надёжности и калибровки рубричного оценивания устных ответов локальными LLM",
				Direction:            "ML",
				PotentialSupervisors: "А. Смирнов, Е. Морозова",
				RelatedTasks:         "MVP-01, A-05 / MVP",
				SpecialtyCode:        "2.3.5",
				Description:          "Исследование согласованности оценок локальных языковых моделей с экспертами-преподавателями, методов калибровки уверенности и снижения галлюцинаций в фидбеке.",
				ExpectedResult:       "Научная статья (AIED / EDM) и воспроизводимый бенчмарк оценки устных экзаменов.",
				Status:               "free",
				CreatedAt:            ts,
				UpdatedAt:            ts,
			},
			{
				ID:                   "TOP-BL-002",
				ExternalID:           "R-02",
				Title:                "Устойчивость образовательных LLM-агентов к prompt-injection и манипуляции оценкой",
				Direction:            "Безопасность",
				PotentialSupervisors: "С. Кузнецов",
				RelatedTasks:         "MVP-01, MVP-02, A-03 / MVP",
				SpecialtyCode:        "2.3.6",
				Description:          "Анализ атак на диалоговых экзаменаторов и автоматических проверщиков работ, разработка методов защиты и детектирования попыток обхода рубрик.",
				ExpectedResult:       "Набор тестов безопасности, защитный слой для образовательных агентов и публикация.",
				Status:               "free",
				CreatedAt:            ts,
				UpdatedAt:            ts,
			},
			{
				ID:                   "TOP-BL-003",
				ExternalID:           "R-03",
				Title:                "Мультиагентная оркестрация и переиспользование общих агентов в университетской платформе",
				Direction:            "ИИ интеграция",
				PotentialSupervisors: "Д. Волков, А. Смирнов",
				RelatedTasks:         "С-1, A-01 / MVP, A-02 / MVP, A-03 / MVP",
				SpecialtyCode:        "2.3.5",
				Description:          "Проектирование единого контура данных, памяти и маршрутизации запросов между образовательными агентами с контролем задержек и качества.",
				ExpectedResult:       "Архитектурный прототип оркестратора, замеры производительности и научная публикация.",
				Status:               "free",
				CreatedAt:            ts,
				UpdatedAt:            ts,
			},
			{
				ID:                   "TOP-BL-004",
				ExternalID:           "R-04",
				Title:                "Построение графов знаний и связывание материалов курса с картой компетенций через RAG",
				Direction:            "ML",
				PotentialSupervisors: "Е. Морозова",
				RelatedTasks:         "A-11, MVP-05",
				SpecialtyCode:        "2.3.5",
				Description:          "Исследование методов гибридного поиска и reranking для точного сопоставления фрагментов лекций и лабораторных работ с образовательными результатами.",
				ExpectedResult:       "Улучшение метрик Recall@K / MRR на золотом датасете курсов и публикация.",
				Status:               "free",
				CreatedAt:            ts,
				UpdatedAt:            ts,
			},
		},
	}
}
