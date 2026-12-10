package config

import (
	"os"
	"strings"
)

const (
	devFallbackPassword = "innopolis-faculty-demo"
	devFallbackSecret   = "iu-research-portal-dev-session-secret-change-in-prod"
)

type Config struct {
	Port            string
	Env             string
	StorageProvider string
	TrustProxy      bool

	// Google Sheets credentials and sheet locations
	SheetsWriteEnabled      bool
	SheetsCredentialsFile   string
	SheetsCredentialsJSON   string
	SheetsTasksID           string
	SheetsTopicsID          string
	SheetsSpreadsheetID     string
	SheetsResearchRange     string
	SheetsApplicationsRange string
	OAuthClientID           string
	OAuthClientSecret       string
	OAuthRefreshToken       string

	// Faculty auth (MVP password, replaceable with SSO)
	FacultyPassword string
	SessionSecret   string
	UsingDemoPass   bool
	AuthConfigured  bool

	// Optional email webhook notifications
	EmailNotifyEnabled bool
	EmailWebhookURL    string
}

func Load() Config {
	env := strings.TrimSpace(os.Getenv("APP_ENV"))
	if env == "" {
		env = strings.TrimSpace(os.Getenv("NODE_ENV"))
	}
	if env == "" {
		env = "development"
	}
	isProd := env == "production"

	port := strings.TrimSpace(os.Getenv("BACKEND_PORT"))
	if port == "" {
		port = strings.TrimSpace(os.Getenv("PORT"))
	}
	if port == "" {
		port = "8080"
	}

	provider := strings.ToLower(strings.TrimSpace(os.Getenv("STORAGE_PROVIDER")))
	if provider == "" {
		provider = "demo"
	}

	rawPass := os.Getenv("FACULTY_ACCESS_PASSWORD")
	rawSecret := strings.TrimSpace(os.Getenv("SESSION_SECRET"))

	pass := rawPass
	usingDemoPass := false
	if pass == "" && !isProd {
		pass = devFallbackPassword
		usingDemoPass = true
	}

	secret := rawSecret
	if len(secret) < 32 {
		if !isProd {
			secret = devFallbackSecret
		} else {
			secret = ""
		}
	}

	researchRange := strings.TrimSpace(os.Getenv("GOOGLE_SHEETS_RESEARCH_RANGE"))
	if researchRange == "" {
		researchRange = "Research!A2:V"
	}
	appsRange := strings.TrimSpace(os.Getenv("GOOGLE_SHEETS_APPLICATIONS_RANGE"))
	if appsRange == "" {
		appsRange = "Applications!A2:S"
	}

	return Config{
		Port:                    port,
		Env:                     env,
		StorageProvider:         provider,
		TrustProxy:              os.Getenv("TRUST_PROXY") == "true",
		SheetsWriteEnabled:      os.Getenv("GOOGLE_SHEETS_WRITE_ENABLED") == "true",
		SheetsSpreadsheetID:     envOr("GOOGLE_SHEETS_SPREADSHEET_ID", "19_DiAixeYfAsoc5nRAJp8AQODbQy1SSuXlZQ6gWjUzY"),
		SheetsTasksID:           envOr("GOOGLE_SHEETS_TASKS_ID", "1eTFe53NC-STgInqcwla7KP_yRLW5aRmY0efvXzHilyM"),
		SheetsTopicsID:          envOr("GOOGLE_SHEETS_TOPICS_ID", "1z99gQRmqWbrplrdJ-o7tymrwuLSFt25aDmLGDzwGZnA"),
		SheetsCredentialsFile:   strings.TrimSpace(os.Getenv("GOOGLE_APPLICATION_CREDENTIALS")),
		SheetsCredentialsJSON:   strings.TrimSpace(os.Getenv("GOOGLE_SERVICE_ACCOUNT_JSON")),
		SheetsResearchRange:     researchRange,
		SheetsApplicationsRange: appsRange,
		OAuthClientID:           strings.TrimSpace(os.Getenv("GOOGLE_OAUTH_CLIENT_ID")),
		OAuthClientSecret:       strings.TrimSpace(os.Getenv("GOOGLE_OAUTH_CLIENT_SECRET")),
		OAuthRefreshToken:       strings.TrimSpace(os.Getenv("GOOGLE_OAUTH_REFRESH_TOKEN")),
		FacultyPassword:         pass,
		SessionSecret:           secret,
		UsingDemoPass:           usingDemoPass,
		AuthConfigured:          pass != "" && secret != "",
		EmailNotifyEnabled:      os.Getenv("EMAIL_NOTIFICATIONS_ENABLED") == "true",
		EmailWebhookURL:         strings.TrimSpace(os.Getenv("EMAIL_WEBHOOK_URL")),
	}
}

func (c Config) IsProd() bool {
	return c.Env == "production"
}

func (c Config) IsGoogleOAuthConfigured() bool {
	return c.SheetsSpreadsheetID != "" &&
		c.OAuthClientID != "" &&
		c.OAuthClientSecret != "" &&
		c.OAuthRefreshToken != ""
}

func (c Config) HasSheetsServiceAccount() bool {
	return c.SheetsCredentialsFile != "" || c.SheetsCredentialsJSON != ""
}

func envOr(key, fallback string) string {
	if value := strings.TrimSpace(os.Getenv(key)); value != "" {
		return value
	}
	return fallback
}
