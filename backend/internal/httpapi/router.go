package httpapi

import (
	"encoding/json"
	"errors"
	"fmt"
	"log"
	"net/http"
	"net/mail"
	"net/url"
	"strings"
	"time"
	"unicode/utf8"

	"github.com/vache4ogan/AI_EDULab_website/backend/internal/auth"
	"github.com/vache4ogan/AI_EDULab_website/backend/internal/domain"
	"github.com/vache4ogan/AI_EDULab_website/backend/internal/notify"
	"github.com/vache4ogan/AI_EDULab_website/backend/internal/security"
	"github.com/vache4ogan/AI_EDULab_website/backend/internal/storage"
)

var (
	allowedCategories = map[string]bool{"research": true, "paper": true, "thesis": true, "conference": true, "student_task": true}
	allowedStatuses   = map[string]bool{"active": true, "planned": true, "recruiting": true, "completed": true}
	allowedAudiences  = map[string]bool{"innopolis": true, "external": true, "both": true}
	allowedAppTypes   = map[string]bool{"project": true, "general": true, "ongoing_research": true}
	allowedUniTypes   = map[string]bool{"innopolis": true, "external": true}
	allowedEduLevels  = map[string]bool{"bachelor": true, "master": true, "phd": true, "other": true}
	allowedTracks     = map[string]bool{"newcomer": true, "already_researching": true}
	allowedExtraKeys  = map[string]string{
		"targetVenue":          "text",
		"degreeLevel":          "text",
		"fundingSource":        "text",
		"externalMaterialsUrl": "url",
		"taskComplexity":       "text",
		"taskReuse":            "text",
		"taskPortfolio":        "text",
		"taskScope":            "text",
		"paperStatus":          "text",
		"paperSubmitted":       "text",
		"paperPublication":     "text",
		"paperAuthors":         "text",
		"paperAuthorContact":   "text",
		"paperFee":             "text",
		"paperFeeAmount":       "text",
		"graduateName":         "text",
		"graduateTelegram":     "text",
		"relatedTasks":         "text",
		"specialtyCode":        "text",
	}
)

type Server struct {
	repo     storage.Repository
	auth     *auth.Service
	guard    *security.Guard
	notifier *notify.Notifier
}

func NewServer(repo storage.Repository, authSvc *auth.Service, guard *security.Guard, notifier *notify.Notifier) *Server {
	return &Server{
		repo:     repo,
		auth:     authSvc,
		guard:    guard,
		notifier: notifier,
	}
}

func (s *Server) Routes() http.Handler {
	mux := http.NewServeMux()
	mux.HandleFunc("GET /health", s.handleHealth)
	mux.HandleFunc("GET /api/research", s.handleListPublicResearch)
	mux.HandleFunc("POST /api/applications", s.handleCreateApplication)
	mux.HandleFunc("GET /api/faculty/auth", s.handleFacultyAuthStatus)
	mux.HandleFunc("POST /api/faculty/auth", s.handleFacultyLogin)
	mux.HandleFunc("DELETE /api/faculty/auth", s.handleFacultyLogout)
	mux.HandleFunc("GET /api/faculty/research", s.handleListFacultyData)
	mux.HandleFunc("POST /api/faculty/research", s.handleCreateResearch)
	return mux
}

func writeJSON(w http.ResponseWriter, status int, payload any) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(payload)
}

func setNoStore(w http.ResponseWriter) {
	w.Header().Set("Cache-Control", "no-store, private")
}

func decodeJSON(r *http.Request, dst any) error {
	dec := json.NewDecoder(http.MaxBytesReader(nil, r.Body, 1<<20))
	if err := dec.Decode(dst); err != nil {
		return errors.New("некорректный формат JSON")
	}
	return nil
}

func (s *Server) handleHealth(w http.ResponseWriter, _ *http.Request) {
	writeJSON(w, http.StatusOK, map[string]any{
		"status":  "ok",
		"storage": s.repo.StorageStatus().Mode,
	})
}

func (s *Server) handleListPublicResearch(w http.ResponseWriter, r *http.Request) {
	q := r.URL.Query()
	queryStr := strings.TrimSpace(q.Get("q"))
	if utf8.RuneCountInString(queryStr) > 200 {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "Слишком длинный поисковый запрос."})
		return
	}

	labID := strings.TrimSpace(q.Get("labId"))
	if labID != "" && labID != "all" {
		if _, ok := storage.FindLabByID(labID); !ok {
			writeJSON(w, http.StatusBadRequest, map[string]string{"error": "Неизвестная лаборатория."})
			return
		}
	}

	category := strings.TrimSpace(q.Get("category"))
	if category != "" && category != "all" && !allowedCategories[category] {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "Некорректный тип исследования."})
		return
	}

	audience := strings.TrimSpace(q.Get("audience"))
	if audience != "" && audience != "all" && !allowedAudiences[audience] {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "Некорректная аудитория."})
		return
	}

	items, err := s.repo.ListPublicResearch(r.Context(), domain.ResearchFilters{
		Query:     queryStr,
		LabID:     labID,
		Category:  category,
		Direction: strings.TrimSpace(q.Get("direction")),
		Audience:  audience,
		OnlyOpen:  q.Get("onlyOpen") == "true",
	})
	if err != nil {
		log.Printf("load catalog: %v", err)
		writeJSON(w, http.StatusInternalServerError, map[string]string{
			"error": "Не удалось загрузить каталог исследований. Попробуйте позже.",
		})
		return
	}

	writeJSON(w, http.StatusOK, map[string]any{
		"items": items,
		"total": len(items),
	})
}

type applicationRequest struct {
	ApplicationType     string  `json:"applicationType"`
	ResearchID          *string `json:"researchId"`
	PreferredLabID      *string `json:"preferredLabId"`
	StudentFullName     string  `json:"studentFullName"`
	StudentEmail        string  `json:"studentEmail"`
	StudentTelegram     string  `json:"studentTelegram"`
	EducationProgram    string  `json:"educationProgram"`
	Course              string  `json:"course"`
	UniversityType      string  `json:"universityType"`
	UniversityName      string  `json:"universityName"`
	EducationLevel      string  `json:"educationLevel"`
	StudentTrack        string  `json:"studentTrack"`
	CurrentResearchInfo string  `json:"currentResearchInfo"`
	Skills              string  `json:"skills"`
	Motivation          string  `json:"motivation"`
	Links               string  `json:"links"`
	Website             string  `json:"website"`
}

func (s *Server) handleCreateApplication(w http.ResponseWriter, r *http.Request) {
	var req applicationRequest
	if err := decodeJSON(r, &req); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "Некорректный формат JSON в запросе."})
		return
	}

	if security.CheckHoneypot(req.Website) {
		writeJSON(w, http.StatusCreated, map[string]any{
			"ok":          true,
			"application": map[string]string{"id": "APP-ACCEPTED", "status": "new"},
		})
		return
	}

	fp := s.guard.ClientFingerprint(r)
	if allowed, retry := s.guard.AllowRate("app:"+fp, security.DefaultMaxRequests, security.DefaultWindow); !allowed {
		writeJSON(w, http.StatusTooManyRequests, map[string]string{
			"error": fmt.Sprintf("Слишком много отправок. Пожалуйста, повторите попытку через %d сек.", retry),
		})
		return
	}

	req.StudentFullName = strings.TrimSpace(req.StudentFullName)
	req.StudentEmail = strings.TrimSpace(req.StudentEmail)
	req.StudentTelegram = strings.TrimSpace(req.StudentTelegram)
	req.EducationProgram = strings.TrimSpace(req.EducationProgram)
	req.Course = strings.TrimSpace(req.Course)
	if utf8.RuneCountInString(req.StudentTelegram) > 160 || utf8.RuneCountInString(req.EducationProgram) > 160 || utf8.RuneCountInString(req.Course) > 32 {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "Проверьте контакт в Telegram, программу и курс."})
		return
	}
	req.UniversityName = strings.TrimSpace(req.UniversityName)
	req.CurrentResearchInfo = strings.TrimSpace(req.CurrentResearchInfo)
	req.Skills = strings.TrimSpace(req.Skills)
	req.Motivation = strings.TrimSpace(req.Motivation)
	req.Links = strings.TrimSpace(req.Links)

	if !allowedAppTypes[req.ApplicationType] ||
		!allowedUniTypes[req.UniversityType] ||
		!allowedEduLevels[req.EducationLevel] ||
		!allowedTracks[req.StudentTrack] {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "Проверьте корректность заполнения полей формы."})
		return
	}

	if utf8.RuneCountInString(req.StudentFullName) < 3 || utf8.RuneCountInString(req.StudentFullName) > 120 {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "Укажите ваши ФИО (от 3 до 120 символов)."})
		return
	}
	if address, err := mail.ParseAddress(req.StudentEmail); err != nil || address.Address != req.StudentEmail || len(req.StudentEmail) > 160 {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "Введите корректный адрес электронной почты."})
		return
	}
	if req.UniversityType == "external" && utf8.RuneCountInString(req.UniversityName) < 2 {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "Укажите название вашего университета."})
		return
	}
	if utf8.RuneCountInString(req.Skills) < 4 || utf8.RuneCountInString(req.Skills) > 1000 {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "Укажите ваши ключевые навыки и стек."})
		return
	}
	if utf8.RuneCountInString(req.Motivation) < 15 || utf8.RuneCountInString(req.Motivation) > 2500 {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "Расскажите коротко о вашей мотивации (минимум 15 символов)."})
		return
	}
	if req.PreferredLabID != nil && strings.TrimSpace(*req.PreferredLabID) != "" {
		if _, ok := storage.FindLabByID(strings.TrimSpace(*req.PreferredLabID)); !ok {
			writeJSON(w, http.StatusBadRequest, map[string]string{"error": "Неизвестная лаборатория."})
			return
		}
	}

	var normalizedResearchID *string
	if req.ApplicationType == "project" {
		if req.ResearchID == nil || strings.TrimSpace(*req.ResearchID) == "" {
			writeJSON(w, http.StatusBadRequest, map[string]string{"error": "Не указан идентификатор исследования."})
			return
		}
		trimmed := strings.TrimSpace(*req.ResearchID)
		normalizedResearchID = &trimmed
	}

	resKey := "general"
	if normalizedResearchID != nil {
		resKey = *normalizedResearchID
	}
	motPrefix := req.Motivation
	if len(motPrefix) > 80 {
		motPrefix = motPrefix[:80]
	}
	dupKey := fmt.Sprintf("app:%s:%s:%s:%s", strings.ToLower(req.StudentEmail), req.ApplicationType, resKey, motPrefix)
	upsert := normalizedResearchID != nil && s.repo.StorageStatus().ServiceAccountConfigured
	if !upsert && s.guard.IsDuplicate(dupKey) {
		writeJSON(w, http.StatusConflict, map[string]string{
			"error": "Похожая заявка уже была отправлена менее минуты назад. Повторная отправка заблокирована.",
		})
		return
	}

	var supervisorContact string
	var selectedResearch *domain.ResearchItem
	if req.ApplicationType == "project" && normalizedResearchID != nil {
		research, err := s.repo.GetResearchByID(r.Context(), *normalizedResearchID)
		if err != nil {
			writeJSON(w, http.StatusInternalServerError, map[string]string{"error": "Не удалось проверить проект."})
			return
		}
		if research == nil || !research.IsPublic {
			writeJSON(w, http.StatusNotFound, map[string]string{"error": "Выбранное исследование недоступно для подачи заявки."})
			return
		}
		if !research.IsOpenForStudents {
			writeJSON(w, http.StatusConflict, map[string]string{"error": "Набор студентов на выбранное исследование сейчас закрыт."})
			return
		}
		if research.TargetAudience != "both" && research.TargetAudience != req.UniversityType {
			writeJSON(w, http.StatusForbidden, map[string]string{"error": "Это исследование доступно только для указанной в карточке аудитории вузов."})
			return
		}
		supervisorContact = research.SupervisorContact
		selectedResearch = research
	}

	uniName := req.UniversityName
	if req.UniversityType == "innopolis" {
		uniName = "Университет Иннополис"
	}

	app, err := s.repo.CreateApplication(r.Context(), domain.CreateApplicationInput{
		ApplicationType:     req.ApplicationType,
		SelectedResearch:    selectedResearch,
		StudentTelegram:     req.StudentTelegram,
		EducationProgram:    req.EducationProgram,
		Course:              req.Course,
		ResearchID:          normalizedResearchID,
		PreferredLabID:      req.PreferredLabID,
		StudentFullName:     req.StudentFullName,
		StudentEmail:        req.StudentEmail,
		UniversityType:      req.UniversityType,
		UniversityName:      uniName,
		EducationLevel:      req.EducationLevel,
		StudentTrack:        req.StudentTrack,
		CurrentResearchInfo: req.CurrentResearchInfo,
		Skills:              req.Skills,
		Motivation:          req.Motivation,
		Links:               req.Links,
	})
	if errors.Is(err, storage.ErrResearchUnavailable) {
		writeJSON(w, http.StatusConflict, map[string]string{"error": "Выбранная запись больше недоступна для отклика."})
		return
	}
	if err != nil {
		log.Printf("save application: %v", err)
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": "Не удалось сохранить заявку. Попробуйте снова позже."})
		return
	}

	if !upsert {
		s.guard.RecordSubmission(dupKey)
	}
	if !app.WasUpdated {
		s.notifier.NotifyApplicationAsync(app, supervisorContact)
	}

	writeJSON(w, http.StatusCreated, map[string]any{
		"ok":      true,
		"updated": app.WasUpdated,
		"application": map[string]any{
			"id":            app.ID,
			"status":        app.Status,
			"createdAt":     app.CreatedAt,
			"researchTitle": app.ResearchTitle,
			"labName":       app.LabName,
		},
	})
}

func (s *Server) handleFacultyAuthStatus(w http.ResponseWriter, r *http.Request) {
	setNoStore(w)
	writeJSON(w, http.StatusOK, map[string]any{
		"authenticated":    s.auth.IsAuthenticated(r),
		"demoPasswordMode": s.auth.IsDemoPasswordMode(),
	})
}

func (s *Server) handleFacultyLogin(w http.ResponseWriter, r *http.Request) {
	setNoStore(w)
	var body struct {
		Password string `json:"password"`
	}
	if err := decodeJSON(r, &body); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "Некорректный формат JSON."})
		return
	}

	if !s.auth.IsConfigured() {
		writeJSON(w, http.StatusServiceUnavailable, map[string]string{
			"error": "Серверная авторизация не настроена (проверьте переменные окружения).",
		})
		return
	}

	fp := s.guard.ClientFingerprint(r)
	if allowed, _ := s.guard.AllowRate("faculty-login:"+fp, 5, 15*time.Minute); !allowed {
		writeJSON(w, http.StatusTooManyRequests, map[string]string{
			"error": "Слишком много попыток входа. Попробуйте немного позже.",
		})
		return
	}

	if body.Password == "" {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "Введите пароль доступа."})
		return
	}

	if !s.auth.VerifyPassword(body.Password) {
		writeJSON(w, http.StatusUnauthorized, map[string]string{
			"error": "Неверный пароль. Проверьте данные доступа для преподавателей.",
		})
		return
	}

	token, err := s.auth.CreateSessionToken()
	if err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": "Ошибка авторизации."})
		return
	}

	s.auth.SetSessionCookie(w, token)
	writeJSON(w, http.StatusOK, map[string]bool{"ok": true})
}

func (s *Server) handleFacultyLogout(w http.ResponseWriter, _ *http.Request) {
	setNoStore(w)
	s.auth.ClearSessionCookie(w)
	writeJSON(w, http.StatusOK, map[string]bool{"ok": true})
}

func (s *Server) handleListFacultyData(w http.ResponseWriter, r *http.Request) {
	setNoStore(w)
	if !s.auth.IsAuthenticated(r) {
		writeJSON(w, http.StatusUnauthorized, map[string]string{"error": "Требуется авторизация преподавателя."})
		return
	}

	items, err := s.repo.ListAllResearch(r.Context())
	if err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": "Не удалось загрузить данные лабораторий."})
		return
	}
	apps, err := s.repo.ListApplications(r.Context())
	if err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": "Не удалось загрузить заявки студентов."})
		return
	}

	writeJSON(w, http.StatusOK, map[string]any{
		"researchItems": items,
		"applications":  apps,
		"storageStatus": s.repo.StorageStatus(),
	})
}

type createResearchRequest struct {
	TakenInDevelopment bool              `json:"takenInDevelopment"`
	LabID              string            `json:"labId"`
	Category           string            `json:"category"`
	Title              string            `json:"title"`
	ShortSummary       string            `json:"shortSummary"`
	Description        string            `json:"description"`
	ResearchDirection  string            `json:"researchDirection"`
	SupervisorName     string            `json:"supervisorName"`
	SupervisorRole     string            `json:"supervisorRole"`
	SupervisorContact  string            `json:"supervisorContact"`
	RequiredHelp       string            `json:"requiredHelp"`
	RequiredSkillsText string            `json:"requiredSkillsText"`
	ExpectedOutcomes   string            `json:"expectedOutcomes"`
	Timeline           string            `json:"timeline"`
	TargetAudience     string            `json:"targetAudience"`
	IsOpenForStudents  bool              `json:"isOpenForStudents"`
	IsPublic           bool              `json:"isPublic"`
	Status             string            `json:"status"`
	CustomFields       map[string]string `json:"customFields"`
	Website            string            `json:"website"`
}

func (s *Server) handleCreateResearch(w http.ResponseWriter, r *http.Request) {
	setNoStore(w)
	if !s.auth.IsAuthenticated(r) {
		writeJSON(w, http.StatusUnauthorized, map[string]string{"error": "Требуется авторизация преподавателя."})
		return
	}

	var req createResearchRequest
	if err := decodeJSON(r, &req); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "Некорректный формат JSON."})
		return
	}

	if security.CheckHoneypot(req.Website) {
		writeJSON(w, http.StatusCreated, map[string]bool{"ok": true})
		return
	}

	if _, ok := storage.FindLabByID(req.LabID); !ok ||
		!allowedCategories[req.Category] ||
		!allowedStatuses[req.Status] ||
		!allowedAudiences[req.TargetAudience] {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "Проверьте корректность заполнения полей."})
		return
	}

	req.Title = strings.TrimSpace(req.Title)
	req.ShortSummary = strings.TrimSpace(req.ShortSummary)
	req.Description = strings.TrimSpace(req.Description)
	req.ResearchDirection = strings.TrimSpace(req.ResearchDirection)
	req.SupervisorName = strings.TrimSpace(req.SupervisorName)
	req.SupervisorRole = strings.TrimSpace(req.SupervisorRole)
	req.SupervisorContact = strings.TrimSpace(req.SupervisorContact)
	req.RequiredHelp = strings.TrimSpace(req.RequiredHelp)
	req.ExpectedOutcomes = strings.TrimSpace(req.ExpectedOutcomes)
	req.Timeline = strings.TrimSpace(req.Timeline)

	if utf8.RuneCountInString(req.Title) < 6 ||
		utf8.RuneCountInString(req.ShortSummary) < 15 ||
		utf8.RuneCountInString(req.Description) < 30 ||
		utf8.RuneCountInString(req.SupervisorName) < 3 ||
		utf8.RuneCountInString(req.SupervisorContact) < 4 {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "Проверьте обязательные поля формы."})
		return
	}

	skills := []string{}
	for _, s := range strings.Split(req.RequiredSkillsText, ",") {
		if t := strings.TrimSpace(s); t != "" {
			skills = append(skills, t)
		}
	}
	if len(skills) == 0 {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "Укажите хотя бы один навык."})
		return
	}

	cleanedExtra := map[string]string{}
	for k, rawVal := range req.CustomFields {
		v := strings.TrimSpace(rawVal)
		if v == "" {
			continue
		}
		fieldType, ok := allowedExtraKeys[k]
		if !ok || utf8.RuneCountInString(v) > 400 {
			writeJSON(w, http.StatusBadRequest, map[string]string{"error": "Некорректное дополнительное поле."})
			return
		}
		if fieldType == "url" {
			u, err := url.Parse(v)
			if err != nil || (u.Scheme != "http" && u.Scheme != "https") || u.Host == "" {
				writeJSON(w, http.StatusBadRequest, map[string]string{"error": "Введите корректную ссылку (http:// или https://)."})
				return
			}
		}
		cleanedExtra[k] = v
	}
	if len(cleanedExtra) == 0 {
		cleanedExtra = nil
	}

	dupKey := fmt.Sprintf("res:%s:%s:%s", req.LabID, strings.ToLower(req.SupervisorContact), strings.ToLower(req.Title))
	upsert := req.Category == "student_task" && s.repo.StorageStatus().ServiceAccountConfigured
	if !upsert && s.guard.IsDuplicate(dupKey) {
		writeJSON(w, http.StatusConflict, map[string]string{"error": "Идентичная запись уже была добавлена менее минуты назад."})
		return
	}

	created, err := s.repo.CreateResearch(r.Context(), domain.CreateResearchInput{
		TakenInDevelopment: req.TakenInDevelopment,
		LabID:              req.LabID,
		Category:           req.Category,
		Title:              req.Title,
		ShortSummary:       req.ShortSummary,
		Description:        req.Description,
		ResearchDirection:  req.ResearchDirection,
		SupervisorName:     req.SupervisorName,
		SupervisorRole:     req.SupervisorRole,
		SupervisorContact:  req.SupervisorContact,
		RequiredHelp:       req.RequiredHelp,
		RequiredSkills:     skills,
		ExpectedOutcomes:   req.ExpectedOutcomes,
		Timeline:           req.Timeline,
		TargetAudience:     req.TargetAudience,
		IsOpenForStudents:  req.IsOpenForStudents,
		IsPublic:           req.IsPublic,
		Status:             req.Status,
		CustomFields:       cleanedExtra,
	})
	if err != nil {
		log.Printf("save faculty record: %v", err)
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": "Не удалось сохранить запись. Попробуйте снова позже."})
		return
	}

	if !upsert {
		s.guard.RecordSubmission(dupKey)
	}
	writeJSON(w, http.StatusCreated, map[string]any{"ok": true, "item": created})
}
