package main

import (
	"context"
	"errors"
	"flag"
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
	initSheets := flag.Bool("init-sheets", false, "prepare the site tasks and student claims sheets")
	flag.Parse()
	cfg := config.Load()

	demoRepo := storage.NewDemoRepository(cfg)
	var repo storage.Repository = demoRepo
	if cfg.StorageProvider == "google_sheets" {
		switch {
		case cfg.HasSheetsServiceAccount():
			sheets, err := storage.NewPortalSheetsRepository(cfg)
			if err != nil {
				log.Fatal(err)
			}
			if *initSheets {
				ctx, cancel := context.WithTimeout(context.Background(), 45*time.Second)
				err := sheets.InitSheets(ctx)
				cancel()
				if err != nil {
					log.Fatal(err)
				}
				log.Print("Листы для задач и заявок готовы")
				return
			}
			repo = sheets
		case cfg.IsGoogleOAuthConfigured():
			repo = storage.NewGoogleSheetsRepository(cfg, demoRepo)
		default:
			log.Fatal("Для STORAGE_PROVIDER=google_sheets укажите ключ сервисного аккаунта или GOOGLE_OAUTH_*")
		}
	}

	if *initSheets {
		log.Fatal("-init-sheets требует STORAGE_PROVIDER=google_sheets и ключ сервисного аккаунта")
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
