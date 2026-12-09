package main

import (
	"context"
	"errors"
	"log"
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

	demoRepo := storage.NewDemoRepository(cfg)
	var repo storage.Repository = demoRepo
	if cfg.StorageProvider == "google_sheets" {
		repo = storage.NewGoogleSheetsRepository(cfg, demoRepo)
	}

	authSvc := auth.New(cfg)
	guard := security.NewGuard(cfg.TrustProxy)
	notifier := notify.New(cfg)

	api := httpapi.NewServer(repo, authSvc, guard, notifier)

	srv := &http.Server{
		Addr:              ":" + cfg.Port,
		Handler:           api.Routes(),
		ReadHeaderTimeout: 5 * time.Second,
		ReadTimeout:       15 * time.Second,
		WriteTimeout:      15 * time.Second,
		IdleTimeout:       60 * time.Second,
	}

	go func() {
		log.Printf("Innopolis Research Portal Go backend listening on :%s (storage=%s)", cfg.Port, repo.StorageStatus().Mode)
		if err := srv.ListenAndServe(); err != nil && !errors.Is(err, http.ErrServerClosed) {
			log.Fatalf("server error: %v", err)
		}
	}()

	stop := make(chan os.Signal, 1)
	signal.Notify(stop, syscall.SIGINT, syscall.SIGTERM)
	<-stop

	ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()
	_ = srv.Shutdown(ctx)
}
