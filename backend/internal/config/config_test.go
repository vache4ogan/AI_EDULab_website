package config

import (
	"crypto/rand"
	"crypto/rsa"
	"crypto/x509"
	"encoding/pem"
	"testing"
)

func TestGoogleSheetsRequiresCompleteProductionConfig(t *testing.T) {
	cfg := Config{StorageProvider: "google_sheets"}
	if cfg.Validate() == nil {
		t.Fatal("incomplete OAuth configuration must prevent startup")
	}
	cfg.SheetsSpreadsheetID = "sheet"
	cfg.OAuthClientID = "client"
	cfg.OAuthClientSecret = "secret"
	cfg.OAuthRefreshToken = "refresh"
	if cfg.Validate() == nil {
		t.Fatal("Google Sheets must not run with development authentication")
	}
	cfg.Env = "production"
	cfg.AuthConfigured = true
	if err := cfg.Validate(); err != nil {
		t.Fatal(err)
	}
}

func TestGoogleSheetsServiceAccountValidation(t *testing.T) {
	key, err := rsa.GenerateKey(rand.Reader, 2048)
	if err != nil {
		t.Fatal(err)
	}
	der, err := x509.MarshalPKCS8PrivateKey(key)
	if err != nil {
		t.Fatal(err)
	}
	pemBytes := pem.EncodeToMemory(&pem.Block{Type: "PRIVATE KEY", Bytes: der})

	cfg := Config{
		StorageProvider:          "google_sheets",
		Env:                      "production",
		AuthConfigured:           true,
		SheetsSpreadsheetID:      "sheet-id",
		ServiceAccountEmail:      "bot@project.iam.gserviceaccount.com",
		ServiceAccountPrivateKey: "not-a-valid-pem",
	}
	if cfg.Validate() == nil {
		t.Fatal("invalid PEM key must fail validation")
	}

	cfg.ServiceAccountPrivateKey = string(pemBytes)
	if err := cfg.Validate(); err != nil {
		t.Fatalf("expected valid Service Account config to pass, got %v", err)
	}
}
