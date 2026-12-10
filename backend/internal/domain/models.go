package domain

type Laboratory struct {
	ID          string `json:"id"`
	Name        string `json:"name"`
	ShortName   string `json:"shortName"`
	FocusArea   string `json:"focusArea"`
	IsInitiator bool   `json:"isInitiator,omitempty"`
}

type ResearchItem struct {
	SourceSheetID     int               `json:"-"`
	SourceID          string            `json:"sourceId,omitempty"`
	ID                string            `json:"id"`
	LabID             string            `json:"labId"`
	LabName           string            `json:"labName"`
	Category          string            `json:"category"`
	Title             string            `json:"title"`
	ShortSummary      string            `json:"shortSummary"`
	Description       string            `json:"description"`
	ResearchDirection string            `json:"researchDirection"`
	SupervisorName    string            `json:"supervisorName"`
	SupervisorRole    string            `json:"supervisorRole"`
	SupervisorContact string            `json:"supervisorContact"`
	RequiredHelp      string            `json:"requiredHelp"`
	RequiredSkills    []string          `json:"requiredSkills"`
	ExpectedOutcomes  string            `json:"expectedOutcomes"`
	Timeline          string            `json:"timeline"`
	TargetAudience    string            `json:"targetAudience"`
	IsOpenForStudents bool              `json:"isOpenForStudents"`
	IsPublic          bool              `json:"isPublic"`
	Status            string            `json:"status"`
	CreatedAt         string            `json:"createdAt"`
	UpdatedAt         string            `json:"updatedAt"`
	CustomFields      map[string]string `json:"customFields,omitempty"`
}

// PublicResearchItem omits private internal fields such as supervisorContact.
type PublicResearchItem struct {
	SourceID          string            `json:"sourceId,omitempty"`
	ID                string            `json:"id"`
	LabID             string            `json:"labId"`
	LabName           string            `json:"labName"`
	Category          string            `json:"category"`
	Title             string            `json:"title"`
	ShortSummary      string            `json:"shortSummary"`
	Description       string            `json:"description"`
	ResearchDirection string            `json:"researchDirection"`
	SupervisorName    string            `json:"supervisorName"`
	SupervisorRole    string            `json:"supervisorRole"`
	RequiredHelp      string            `json:"requiredHelp"`
	RequiredSkills    []string          `json:"requiredSkills"`
	ExpectedOutcomes  string            `json:"expectedOutcomes"`
	Timeline          string            `json:"timeline"`
	TargetAudience    string            `json:"targetAudience"`
	IsOpenForStudents bool              `json:"isOpenForStudents"`
	Status            string            `json:"status"`
	CreatedAt         string            `json:"createdAt"`
	CustomFields      map[string]string `json:"customFields,omitempty"`
}

func AcceptsStudentApplications(category string) bool {
	return category == "student_task" || category == "research"
}

func (r ResearchItem) ToPublic() PublicResearchItem {
	fields := make(map[string]string, len(r.CustomFields))
	for key, value := range r.CustomFields {
		if key != "paperAuthorContact" && key != "graduateTelegram" {
			fields[key] = value
		}
	}
	return PublicResearchItem{
		ID:                r.ID,
		SourceID:          r.SourceID,
		LabID:             r.LabID,
		LabName:           r.LabName,
		Category:          r.Category,
		Title:             r.Title,
		ShortSummary:      r.ShortSummary,
		Description:       r.Description,
		ResearchDirection: r.ResearchDirection,
		SupervisorName:    r.SupervisorName,
		SupervisorRole:    r.SupervisorRole,
		RequiredHelp:      r.RequiredHelp,
		RequiredSkills:    r.RequiredSkills,
		ExpectedOutcomes:  r.ExpectedOutcomes,
		Timeline:          r.Timeline,
		TargetAudience:    r.TargetAudience,
		IsOpenForStudents: r.IsOpenForStudents && AcceptsStudentApplications(r.Category),
		Status:            r.Status,
		CreatedAt:         r.CreatedAt,
		CustomFields:      fields,
	}
}

type CreateResearchInput struct {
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
	RequiredSkills     []string          `json:"requiredSkills"`
	ExpectedOutcomes   string            `json:"expectedOutcomes"`
	Timeline           string            `json:"timeline"`
	TargetAudience     string            `json:"targetAudience"`
	IsOpenForStudents  bool              `json:"isOpenForStudents"`
	IsPublic           bool              `json:"isPublic"`
	Status             string            `json:"status"`
	CustomFields       map[string]string `json:"customFields,omitempty"`
}

type StudentApplication struct {
	ResearchSourceID    string  `json:"researchSourceId,omitempty"`
	WasUpdated          bool    `json:"-"`
	ID                  string  `json:"id"`
	ApplicationType     string  `json:"applicationType"`
	ResearchID          *string `json:"researchId"`
	ResearchTitle       *string `json:"researchTitle"`
	LabID               *string `json:"labId"`
	LabName             *string `json:"labName"`
	SupervisorName      *string `json:"supervisorName"`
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
	Status              string  `json:"status"`
	CreatedAt           string  `json:"createdAt"`
}

type CreateApplicationInput struct {
	ResearchRecord      *ResearchItem       `json:"-"`
	ApplicationType     string              `json:"applicationType"`
	ResearchID          *string             `json:"researchId"`
	PreferredLabID      *string             `json:"preferredLabId"`
	StudentFullName     string              `json:"studentFullName"`
	StudentEmail        string              `json:"studentEmail"`
	StudentTelegram     string              `json:"studentTelegram"`
	EducationProgram    string              `json:"educationProgram"`
	Course              string              `json:"course"`
	UniversityType      string              `json:"universityType"`
	UniversityName      string              `json:"universityName"`
	EducationLevel      string              `json:"educationLevel"`
	StudentTrack        string              `json:"studentTrack"`
	CurrentResearchInfo string              `json:"currentResearchInfo"`
	Skills              string              `json:"skills"`
	Motivation          string              `json:"motivation"`
	Links               string              `json:"links"`
	Research            *PublicResearchItem `json:"-"`
}

type ResearchFilters struct {
	Query     string
	LabID     string
	Category  string
	Direction string
	Audience  string
	OnlyOpen  bool
}

type StorageStatus struct {
	Mode                     string `json:"mode"`
	WriteEnabled             bool   `json:"writeEnabled"`
	SpreadsheetConfigured    bool   `json:"spreadsheetConfigured"`
	OAuthConfigured          bool   `json:"oauthConfigured"`
	ServiceAccountConfigured bool   `json:"serviceAccountConfigured"`
}
