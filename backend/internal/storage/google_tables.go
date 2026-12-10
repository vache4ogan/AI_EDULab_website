package storage

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"strings"
)

type sheetRef struct {
	book  string
	id    int
	title string
}

type sheetTable struct {
	ref       sheetRef
	rows      [][]string
	columns   map[string]int
	width     int
	height    int
	usedWidth int
}

func (r *PortalSheetsRepository) google(ctx context.Context, method, endpoint string, payload, result any) error {
	var body io.Reader
	if payload != nil {
		raw, err := json.Marshal(payload)
		if err != nil {
			return err
		}
		body = bytes.NewReader(raw)
	}
	req, err := http.NewRequestWithContext(ctx, method, r.baseURL+"/spreadsheets/"+endpoint, body)
	if err != nil {
		return err
	}
	if payload != nil {
		req.Header.Set("Content-Type", "application/json")
	}
	resp, err := r.client.Do(req)
	if err != nil {
		return err
	}
	defer resp.Body.Close()
	if resp.StatusCode < 200 || resp.StatusCode >= 300 {
		return fmt.Errorf("Google Sheets %s returned HTTP %d", method, resp.StatusCode)
	}
	if result != nil {
		return json.NewDecoder(io.LimitReader(resp.Body, 32<<20)).Decode(result)
	}
	return nil
}

func (r *PortalSheetsRepository) readTable(ctx context.Context, ref sheetRef, required ...string) (sheetTable, error) {
	var response struct {
		Sheets []struct {
			Properties struct {
				SheetID        int
				GridProperties struct {
					ColumnCount int
					RowCount    int
				}
			}
			Data []struct {
				RowData []struct {
					Values []struct {
						FormattedValue   string
						UserEnteredValue struct {
							FormulaValue string
						}
					}
				}
			}
		}
	}
	query := url.Values{
		"ranges": {"'" + strings.ReplaceAll(ref.title, "'", "''") + "'"},
		"fields": {"sheets(properties(sheetId,gridProperties(columnCount,rowCount)),data(rowData(values(formattedValue,userEnteredValue(formulaValue)))))"},
	}
	table := sheetTable{ref: ref, columns: make(map[string]int)}
	if err := r.google(ctx, http.MethodGet, url.PathEscape(ref.book)+"?"+query.Encode(), nil, &response); err != nil {
		return table, fmt.Errorf("лист %q: %w", ref.title, err)
	}
	if len(response.Sheets) != 1 || response.Sheets[0].Properties.SheetID != ref.id {
		return table, fmt.Errorf("лист %q: ожидался gid=%d", ref.title, ref.id)
	}
	sheet := response.Sheets[0]
	table.width = sheet.Properties.GridProperties.ColumnCount
	table.height = sheet.Properties.GridProperties.RowCount
	lastUsed := 0
	if len(sheet.Data) > 0 {
		for index, raw := range sheet.Data[0].RowData {
			row := make([]string, len(raw.Values))
			for i, value := range raw.Values {
				row[i] = value.FormattedValue
				if row[i] != "" || value.UserEnteredValue.FormulaValue != "" {
					lastUsed = index + 1
					table.usedWidth = max(table.usedWidth, i+1)
				}
			}
			table.rows = append(table.rows, row)
		}
	}
	table.rows = table.rows[:lastUsed]
	if len(table.rows) == 0 {
		return table, fmt.Errorf("лист %q: отсутствуют заголовки", ref.title)
	}
	for i, value := range table.rows[0] {
		name := strings.TrimSpace(value)
		if name != "" {
			if _, exists := table.columns[name]; exists {
				return table, fmt.Errorf("лист %q: повторяется заголовок %q", ref.title, name)
			}
			table.columns[name] = i
		}
	}
	for _, name := range required {
		if _, exists := table.columns[name]; !exists {
			return table, fmt.Errorf("лист %q: отсутствует колонка %q", ref.title, name)
		}
	}
	return table, nil
}

func (t sheetTable) get(row int, name string) string {
	if index, ok := t.columns[name]; ok && row < len(t.rows) {
		return cell(t.rows[row], index)
	}
	return ""
}

type sheetChange struct {
	row, column int
	value       any
}

type sheetPatch struct {
	table      sheetTable
	changes    []sheetChange
	requests   []map[string]any
	nextColumn int
}

func (t sheetTable) patch() sheetPatch {
	// Place additional headers after the existing grid content, including untitled columns.
	return sheetPatch{table: t, nextColumn: t.usedWidth}
}

func (p *sheetPatch) column(name string) int {
	column, ok := p.table.columns[name]
	if !ok {
		column = p.nextColumn
		p.nextColumn++
		p.table.columns[name] = column
		p.changes = append(p.changes, sheetChange{row: 0, column: column, value: name})
	}
	return column
}

func (p *sheetPatch) set(row int, name string, value any) {
	p.changes = append(p.changes, sheetChange{row: row, column: p.column(name), value: value})
}

func (p *sheetPatch) checkbox(row int, name string) {
	column := p.column(name)
	p.requests = append(p.requests, map[string]any{"setDataValidation": map[string]any{
		"range": map[string]int{"sheetId": p.table.ref.id, "startRowIndex": row, "endRowIndex": row + 1, "startColumnIndex": column, "endColumnIndex": column + 1},
		"rule":  map[string]any{"condition": map[string]string{"type": "BOOLEAN"}, "strict": true, "showCustomUi": true},
	}})
}

func (p *sheetPatch) columnProperties(name string, properties map[string]any, fields string) {
	column := p.column(name)
	p.requests = append(p.requests, map[string]any{"updateDimensionProperties": map[string]any{
		"range":      map[string]any{"sheetId": p.table.ref.id, "dimension": "COLUMNS", "startIndex": column, "endIndex": column + 1},
		"properties": properties,
		"fields":     fields,
	}})
}

func (r *PortalSheetsRepository) apply(ctx context.Context, p sheetPatch) error {
	if p.table.ref == r.legacyTasks() {
		return fmt.Errorf("лист %q доступен только для чтения", p.table.ref.title)
	}
	if len(p.changes) == 0 && len(p.requests) == 0 {
		return nil
	}
	width, height := p.table.width, p.table.height
	for _, change := range p.changes {
		width = max(width, change.column+1)
		height = max(height, change.row+1)
	}
	requests := make([]map[string]any, 0, len(p.changes)+len(p.requests)+2)
	if width > p.table.width {
		requests = append(requests, appendDimension(p.table.ref.id, "COLUMNS", width-p.table.width))
	}
	if height > p.table.height {
		requests = append(requests, appendDimension(p.table.ref.id, "ROWS", height-p.table.height))
	}
	for _, change := range p.changes {
		value := map[string]any{"stringValue": change.value}
		if b, ok := change.value.(bool); ok {
			value = map[string]any{"boolValue": b}
		}
		requests = append(requests, map[string]any{"updateCells": map[string]any{
			"start":  map[string]int{"sheetId": p.table.ref.id, "rowIndex": change.row, "columnIndex": change.column},
			"rows":   []any{map[string]any{"values": []any{map[string]any{"userEnteredValue": value}}}},
			"fields": "userEnteredValue",
		}})
	}
	requests = append(requests, p.requests...)
	if err := r.google(ctx, http.MethodPost, url.PathEscape(p.table.ref.book)+":batchUpdate", map[string]any{"requests": requests}, nil); err != nil {
		return fmt.Errorf("лист %q: %w", p.table.ref.title, err)
	}
	return nil
}

func appendDimension(sheetID int, dimension string, length int) map[string]any {
	return map[string]any{"appendDimension": map[string]any{"sheetId": sheetID, "dimension": dimension, "length": length}}
}
