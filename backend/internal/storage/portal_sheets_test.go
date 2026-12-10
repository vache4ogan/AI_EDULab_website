package storage

import (
	"context"
	"encoding/json"
	"errors"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/vache4ogan/AI_EDULab_website/backend/internal/config"
	"github.com/vache4ogan/AI_EDULab_website/backend/internal/domain"
)

type testSheet struct {
	id          int
	rows        [][]any
	width       int
	validations int
}

func (s *testSheet) cell(row int, header string) any {
	for column, name := range s.rows[0] {
		if name == header && row < len(s.rows) && column < len(s.rows[row]) {
			return s.rows[row][column]
		}
	}
	return nil
}

func TestPortalSheetsTracksSelectionsAndUpdatesRows(t *testing.T) {
	cfg := config.Config{SheetsWriteEnabled: true, SheetsSpreadsheetID: "landing", SheetsTasksID: "tasks", SheetsTopicsID: "topics"}
	repo := &PortalSheetsRepository{cfg: cfg}
	legacy := &testSheet{id: repo.legacyTasks().id, width: 6, rows: [][]any{
		{taskDescription, taken, sourceID, taskTitle, "Контур", taskAudience},
		{"Разные этапы реализации", false, "A-01", "Агент", "MVP", "Студенты"},
		{"Разные этапы реализации", false, "A-01", "Агент", "MVP", "Студенты"},
	}}
	tasks := &testSheet{id: repo.siteTasks().id, width: 10, rows: [][]any{
		{taskTitle, taskOpen, taken, taskAudience, sourceID, taskDescription, portalRecord, "Научный руководитель", "Контакт руководителя", topicDirection},
	}}
	topics := &testSheet{id: repo.topics().id, width: 5, rows: [][]any{
		{sourceID, topicTitle, topicSupervisor, topicDirection, taken},
		{"A-01", "Модели для обучения", "Руководитель", "AI", false},
	}}
	claims := &testSheet{id: repo.claims().id, width: 8, rows: [][]any{
		{"Курс", "ФИО", "Программа обучения", taskSelection, topicSelection, "Контакт (ТГ)", "Тип программы", "Ручная заметка"},
	}}
	sheets := map[sheetRef]*testSheet{
		repo.legacyTasks(): legacy, repo.siteTasks(): tasks, repo.topics(): topics, repo.claims(): claims,
	}
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, req *http.Request) {
		book := strings.TrimPrefix(req.URL.Path, "/spreadsheets/")
		if req.Method == http.MethodGet {
			for ref, sheet := range sheets {
				if ref.book == book && req.URL.Query().Get("ranges") == "'"+ref.title+"'" {
					sheet.serveRows(w)
					return
				}
			}
			t.Errorf("unexpected GET %s", req.URL)
			w.WriteHeader(http.StatusNotFound)
			return
		}
		var body struct {
			Requests []struct {
				AppendDimension *struct {
					SheetID, Length int
					Dimension       string
				}
				UpdateCells *struct {
					Start struct{ SheetID, RowIndex, ColumnIndex int }
					Rows  []struct {
						Values []struct {
							UserEnteredValue struct {
								StringValue *string
								BoolValue   *bool
							}
						}
					}
				}
				SetDataValidation *struct {
					Range struct{ SheetID int }
					Rule  struct{ Condition struct{ Type string } }
				}
			}
		}
		if err := json.NewDecoder(req.Body).Decode(&body); err != nil {
			t.Error(err)
			w.WriteHeader(http.StatusBadRequest)
			return
		}
		var sheet *testSheet
		switch book {
		case "landing:batchUpdate":
			sheet = claims
		case "tasks:batchUpdate":
			sheet = tasks
		default:
			t.Errorf("unexpected mutation on %s", book)
			w.WriteHeader(http.StatusBadRequest)
			return
		}
		for _, change := range body.Requests {
			switch {
			case change.AppendDimension != nil:
				if change.AppendDimension.SheetID != sheet.id || change.AppendDimension.Dimension != "COLUMNS" {
					t.Errorf("unexpected expansion: %+v", change.AppendDimension)
				}
				sheet.width += change.AppendDimension.Length
			case change.UpdateCells != nil:
				start := change.UpdateCells.Start
				if start.SheetID != sheet.id || start.ColumnIndex >= sheet.width {
					t.Errorf("unexpected write coordinates: %+v", start)
					w.WriteHeader(http.StatusBadRequest)
					return
				}
				value := change.UpdateCells.Rows[0].Values[0].UserEnteredValue
				switch {
				case value.StringValue != nil:
					sheet.update(start.RowIndex, start.ColumnIndex, *value.StringValue)
				case value.BoolValue != nil:
					sheet.update(start.RowIndex, start.ColumnIndex, *value.BoolValue)
				default:
					t.Error("write must be a typed string or boolean")
				}
			case change.SetDataValidation != nil:
				if change.SetDataValidation.Range.SheetID != sheet.id || change.SetDataValidation.Rule.Condition.Type != "BOOLEAN" {
					t.Error("expected sheet checkbox validation")
				}
				sheet.validations++
			}
		}
		w.WriteHeader(http.StatusOK)
	}))
	defer server.Close()
	repo.client = server.Client()
	repo.baseURL = server.URL
	ctx := context.Background()

	source := repo.catalog()[0]
	table, err := repo.readTable(ctx, source.ref, source.required...)
	if err != nil {
		t.Fatal(err)
	}
	items := repo.catalogRows(table, source)
	if len(items) != 2 || items[0].ID == items[1].ID || items[0].SourceID != "A-01" {
		t.Fatalf("expected distinct choices for legacy rows sharing an ID and title: %+v", items)
	}
	taskInput := domain.CreateResearchInput{
		Category: "student_task", Title: "Задача преподавателя", LabID: "lab-ai-edu",
		ShortSummary: "=literal text", SupervisorContact: "Faculty@example.test",
		IsPublic: true, IsOpenForStudents: true, TargetAudience: "both", Status: "recruiting",
	}
	first, err := repo.CreateResearch(ctx, taskInput)
	if err != nil {
		t.Fatal(err)
	}
	if tasks.cell(1, sourceID) != first.ID || tasks.cell(1, taskDescription) != "=literal text" || tasks.cell(1, taken) != false {
		t.Fatal("task columns did not receive literal text, ID, and checkbox")
	}
	taskInput.SupervisorContact = "faculty@example.test"
	taskInput.TakenInDevelopment = true
	second, err := repo.CreateResearch(ctx, taskInput)
	if err != nil {
		t.Fatal(err)
	}
	if second.ID != first.ID || len(tasks.rows) != 2 || tasks.cell(1, taken) != true ||
		tasks.cell(1, taskOpen) != false || tasks.validations != 4 {
		t.Fatal("resubmitted task did not update its row and close recruitment")
	}

	selected := items[0]
	input := domain.CreateApplicationInput{
		ApplicationType: "project", ResearchID: &selected.ID, ResearchRecord: &selected,
		StudentFullName: "Test Student", StudentEmail: "Student@example.test",
		StudentTelegram: "@student", EducationLevel: "master", EducationProgram: "Software Engineering", Course: "1",
	}
	newApplication, err := repo.CreateApplication(ctx, input)
	if err != nil {
		t.Fatal(err)
	}
	claims.update(1, 7, "Рассмотрено")
	input.StudentEmail = "student@example.test"
	input.Course = "2"
	updated, err := repo.CreateApplication(ctx, input)
	if err != nil {
		t.Fatal(err)
	}
	if updated.ID != newApplication.ID || updated.CreatedAt != newApplication.CreatedAt ||
		len(claims.rows) != 2 || claims.cell(1, "Курс") != "2" || claims.cell(1, "Ручная заметка") != "Рассмотрено" ||
		claims.cell(1, taskSelection) != selected.Title || claims.cell(1, taskSelectionID) != selected.ID ||
		claims.cell(1, claimEmail) != nil || claims.cell(1, portalID) != nil || claims.cell(1, taskSourceID) != nil || claims.cell(1, "Контакт (ТГ)") != "@student" ||
		claims.cell(1, "Тип программы") != "Магистратура" || claims.cell(1, "Программа обучения") != "Software Engineering" {
		t.Fatal("resubmission did not preserve the claim ID and staff notes or map the new data")
	}
	_, updatedClaim, err := repo.ClaimBacklogItem(ctx, "student_task", selected.ID, domain.ClaimInput{
		StudentFullName: "Test Student", StudentTelegram: "https://t.me/student",
		ProgramType: "master", StudyProgram: "Software Engineering", StudyYear: "3",
	})
	if err != nil || updatedClaim.ID != updated.ID || !updatedClaim.WasUpdated || claims.cell(1, "Курс") != "3" {
		t.Fatalf("student hub resubmission did not update the original row: %+v, %v", updatedClaim, err)
	}
	_, _, err = repo.ClaimBacklogItem(ctx, "student_task", selected.ID, domain.ClaimInput{
		StudentFullName: "Different Student", StudentTelegram: "@different", ProgramType: "master",
	})
	if !errors.Is(err, ErrAlreadyTaken) || len(claims.rows) != 2 {
		t.Fatalf("a different student must not overwrite the row: %v", err)
	}
	topicSource := repo.catalog()[2]
	table, err = repo.readTable(ctx, topicSource.ref, topicSource.required...)
	if err != nil {
		t.Fatal(err)
	}
	topic := repo.catalogRows(table, topicSource)[0]
	input.ResearchID, input.ResearchRecord = &topic.ID, &topic
	if _, err := repo.CreateApplication(ctx, input); err != nil {
		t.Fatal(err)
	}
	if len(claims.rows) != 3 || claims.cell(2, topicSelection) != topic.Title ||
		claims.cell(2, topicSelectionID) != topic.ID || claims.cell(2, taskSelectionID) != nil {
		t.Fatal("an independent topic choice must go into the topic columns in a separate row")
	}
	apps, err := repo.ListApplications(ctx)
	if err != nil || len(apps) != 2 || deref(apps[0].ResearchID) != topic.ID || deref(apps[1].ResearchID) != selected.ID || apps[1].ResearchSourceID != "A-01" {
		t.Fatalf("round-trip failed: %+v, %v", apps, err)
	}
}

func (s *testSheet) serveRows(w http.ResponseWriter) {
	rows := make([]map[string]any, 0, len(s.rows))
	for _, row := range s.rows {
		cells := make([]map[string]any, 0, len(row))
		for _, raw := range row {
			text, _ := raw.(string)
			if checked, ok := raw.(bool); ok {
				text = boolStr(checked)
			}
			cells = append(cells, map[string]any{"formattedValue": text})
		}
		rows = append(rows, map[string]any{"values": cells})
	}
	_ = json.NewEncoder(w).Encode(map[string]any{"sheets": []any{map[string]any{
		"properties": map[string]any{"sheetId": s.id, "gridProperties": map[string]int{"columnCount": s.width, "rowCount": 20}},
		"data":       []any{map[string]any{"rowData": rows}},
	}}})
}

func (s *testSheet) update(row, column int, value any) {
	for len(s.rows) <= row {
		s.rows = append(s.rows, nil)
	}
	for len(s.rows[row]) <= column {
		s.rows[row] = append(s.rows[row], nil)
	}
	s.rows[row][column] = value
}
