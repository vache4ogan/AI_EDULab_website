package main

import (
	"context"
	"errors"
	"log/slog"
	"net/http"
	"os"
	"os/signal"
	"syscall"
	"time"

	"github.com/vache4ogan/AI_EDULab_website/backend/internal/auth"
	"github.com/vache4ogan/AI_EDULab_website/backend/internal/config"
	"github.com/vache4ogan/AI_EDULab_website/backend/internal/httpapi"
	"github.com/vache4ogan/AI_EDULab_website/backend/internal/notify"
	"github.com/vache4ogan/AI_EDULab_website/backend/internal/security"
	"github.com/vache4ogan/AI_EDULab_website/backend/internal/storage"
)

func main() {
	cfg := config.Load()

	if err := cfg.Validate(); err != nil {
		slog.Error("Invalid portal configuration", "error", err)
		os.Exit(1)
	}
	var repo storage.Repository
	if cfg.StorageProvider == "google_sheets" {
		repo = storage.NewGoogleSheetsRepository(cfg)
	} else {
		repo = storage.NewDemoRepository(cfg)
	}

	authSvc := auth.New(cfg)
	guard := security.NewGuard(cfg.TrustProxy)
	notifier := notify.New(cfg)
	portalStore, err := storage.OpenPortalStore(cfg.PortalDataFile)
	if err != nil {
		slog.Error("Failed to open portal storage", "error", err)
		os.Exit(1)
	}

	api := httpapi.NewServer(repo, authSvc, guard, notifier).WithPortalStore(portalStore)

	srv := &http.Server{
		Addr:              ":" + cfg.Port,
		Handler:           api.Routes(),
		ReadHeaderTimeout: 5 * time.Second,
		ReadTimeout:       15 * time.Second,
		WriteTimeout:      15 * time.Second,
		IdleTimeout:       60 * time.Second,
	}

	go func() {
		slog.Info("Research portal backend listening", "port", cfg.Port, "storage", repo.StorageStatus().Mode)
		if err := srv.ListenAndServe(); err != nil && !errors.Is(err, http.ErrServerClosed) {
			slog.Error("Research portal server failed", "error", err)
			os.Exit(1)
		}
	}()

	stop := make(chan os.Signal, 1)
	signal.Notify(stop, syscall.SIGINT, syscall.SIGTERM)
	<-stop

	ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()
	_ = srv.Shutdown(ctx)
}
