package notify

import (
	"bytes"
	"context"
	"encoding/json"
	"log/slog"
	"net/http"
	"net/url"
	"time"

	"github.com/vache4ogan/AI_EDULab_website/backend/internal/config"
	"github.com/vache4ogan/AI_EDULab_website/backend/internal/domain"
)

type Notifier struct {
	cfg    config.Config
	client *http.Client
}

func New(cfg config.Config) *Notifier {
	return &Notifier{
		cfg:    cfg,
		client: &http.Client{Timeout: 5 * time.Second},
	}
}

// NotifyApplicationAsync sends an optional webhook notification in the background.
func (n *Notifier) NotifyApplicationAsync(app domain.StudentApplication, supervisorContact string) {
	if !n.cfg.EmailNotifyEnabled || n.cfg.EmailWebhookURL == "" || supervisorContact == "" {
		return
	}

	parsed, err := url.Parse(n.cfg.EmailWebhookURL)
	if err != nil {
		return
	}
	if parsed.Scheme != "https" && !(parsed.Scheme == "http" && !n.cfg.IsProd()) {
		return
	}

	go func() {
		payload := map[string]any{
			"to":              supervisorContact,
			"subject":         "[Научный портал Иннополис] Новая заявка " + app.ID,
			"applicationId":   app.ID,
			"researchTitle":   app.ResearchTitle,
			"labName":         app.LabName,
			"studentFullName": app.StudentFullName,
			"studentEmail":    app.StudentEmail,
			"universityName":  app.UniversityName,
			"createdAt":       app.CreatedAt,
		}
		body, err := json.Marshal(payload)
		if err != nil {
			return
		}

		ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
		defer cancel()

		req, err := http.NewRequestWithContext(ctx, http.MethodPost, parsed.String(), bytes.NewReader(body))
		if err != nil {
			return
		}
		req.Header.Set("Content-Type", "application/json")

		resp, err := n.client.Do(req)
		if err != nil {
			slog.Warn("Application webhook request failed", "application_id", app.ID)
			return
		}
		defer resp.Body.Close()
		if resp.StatusCode < http.StatusOK || resp.StatusCode >= http.StatusMultipleChoices {
			slog.Warn("Application webhook rejected notification", "application_id", app.ID, "status", resp.StatusCode)
		}
	}()
}
