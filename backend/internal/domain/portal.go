package domain

// StudentClaim records the student who claimed a free task or research topic.
// Personal contact fields are only exposed in authenticated faculty endpoints.
type StudentClaim struct {
	StudentFullName string `json:"studentFullName"`
	StudentEmail    string `json:"studentEmail"`
	StudentTelegram string `json:"studentTelegram"`
	University      string `json:"university"`
	EducationLevel  string `json:"educationLevel"`
	ProgramType     string `json:"programType"`
	StudyProgram    string `json:"studyProgram"`
	StudyYear       string `json:"studyYear"`
	Comment         string `json:"comment"`
	ClaimedAt       string `json:"claimedAt"`
}

type ClaimInput struct {
	StudentFullName string `json:"studentFullName"`
	StudentEmail    string `json:"studentEmail"`
	StudentTelegram string `json:"studentTelegram"`
	University      string `json:"university"`
	EducationLevel  string `json:"educationLevel"`
	ProgramType     string `json:"programType"`
	StudyProgram    string `json:"studyProgram"`
	StudyYear       string `json:"studyYear"`
	Comment         string `json:"comment"`
}

// StudentTask represents a task in the student "Делать" section.
// Tasks come either from the existing backlog ("backlog") or from faculty ("faculty").
type StudentTask struct {
	ID              string        `json:"id"`
	ExternalID      string        `json:"externalId,omitempty"`
	Source          string        `json:"source"` // "backlog" | "faculty"
	Title           string        `json:"title"`
	Description     string        `json:"description"`
	ExpectedResult  string        `json:"expectedResult"`
	AdditionalInfo  string        `json:"additionalInfo"`
	Contour         string        `json:"contour"`
	TargetAudience  string        `json:"targetAudience"`
	PortfolioStatus string        `json:"portfolioStatus"`
	Complexity      string        `json:"complexity"`
	Timeline        string        `json:"timeline"`
	SupervisorName  string        `json:"supervisorName"`
	Status          string        `json:"status"` // "free" | "taken"
	CanResubmit     bool          `json:"canResubmit,omitempty"`
	TakenAt         string        `json:"takenAt,omitempty"`
	ClaimedBy       *StudentClaim `json:"claimedBy,omitempty"`
	CreatedAt       string        `json:"createdAt"`
	UpdatedAt       string        `json:"updatedAt"`
}

// PublicStudentTask omits personal claim details when served to students.
type PublicStudentTask struct {
	ID              string `json:"id"`
	ExternalID      string `json:"externalId,omitempty"`
	Source          string `json:"source"`
	Title           string `json:"title"`
	Description     string `json:"description"`
	ExpectedResult  string `json:"expectedResult"`
	AdditionalInfo  string `json:"additionalInfo"`
	Contour         string `json:"contour"`
	TargetAudience  string `json:"targetAudience"`
	PortfolioStatus string `json:"portfolioStatus"`
	Complexity      string `json:"complexity"`
	Timeline        string `json:"timeline"`
	SupervisorName  string `json:"supervisorName"`
	Status          string `json:"status"`
	CanResubmit     bool   `json:"canResubmit,omitempty"`
	TakenAt         string `json:"takenAt,omitempty"`
	CreatedAt       string `json:"createdAt"`
	UpdatedAt       string `json:"updatedAt"`
}

func (t StudentTask) ToPublic() PublicStudentTask {
	return PublicStudentTask{
		ID:              t.ID,
		ExternalID:      t.ExternalID,
		Source:          t.Source,
		Title:           t.Title,
		Description:     t.Description,
		ExpectedResult:  t.ExpectedResult,
		AdditionalInfo:  t.AdditionalInfo,
		Contour:         t.Contour,
		TargetAudience:  t.TargetAudience,
		PortfolioStatus: t.PortfolioStatus,
		Complexity:      t.Complexity,
		Timeline:        t.Timeline,
		SupervisorName:  t.SupervisorName,
		Status:          t.Status,
		TakenAt:         t.TakenAt,
		CanResubmit:     t.CanResubmit,
		CreatedAt:       t.CreatedAt,
		UpdatedAt:       t.UpdatedAt,
	}
}

// StudentTopic represents an independent research topic in the student "Исследовать" section.
type StudentTopic struct {
	ID                   string        `json:"id"`
	ExternalID           string        `json:"externalId,omitempty"`
	Title                string        `json:"title"`
	Direction            string        `json:"direction"`
	PotentialSupervisors string        `json:"potentialSupervisors"`
	RelatedTasks         string        `json:"relatedTasks"`
	SpecialtyCode        string        `json:"specialtyCode"`
	Description          string        `json:"description"`
	ExpectedResult       string        `json:"expectedResult"`
	Status               string        `json:"status"` // "free" | "taken"
	CanResubmit          bool          `json:"canResubmit,omitempty"`
	TakenAt              string        `json:"takenAt,omitempty"`
	ClaimedBy            *StudentClaim `json:"claimedBy,omitempty"`
	CreatedAt            string        `json:"createdAt"`
	UpdatedAt            string        `json:"updatedAt"`
}

// PublicStudentTopic omits personal claim details when served to students.
type PublicStudentTopic struct {
	ID                   string `json:"id"`
	ExternalID           string `json:"externalId,omitempty"`
	Title                string `json:"title"`
	Direction            string `json:"direction"`
	PotentialSupervisors string `json:"potentialSupervisors"`
	RelatedTasks         string `json:"relatedTasks"`
	SpecialtyCode        string `json:"specialtyCode"`
	Description          string `json:"description"`
	ExpectedResult       string `json:"expectedResult"`
	Status               string `json:"status"`
	CanResubmit          bool   `json:"canResubmit,omitempty"`
	TakenAt              string `json:"takenAt,omitempty"`
	CreatedAt            string `json:"createdAt"`
	UpdatedAt            string `json:"updatedAt"`
}

func (t StudentTopic) ToPublic() PublicStudentTopic {
	return PublicStudentTopic{
		ID:                   t.ID,
		ExternalID:           t.ExternalID,
		Title:                t.Title,
		Direction:            t.Direction,
		PotentialSupervisors: t.PotentialSupervisors,
		RelatedTasks:         t.RelatedTasks,
		SpecialtyCode:        t.SpecialtyCode,
		Description:          t.Description,
		ExpectedResult:       t.ExpectedResult,
		Status:               t.Status,
		TakenAt:              t.TakenAt,
		CanResubmit:          t.CanResubmit,
		CreatedAt:            t.CreatedAt,
		UpdatedAt:            t.UpdatedAt,
	}
}

// PlannedPaper is an internal faculty entity for planned/submitted articles.
type PlannedPaper struct {
	ID                 string `json:"id"`
	SubmissionStatus   string `json:"submissionStatus"` // "planned" | "drafting" | "submitted" | "under_review" | "accepted" | "published"
	SubmissionDate     string `json:"submissionDate"`
	PublicationDate    string `json:"publicationDate"`
	Authors            string `json:"authors"`
	Title              string `json:"title"`
	Journal            string `json:"journal"`
	AuthorTelegram     string `json:"authorTelegram"`
	SupervisorName     string `json:"supervisorName"`
	SupervisorTelegram string `json:"supervisorTelegram"`
	PaymentRequired    bool   `json:"paymentRequired"`
	PaymentAmount      string `json:"paymentAmount"`
	Notes              string `json:"notes"`
	CreatedAt          string `json:"createdAt"`
	UpdatedAt          string `json:"updatedAt"`
}

// GraduateStudent is an internal faculty entity for MSc/PhD students and thesis topics.
// Fields are intentionally flexible so faculty can add multiple students with partial info.
type GraduateStudent struct {
	ID                string `json:"id"`
	FullName          string `json:"fullName"`
	DegreeLevel       string `json:"degreeLevel"` // "master" | "phd"
	StudyProgram      string `json:"studyProgram"`
	ThesisTopic       string `json:"thesisTopic"`
	SupervisorName    string `json:"supervisorName"`
	ResearchDirection string `json:"researchDirection"`
	SpecialtyCode     string `json:"specialtyCode"`
	ExpectedDefense   string `json:"expectedDefense"`
	Contact           string `json:"contact"`
	Notes             string `json:"notes"`
	CreatedAt         string `json:"createdAt"`
	UpdatedAt         string `json:"updatedAt"`
}

// FacultyDirection is an internal faculty entity for research directions.
type FacultyDirection struct {
	ID              string `json:"id"`
	FacultyName     string `json:"facultyName"`
	FacultyRole     string `json:"facultyRole"`
	DirectionName   string `json:"directionName"`
	Keywords        string `json:"keywords"`
	Description     string `json:"description"`
	RelatedProjects string `json:"relatedProjects"`
	Contact         string `json:"contact"`
	CreatedAt       string `json:"createdAt"`
	UpdatedAt       string `json:"updatedAt"`
}

// FacultyWorkspace aggregates internal faculty data.
type FacultyWorkspace struct {
	Papers     []PlannedPaper     `json:"papers"`
	Graduates  []GraduateStudent  `json:"graduates"`
	Directions []FacultyDirection `json:"directions"`
	Tasks      []StudentTask      `json:"tasks"`
	Topics     []StudentTopic     `json:"topics"`
}
