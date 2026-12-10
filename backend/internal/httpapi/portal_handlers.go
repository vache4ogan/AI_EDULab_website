package httpapi

import (
	"errors"
	"log"
	"net/http"
	"net/mail"
	"strings"
	"unicode/utf8"

	"github.com/vache4ogan/AI_EDULab_website/backend/internal/domain"
	"github.com/vache4ogan/AI_EDULab_website/backend/internal/storage"
)

var (
	allowedPaperStatuses = map[string]bool{
		"planned":      true,
		"drafting":     true,
		"submitted":    true,
		"under_review": true,
		"accepted":     true,
		"published":    true,
	}
	allowedGraduateDegrees = map[string]bool{
		"master": true,
		"phd":    true,
	}
)

func trimLenOk(s string, minLen, maxLen int) bool {
	n := utf8.RuneCountInString(s)
	return n >= minLen && n <= maxLen
}

// ---- Public Student Endpoints ("Делать" & "Исследовать") ----

func (s *Server) handleListStudentTasks(w http.ResponseWriter, r *http.Request) {
	var free, taken []domain.PublicStudentTask
	if s.sheets == nil {
		free, taken = s.portal.ListPublicTasks()
	} else {
		items, claims, err := s.sheets.StudentBacklog(r.Context(), "student_task")
		if err != nil {
			log.Printf("load student backlog: %v", err)
			writeJSON(w, http.StatusServiceUnavailable, map[string]string{"error": "Не удалось загрузить беклог."})
			return
		}
		free, taken = []domain.PublicStudentTask{}, []domain.PublicStudentTask{}
		for _, record := range items {
			item := storage.SheetsStudentTask(record, claims[record.ID]).ToPublic()
			if item.Status == "taken" {
				taken = append(taken, item)
			} else {
				free = append(free, item)
			}
		}
	}
	writeJSON(w, http.StatusOK, map[string]any{
		"free":  free,
		"taken": taken,
		"total": len(free) + len(taken),
	})
}

func (s *Server) handleListStudentTopics(w http.ResponseWriter, r *http.Request) {
	var free, taken []domain.PublicStudentTopic
	if s.sheets == nil {
		free, taken = s.portal.ListPublicTopics()
	} else {
		items, claims, err := s.sheets.StudentBacklog(r.Context(), "research")
		if err != nil {
			log.Printf("load student backlog: %v", err)
			writeJSON(w, http.StatusServiceUnavailable, map[string]string{"error": "Не удалось загрузить беклог."})
			return
		}
		free, taken = []domain.PublicStudentTopic{}, []domain.PublicStudentTopic{}
		for _, record := range items {
			item := storage.SheetsStudentTopic(record, claims[record.ID]).ToPublic()
			if item.Status == "taken" {
				taken = append(taken, item)
			} else {
				free = append(free, item)
			}
		}
	}
	writeJSON(w, http.StatusOK, map[string]any{
		"free":  free,
		"taken": taken,
		"total": len(free) + len(taken),
	})
}

func parseAndValidateClaim(r *http.Request) (domain.ClaimInput, string) {
	var in domain.ClaimInput
	if err := decodeJSON(r, &in); err != nil {
		return in, "Некорректный формат JSON в запросе."
	}
	in.StudentFullName = strings.TrimSpace(in.StudentFullName)
	in.StudentEmail = strings.TrimSpace(in.StudentEmail)
	in.StudentTelegram = strings.TrimSpace(in.StudentTelegram)
	in.University = strings.TrimSpace(in.University)
	in.EducationLevel = strings.TrimSpace(in.EducationLevel)
	in.ProgramType = strings.TrimSpace(in.ProgramType)
	in.StudyProgram = strings.TrimSpace(in.StudyProgram)
	in.StudyYear = strings.TrimSpace(in.StudyYear)
	in.Comment = strings.TrimSpace(in.Comment)

	if !trimLenOk(in.StudentFullName, 2, 120) {
		return in, "Укажите ваши ФИО (от 2 до 120 символов)."
	}
	if in.StudentTelegram == "" && in.StudentEmail == "" {
		return in, "Укажите контакт в Telegram (например, @username) или email."
	}
	if in.StudentEmail != "" {
		if addr, err := mail.ParseAddress(in.StudentEmail); err != nil || addr.Address != in.StudentEmail || utf8.RuneCountInString(in.StudentEmail) > 160 {
			return in, "Введите корректный адрес электронной почты."
		}
	}
	if utf8.RuneCountInString(in.StudentTelegram) > 100 {
		return in, "Слишком длинный контакт Telegram."
	}
	if in.University == "" {
		in.University = "Университет Иннополис"
	}
	if utf8.RuneCountInString(in.University) > 160 {
		return in, "Слишком длинное название вуза или группы."
	}
	if in.ProgramType == "" {
		in.ProgramType = in.EducationLevel
	}
	if in.ProgramType == "" {
		in.ProgramType = "bachelor"
	}
	if !allowedEduLevels[in.ProgramType] {
		return in, "Некорректный тип программы."
	}
	in.EducationLevel = in.ProgramType
	if utf8.RuneCountInString(in.StudyProgram) > 200 {
		return in, "Слишком длинное название программы обучения."
	}
	if in.StudyYear != "" {
		validYears := map[string]map[string]bool{
			"bachelor": {"1": true, "2": true, "3": true, "4": true},
			"master":   {"1": true, "2": true},
			"phd":      {"1": true, "2": true, "3": true},
		}
		if years, ok := validYears[in.ProgramType]; ok && !years[in.StudyYear] {
			return in, "Выбранный курс не соответствует типу программы."
		}
	}
	if utf8.RuneCountInString(in.Comment) > 1500 {
		return in, "Комментарий не должен превышать 1500 символов."
	}
	return in, ""
}

func (s *Server) handleClaimStudentTask(w http.ResponseWriter, r *http.Request) {
	id := strings.TrimSpace(r.PathValue("id"))
	if id == "" {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "Не указан идентификатор задачи."})
		return
	}
	claim, validationErr := parseAndValidateClaim(r)
	if validationErr != "" {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": validationErr})
		return
	}

	var updated domain.PublicStudentTask
	var err error
	if s.sheets == nil {
		updated, err = s.portal.ClaimTask(id, claim)
	} else {
		if !s.sheets.StorageStatus().WriteEnabled {
			writeJSON(w, http.StatusServiceUnavailable, map[string]string{"error": "Приём заявок сейчас отключён."})
			return
		}
		item, application, claimErr := s.sheets.ClaimBacklogItem(r.Context(), "student_task", id, claim)
		err = claimErr
		updated = storage.SheetsStudentTask(item, application).ToPublic()
	}
	if err != nil {
		switch {
		case errors.Is(err, storage.ErrNotFound):
			writeJSON(w, http.StatusNotFound, map[string]string{"error": "Задача не найдена."})
		case errors.Is(err, storage.ErrAlreadyTaken):
			writeJSON(w, http.StatusConflict, map[string]string{"error": "Эта задача уже занята другим студентом."})
		default:
			writeJSON(w, http.StatusInternalServerError, map[string]string{"error": "Не удалось сохранить выбор задачи."})
		}
		return
	}

	writeJSON(w, http.StatusCreated, map[string]any{
		"ok":   true,
		"task": updated,
	})
}

func (s *Server) handleClaimStudentTopic(w http.ResponseWriter, r *http.Request) {
	id := strings.TrimSpace(r.PathValue("id"))
	if id == "" {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "Не указан идентификатор темы."})
		return
	}
	claim, validationErr := parseAndValidateClaim(r)
	if validationErr != "" {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": validationErr})
		return
	}

	var updated domain.PublicStudentTopic
	var err error
	if s.sheets == nil {
		updated, err = s.portal.ClaimTopic(id, claim)
	} else {
		if !s.sheets.StorageStatus().WriteEnabled {
			writeJSON(w, http.StatusServiceUnavailable, map[string]string{"error": "Приём заявок сейчас отключён."})
			return
		}
		item, application, claimErr := s.sheets.ClaimBacklogItem(r.Context(), "research", id, claim)
		err = claimErr
		updated = storage.SheetsStudentTopic(item, application).ToPublic()
	}
	if err != nil {
		switch {
		case errors.Is(err, storage.ErrNotFound):
			writeJSON(w, http.StatusNotFound, map[string]string{"error": "Исследовательская тема не найдена."})
		case errors.Is(err, storage.ErrAlreadyTaken):
			writeJSON(w, http.StatusConflict, map[string]string{"error": "Эта тема уже занята другим студентом."})
		default:
			writeJSON(w, http.StatusInternalServerError, map[string]string{"error": "Не удалось сохранить выбор темы."})
		}
		return
	}

	writeJSON(w, http.StatusCreated, map[string]any{
		"ok":    true,
		"topic": updated,
	})
}

// ---- Authenticated Faculty Workspace Endpoints ----

func (s *Server) requireFacultyAuth(w http.ResponseWriter, r *http.Request) bool {
	setNoStore(w)
	if s.sheets != nil && r.Method != http.MethodPost && !s.auth.IsAuthenticated(r) {
		writeJSON(w, http.StatusUnauthorized, map[string]string{"error": "Требуется авторизация преподавателя."})
		return false
	}
	return true
}

func (s *Server) handleGetFacultyWorkspace(w http.ResponseWriter, r *http.Request) {
	if !s.requireFacultyAuth(w, r) {
		return
	}
	workspace := s.portal.GetFacultyWorkspace()
	if s.sheets != nil {
		var err error
		workspace, err = s.sheets.FacultyWorkspace(r.Context(), workspace.Directions)
		if err != nil {
			log.Printf("load faculty workspace: %v", err)
			writeJSON(w, http.StatusServiceUnavailable, map[string]string{"error": "Не удалось загрузить данные преподавателей."})
			return
		}
	}
	writeJSON(w, http.StatusOK, workspace)
}

// ---- Planned Papers ----

func parseAndValidatePaper(r *http.Request) (domain.PlannedPaper, string) {
	var in domain.PlannedPaper
	if err := decodeJSON(r, &in); err != nil {
		return in, "Некорректный формат JSON."
	}
	in.SubmissionStatus = strings.TrimSpace(in.SubmissionStatus)
	if in.SubmissionStatus == "" {
		in.SubmissionStatus = "planned"
	}
	if !allowedPaperStatuses[in.SubmissionStatus] {
		return in, "Некорректный статус подачи статьи."
	}
	in.SubmissionDate = strings.TrimSpace(in.SubmissionDate)
	in.PublicationDate = strings.TrimSpace(in.PublicationDate)
	in.Authors = strings.TrimSpace(in.Authors)
	in.Title = strings.TrimSpace(in.Title)
	in.Journal = strings.TrimSpace(in.Journal)
	in.AuthorTelegram = strings.TrimSpace(in.AuthorTelegram)
	in.SupervisorName = strings.TrimSpace(in.SupervisorName)
	in.SupervisorTelegram = strings.TrimSpace(in.SupervisorTelegram)
	in.PaymentAmount = strings.TrimSpace(in.PaymentAmount)
	in.Notes = strings.TrimSpace(in.Notes)

	if !trimLenOk(in.Title, 3, 240) {
		return in, "Укажите название статьи (от 3 до 240 символов)."
	}
	if !trimLenOk(in.Authors, 2, 240) {
		return in, "Укажите автора или авторов статьи (от 2 до 240 символов)."
	}
	if utf8.RuneCountInString(in.Journal) > 200 ||
		utf8.RuneCountInString(in.SubmissionDate) > 60 ||
		utf8.RuneCountInString(in.PublicationDate) > 60 ||
		utf8.RuneCountInString(in.AuthorTelegram) > 100 ||
		utf8.RuneCountInString(in.SupervisorName) > 160 ||
		utf8.RuneCountInString(in.SupervisorTelegram) > 100 ||
		utf8.RuneCountInString(in.PaymentAmount) > 100 ||
		utf8.RuneCountInString(in.Notes) > 2000 {
		return in, "Превышена допустимая длина одного из полей статьи."
	}
	if !in.PaymentRequired {
		in.PaymentAmount = ""
	}
	return in, ""
}

func (s *Server) handleCreatePaper(w http.ResponseWriter, r *http.Request) {
	if !s.requireFacultyAuth(w, r) {
		return
	}
	in, errMsg := parseAndValidatePaper(r)
	if errMsg != "" {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": errMsg})
		return
	}
	var created domain.PlannedPaper
	var err error
	if s.sheets != nil {
		created, err = s.sheets.SavePaper(r.Context(), "", in)
	} else {
		created, err = s.portal.CreatePaper(in)
	}
	if err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": "Не удалось сохранить статью."})
		return
	}
	writeJSON(w, http.StatusCreated, map[string]any{"ok": true, "item": created})
}

func (s *Server) handleUpdatePaper(w http.ResponseWriter, r *http.Request) {
	if !s.requireFacultyAuth(w, r) {
		return
	}
	id := strings.TrimSpace(r.PathValue("id"))
	if id == "" {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "Не указан идентификатор записи."})
		return
	}
	in, errMsg := parseAndValidatePaper(r)
	if errMsg != "" {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": errMsg})
		return
	}
	var updated domain.PlannedPaper
	var err error
	if s.sheets != nil {
		updated, err = s.sheets.SavePaper(r.Context(), id, in)
	} else {
		updated, err = s.portal.UpdatePaper(id, in)
	}
	if err != nil {
		if errors.Is(err, storage.ErrNotFound) {
			writeJSON(w, http.StatusNotFound, map[string]string{"error": "Статья не найдена."})
			return
		}
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": "Не удалось обновить статью."})
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"ok": true, "item": updated})
}

// ---- Graduate Students (MSc / PhD) ----

func normalizeAndValidateGraduate(in domain.GraduateStudent) (domain.GraduateStudent, string) {
	in.FullName = strings.TrimSpace(in.FullName)
	in.DegreeLevel = strings.TrimSpace(in.DegreeLevel)
	if in.DegreeLevel == "" {
		in.DegreeLevel = "master"
	}
	if !allowedGraduateDegrees[in.DegreeLevel] {
		return in, "Уровень обучения должен быть «master» или «phd»."
	}
	in.StudyProgram = strings.TrimSpace(in.StudyProgram)
	in.ThesisTopic = strings.TrimSpace(in.ThesisTopic)
	in.SupervisorName = strings.TrimSpace(in.SupervisorName)
	in.ResearchDirection = strings.TrimSpace(in.ResearchDirection)
	in.SpecialtyCode = strings.TrimSpace(in.SpecialtyCode)
	in.ExpectedDefense = strings.TrimSpace(in.ExpectedDefense)
	in.Contact = strings.TrimSpace(in.Contact)
	in.Notes = strings.TrimSpace(in.Notes)

	// Allow partial records: at least fullName OR thesisTopic must be provided.
	if in.FullName == "" && in.ThesisTopic == "" {
		return in, "Укажите хотя бы ФИО обучающегося или тему ВКР/диссертации."
	}
	if utf8.RuneCountInString(in.FullName) > 160 ||
		utf8.RuneCountInString(in.StudyProgram) > 200 ||
		utf8.RuneCountInString(in.ThesisTopic) > 300 ||
		utf8.RuneCountInString(in.SupervisorName) > 160 ||
		utf8.RuneCountInString(in.ResearchDirection) > 160 ||
		utf8.RuneCountInString(in.SpecialtyCode) > 60 ||
		utf8.RuneCountInString(in.ExpectedDefense) > 80 ||
		utf8.RuneCountInString(in.Contact) > 160 ||
		utf8.RuneCountInString(in.Notes) > 2000 {
		return in, "Превышена допустимая длина одного из полей обучающегося."
	}
	return in, ""
}

func (s *Server) handleCreateGraduates(w http.ResponseWriter, r *http.Request) {
	if !s.requireFacultyAuth(w, r) {
		return
	}
	var payload struct {
		Items []domain.GraduateStudent `json:"items"`
		domain.GraduateStudent
	}
	if err := decodeJSON(r, &payload); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "Некорректный формат JSON."})
		return
	}

	rawItems := payload.Items
	if len(rawItems) == 0 {
		rawItems = []domain.GraduateStudent{payload.GraduateStudent}
	}
	if len(rawItems) > 50 {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "За один запрос можно добавить не более 50 записей."})
		return
	}

	valid := make([]domain.GraduateStudent, 0, len(rawItems))
	for _, raw := range rawItems {
		norm, errMsg := normalizeAndValidateGraduate(raw)
		if errMsg != "" {
			writeJSON(w, http.StatusBadRequest, map[string]string{"error": errMsg})
			return
		}
		valid = append(valid, norm)
	}

	var created []domain.GraduateStudent
	var err error
	if s.sheets != nil {
		created, err = s.sheets.SaveGraduates(r.Context(), "", valid)
	} else {
		created, err = s.portal.CreateGraduates(valid)
	}
	if err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": "Не удалось сохранить обучающихся."})
		return
	}
	writeJSON(w, http.StatusCreated, map[string]any{"ok": true, "items": created})
}

func (s *Server) handleUpdateGraduate(w http.ResponseWriter, r *http.Request) {
	if !s.requireFacultyAuth(w, r) {
		return
	}
	id := strings.TrimSpace(r.PathValue("id"))
	if id == "" {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "Не указан идентификатор записи."})
		return
	}
	var raw domain.GraduateStudent
	if err := decodeJSON(r, &raw); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "Некорректный формат JSON."})
		return
	}
	norm, errMsg := normalizeAndValidateGraduate(raw)
	if errMsg != "" {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": errMsg})
		return
	}
	var updated domain.GraduateStudent
	var err error
	if s.sheets != nil {
		var items []domain.GraduateStudent
		items, err = s.sheets.SaveGraduates(r.Context(), id, []domain.GraduateStudent{norm})
		if err == nil {
			updated = items[0]
		}
	} else {
		updated, err = s.portal.UpdateGraduate(id, norm)
	}
	if err != nil {
		if errors.Is(err, storage.ErrNotFound) {
			writeJSON(w, http.StatusNotFound, map[string]string{"error": "Запись обучающегося не найдена."})
			return
		}
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": "Не удалось обновить запись."})
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"ok": true, "item": updated})
}

// ---- Faculty Research Directions ----

func parseAndValidateDirection(r *http.Request) (domain.FacultyDirection, string) {
	var in domain.FacultyDirection
	if err := decodeJSON(r, &in); err != nil {
		return in, "Некорректный формат JSON."
	}
	in.FacultyName = strings.TrimSpace(in.FacultyName)
	in.FacultyRole = strings.TrimSpace(in.FacultyRole)
	in.DirectionName = strings.TrimSpace(in.DirectionName)
	in.Keywords = strings.TrimSpace(in.Keywords)
	in.Description = strings.TrimSpace(in.Description)
	in.RelatedProjects = strings.TrimSpace(in.RelatedProjects)
	in.Contact = strings.TrimSpace(in.Contact)

	if !trimLenOk(in.FacultyName, 2, 160) {
		return in, "Укажите ФИО преподавателя (от 2 до 160 символов)."
	}
	if !trimLenOk(in.DirectionName, 2, 200) {
		return in, "Укажите название научного направления (от 2 до 200 символов)."
	}
	if utf8.RuneCountInString(in.FacultyRole) > 160 ||
		utf8.RuneCountInString(in.Keywords) > 300 ||
		utf8.RuneCountInString(in.Description) > 2500 ||
		utf8.RuneCountInString(in.RelatedProjects) > 300 ||
		utf8.RuneCountInString(in.Contact) > 160 {
		return in, "Превышена допустимая длина одного из полей направления."
	}
	return in, ""
}

func (s *Server) handleCreateDirection(w http.ResponseWriter, r *http.Request) {
	if !s.requireFacultyAuth(w, r) {
		return
	}
	in, errMsg := parseAndValidateDirection(r)
	if errMsg != "" {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": errMsg})
		return
	}
	created, err := s.portal.CreateDirection(in)
	if err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": "Не удалось сохранить направление."})
		return
	}
	writeJSON(w, http.StatusCreated, map[string]any{"ok": true, "item": created})
}

func (s *Server) handleUpdateDirection(w http.ResponseWriter, r *http.Request) {
	if !s.requireFacultyAuth(w, r) {
		return
	}
	id := strings.TrimSpace(r.PathValue("id"))
	in, errMsg := parseAndValidateDirection(r)
	if errMsg != "" {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": errMsg})
		return
	}
	updated, err := s.portal.UpdateDirection(id, in)
	if err != nil {
		if errors.Is(err, storage.ErrNotFound) {
			writeJSON(w, http.StatusNotFound, map[string]string{"error": "Направление не найдено."})
			return
		}
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": "Не удалось обновить направление."})
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"ok": true, "item": updated})
}

// ---- Faculty Tasks (auto-appear in student "Делать") ----

func parseAndValidateTask(r *http.Request) (domain.StudentTask, string) {
	var in domain.StudentTask
	if err := decodeJSON(r, &in); err != nil {
		return in, "Некорректный формат JSON."
	}
	in.Title = strings.TrimSpace(in.Title)
	in.Description = strings.TrimSpace(in.Description)
	in.ExpectedResult = strings.TrimSpace(in.ExpectedResult)
	in.AdditionalInfo = strings.TrimSpace(in.AdditionalInfo)
	in.Contour = strings.TrimSpace(in.Contour)
	in.TargetAudience = strings.TrimSpace(in.TargetAudience)
	in.PortfolioStatus = strings.TrimSpace(in.PortfolioStatus)
	in.Complexity = strings.TrimSpace(in.Complexity)
	in.Timeline = strings.TrimSpace(in.Timeline)
	in.SupervisorName = strings.TrimSpace(in.SupervisorName)

	if !trimLenOk(in.Title, 3, 200) {
		return in, "Укажите название задачи (от 3 до 200 символов)."
	}
	if !trimLenOk(in.Description, 10, 3000) {
		return in, "Укажите описание задачи (от 10 до 3000 символов)."
	}
	if !trimLenOk(in.ExpectedResult, 5, 1500) {
		return in, "Укажите ожидаемый результат (от 5 до 1500 символов)."
	}
	if utf8.RuneCountInString(in.AdditionalInfo) > 2000 ||
		utf8.RuneCountInString(in.Contour) > 100 ||
		utf8.RuneCountInString(in.TargetAudience) > 160 ||
		utf8.RuneCountInString(in.PortfolioStatus) > 120 ||
		utf8.RuneCountInString(in.Complexity) > 40 ||
		utf8.RuneCountInString(in.Timeline) > 120 ||
		utf8.RuneCountInString(in.SupervisorName) > 160 {
		return in, "Превышена допустимая длина одного из полей задачи."
	}
	if in.Status != "taken" {
		in.Status = "free"
	}
	if in.Contour == "" {
		in.Contour = "Обучение"
	}
	return in, ""
}

func (s *Server) handleCreateTask(w http.ResponseWriter, r *http.Request) {
	if !s.requireFacultyAuth(w, r) {
		return
	}
	in, errMsg := parseAndValidateTask(r)
	if errMsg != "" {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": errMsg})
		return
	}
	var created domain.StudentTask
	var err error
	if s.sheets != nil {
		created, err = s.sheets.SaveBacklogTask(r.Context(), "", in)
	} else {
		created, err = s.portal.CreateTask(in)
	}
	if err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": "Не удалось сохранить задачу."})
		return
	}
	writeJSON(w, http.StatusCreated, map[string]any{"ok": true, "item": created})
}

func (s *Server) handleUpdateTask(w http.ResponseWriter, r *http.Request) {
	if !s.requireFacultyAuth(w, r) {
		return
	}
	id := strings.TrimSpace(r.PathValue("id"))
	if id == "" {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "Не указан идентификатор записи."})
		return
	}
	in, errMsg := parseAndValidateTask(r)
	if errMsg != "" {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": errMsg})
		return
	}
	var updated domain.StudentTask
	var err error
	if s.sheets != nil {
		updated, err = s.sheets.SaveBacklogTask(r.Context(), id, in)
	} else {
		updated, err = s.portal.UpdateTask(id, in)
	}
	if err != nil {
		if errors.Is(err, storage.ErrNotFound) {
			writeJSON(w, http.StatusNotFound, map[string]string{"error": "Задача не найдена."})
			return
		}
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": "Не удалось обновить задачу."})
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"ok": true, "item": updated})
}

func (s *Server) handleDeletePaper(w http.ResponseWriter, r *http.Request) {
	if !s.requireFacultyAuth(w, r) {
		return
	}
	id := strings.TrimSpace(r.PathValue("id"))
	if id == "" {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "Не указан идентификатор статьи."})
		return
	}
	var err error
	if s.sheets != nil {
		err = s.sheets.DeleteFacultyRecord(r.Context(), "paper", id)
	} else {
		err = s.portal.DeletePaper(id)
	}
	if err != nil {
		if errors.Is(err, storage.ErrNotFound) {
			writeJSON(w, http.StatusNotFound, map[string]string{"error": "Статья не найдена."})
			return
		}
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": "Не удалось удалить статью."})
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"ok": true, "id": id})
}

func (s *Server) handleDeleteTask(w http.ResponseWriter, r *http.Request) {
	if !s.requireFacultyAuth(w, r) {
		return
	}
	id := strings.TrimSpace(r.PathValue("id"))
	if id == "" {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "Не указан идентификатор задачи."})
		return
	}
	var err error
	if s.sheets != nil {
		err = s.sheets.DeleteFacultyRecord(r.Context(), "student_task", id)
	} else {
		err = s.portal.DeleteTask(id)
	}
	if err != nil {
		if errors.Is(err, storage.ErrNotFound) {
			writeJSON(w, http.StatusNotFound, map[string]string{"error": "Задача не найдена."})
			return
		}
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": "Не удалось удалить задачу."})
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"ok": true, "id": id})
}
