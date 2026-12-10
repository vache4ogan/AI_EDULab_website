# Научный портал лаборатории Университета Иннополис

Платформа для внутренней работы преподавателей (планируемые статьи, магистранты и аспиранты, направления исследований, задачи для студентов) и выбора задач/тем студентами («Делать» и «Исследовать»).

## Структура репозитория

```text
├── backend/                 # Go HTTP API (stdlib, JSON-хранилище, Google Sheets, anti-spam, tests)
├── frontend/                # Next.js 16 (App Router, TypeScript, Tailwind CSS)
├── docker-compose.yml       # Базовый Compose (backend + frontend + volume portal-data)
├── docker-compose.dev.yml   # Override для локальной разработки (порты 3000 / 8080)
├── docker-compose.prod.yml  # Override для production (HTTPS reverse proxy Caddy)
├── Caddyfile                # Конфигурация Caddy для production
├── dev.sh                   # Скрипт локального запуска и управления
├── prod.sh                  # Скрипт production-запуска и проверки конфигурации
├── .env.dev.example         # Шаблон переменных окружения для dev
├── .env.prod.example        # Шаблон переменных окружения для prod
├── Makefile                 # Команды для локальной разработки, тестов и сборки
└── .github/workflows/       # CI: Go (vet + test -race + build) и Frontend (typecheck + lint + build)
```

## Локальный запуск (dev)

```bash
./dev.sh
```

При первом запуске скрипт сам создаст `.env.dev` из `.env.dev.example`, соберёт образы и поднимет стенд:

- **Главная:** http://127.0.0.1:3000/
- **Студентам («Делать» и «Исследовать»):** http://127.0.0.1:3000/students
- **Преподавателям:** http://127.0.0.1:3000/faculty
- **API healthcheck:** http://127.0.0.1:8080/health

Полезные команды:

```bash
./dev.sh --no-build   # Быстрый запуск без пересборки образов
./dev.sh logs         # Логи всех сервисов
./dev.sh status       # Статус контейнеров
./dev.sh down         # Остановить стенд (данные в volume сохраняются)
```

## Production-запуск (prod)

1. Создайте файл `.env.prod` из шаблона и укажите `SITE_ADDRESS` (домен сервера для автоматического HTTPS или `:443` + `CADDY_TLS_DIRECTIVE=tls internal` для внутренней сети):

```bash
cp .env.prod.example .env.prod
```

2. Проверьте конфигурацию и поднимите стенд:

```bash
./prod.sh check
./prod.sh
```

В production-режиме наружу публикуется только HTTPS reverse proxy (Caddy), а `frontend` и `backend` работают внутри Docker-сети. Данные портала хранятся в Docker volume `portal-data`, а TLS-сертификаты — в `caddy-data`.

Управление production-стендом:

```bash
./prod.sh --no-build  # Запуск без пересборки
./prod.sh status      # Статус контейнеров
./prod.sh logs proxy  # Логи Caddy (или backend / frontend)
./prod.sh down        # Остановить контейнеры (данные сохраняются)
```

## Локальная разработка без Docker

```bash
# Терминал 1 — Go backend (:8080)
make dev-backend

# Терминал 2 — Next.js frontend (:3000)
cd frontend && npm install && npm run dev
```

Проверка качества кода:

```bash
make test   # go vet + go test
make lint   # next typegen + tsc + eslint
make build  # production-сборка backend + frontend
```
