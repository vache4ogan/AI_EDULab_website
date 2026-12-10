package config

import (
	"crypto/rsa"
	"crypto/x509"
	"encoding/pem"
	"errors"
	"os"
	"strings"
)

const (
	devFallbackPassword = "innopolis-faculty-demo"
	devFallbackSecret   = "iu-research-portal-dev-session-secret-change-in-prod"
)

type Config struct {
	Port             string
	Env              string
	StorageProvider  string
	TrustProxy       bool
	DemoWriteEnabled bool

	// Google Sheets auth (Service Account or OAuth 2.0 Refresh Token)
	SheetsWriteEnabled       bool
	SheetsTasksID            string
	SheetsTopicsID           string
	SheetsCredentialsFile    string
	SheetsCredentialsJSON    string
	SheetsSpreadsheetID      string
	SheetsResearchRange      string
	SheetsApplicationsRange  string
	ServiceAccountEmail      string
	ServiceAccountPrivateKey string
	OAuthClientID            string
	OAuthClientSecret        string
	OAuthRefreshToken        string

	// Faculty auth (MVP password, replaceable with SSO)
	FacultyPassword string
	SessionSecret   string
	UsingDemoPass   bool
	AuthConfigured  bool

	// Optional email webhook notifications
	EmailNotifyEnabled bool
	EmailWebhookURL    string

	// Persistent JSON file for faculty sections & student tasks/topics
	PortalDataFile string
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

	saKey := strings.TrimSpace(os.Getenv("GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY"))
	saKey = strings.ReplaceAll(saKey, `\n`, "\n")

	portalDataFile := strings.TrimSpace(os.Getenv("PORTAL_DATA_FILE"))
	if portalDataFile == "" {
		portalDataFile = "./data/portal-state.json"
	}

	return Config{
		Port:                     port,
		Env:                      env,
		StorageProvider:          provider,
		TrustProxy:               os.Getenv("TRUST_PROXY") == "true",
		DemoWriteEnabled:         env == "development" && os.Getenv("DEMO_WRITE_ENABLED") == "true",
		SheetsWriteEnabled:       os.Getenv("GOOGLE_SHEETS_WRITE_ENABLED") == "true",
		SheetsSpreadsheetID:      envOr("GOOGLE_SHEETS_SPREADSHEET_ID", "19_DiAixeYfAsoc5nRAJp8AQODbQy1SSuXlZQ6gWjUzY"),
		SheetsTasksID:            envOr("GOOGLE_SHEETS_TASKS_ID", "1eTFe53NC-STgInqcwla7KP_yRLW5aRmY0efvXzHilyM"),
		SheetsTopicsID:           envOr("GOOGLE_SHEETS_TOPICS_ID", "1z99gQRmqWbrplrdJ-o7tymrwuLSFt25aDmLGDzwGZnA"),
		SheetsCredentialsFile:    strings.TrimSpace(os.Getenv("GOOGLE_APPLICATION_CREDENTIALS")),
		SheetsCredentialsJSON:    strings.TrimSpace(os.Getenv("GOOGLE_SERVICE_ACCOUNT_JSON")),
		SheetsResearchRange:      researchRange,
		SheetsApplicationsRange:  appsRange,
		ServiceAccountEmail:      strings.TrimSpace(os.Getenv("GOOGLE_SERVICE_ACCOUNT_EMAIL")),
		ServiceAccountPrivateKey: saKey,
		OAuthClientID:            strings.TrimSpace(os.Getenv("GOOGLE_OAUTH_CLIENT_ID")),
		OAuthClientSecret:        strings.TrimSpace(os.Getenv("GOOGLE_OAUTH_CLIENT_SECRET")),
		OAuthRefreshToken:        strings.TrimSpace(os.Getenv("GOOGLE_OAUTH_REFRESH_TOKEN")),
		FacultyPassword:          pass,
		SessionSecret:            secret,
		UsingDemoPass:            usingDemoPass,
		AuthConfigured:           pass != "" && secret != "",
		EmailNotifyEnabled:       os.Getenv("EMAIL_NOTIFICATIONS_ENABLED") == "true",
		EmailWebhookURL:          strings.TrimSpace(os.Getenv("EMAIL_WEBHOOK_URL")),
		PortalDataFile:           portalDataFile,
	}
}

func (c Config) IsProd() bool {
	return c.Env == "production"
}

func (c Config) IsGoogleServiceAccountConfigured() bool {
	return c.SheetsSpreadsheetID != "" &&
		c.ServiceAccountEmail != "" &&
		c.ServiceAccountPrivateKey != ""
}

func (c Config) IsGoogleOAuthConfigured() bool {
	return c.SheetsSpreadsheetID != "" &&
		c.OAuthClientID != "" &&
		c.OAuthClientSecret != "" &&
		c.OAuthRefreshToken != ""
}

func (c Config) IsGoogleAuthConfigured() bool {
	return c.IsGoogleServiceAccountConfigured() || c.IsGoogleOAuthConfigured()
}

// ParseServiceAccountPrivateKey parses a Google Service Account RSA private key in PEM format (PKCS#8 or PKCS#1).
func ParseServiceAccountPrivateKey(pemKey string) (*rsa.PrivateKey, error) {
	normalized := strings.ReplaceAll(strings.TrimSpace(pemKey), `\n`, "\n")
	block, _ := pem.Decode([]byte(normalized))
	if block == nil {
		return nil, errors.New("invalid Google Service Account private key PEM")
	}
	if key, err := x509.ParsePKCS8PrivateKey(block.Bytes); err == nil {
		rsaKey, ok := key.(*rsa.PrivateKey)
		if !ok {
			return nil, errors.New("Google Service Account private key must be RSA")
		}
		return rsaKey, nil
	}
	if rsaKey, err := x509.ParsePKCS1PrivateKey(block.Bytes); err == nil {
		return rsaKey, nil
	}
	return nil, errors.New("unable to parse Google Service Account RSA private key")
}

func (c Config) HasPortalSheetsCredentials() bool {
	return c.SheetsCredentialsJSON != "" || c.SheetsCredentialsFile != "" || c.IsGoogleServiceAccountConfigured()
}

func envOr(key, fallback string) string {
	if value := strings.TrimSpace(os.Getenv(key)); value != "" {
		return value
	}
	return fallback
}

func (c Config) Validate() error {
	switch c.StorageProvider {
	case "demo":
		return nil
	case "google_sheets":
		if !c.HasPortalSheetsCredentials() && !c.IsGoogleOAuthConfigured() {
			return errors.New("Google Sheets requires spreadsheet ID and either Service Account or OAuth credentials")
		}
		if c.SheetsCredentialsJSON == "" && c.SheetsCredentialsFile == "" && c.IsGoogleServiceAccountConfigured() {
			if _, err := ParseServiceAccountPrivateKey(c.ServiceAccountPrivateKey); err != nil {
				return err
			}
		}
		if !c.IsProd() || !c.AuthConfigured {
			return errors.New("Google Sheets requires production mode and configured faculty authentication")
		}
		return nil
	default:
		return errors.New("unknown storage provider")
	}
}
