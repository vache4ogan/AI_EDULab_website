# Научный портал лабораторий Университета Иннополис

Платформа для публикации научных исследований, статей, тем ВКР и задач лабораторий и приёма заявок от студентов Иннополиса и внешних вузов.

## Структура репозитория

```text
├── backend/              # Go HTTP API (stdlib, OAuth 2.0 Google Sheets, auth, anti-spam, tests)
├── frontend/             # Next.js 16 (App Router, TypeScript, Tailwind CSS, shadcn/ui)
├── docker-compose.yml    # Запуск всего стека одной командой
├── Makefile              # Команды для разработки, тестов и сборки
└── .github/workflows/    # CI: Go (vet + test -race + build) и Frontend (typecheck + lint + build)
```

## Быстрый запуск через Docker Compose

```bash
cp .env.example .env
docker compose up --build
```

- **Портал:** http://localhost:3000
- **Каталог студентов:** http://localhost:3000/students
- **Кабинет преподавателей:** http://localhost:3000/faculty (демо-пароль: `innopolis-faculty-demo`)
- **API healthcheck:** http://localhost:8080/health

## Локальная разработка (без Docker)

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

## Подключение Google Sheets (OAuth 2.0)

Бэкенд обращается к закрытой таблице через **OAuth 2.0 + Refresh Token** (без Service Account) и использует `valueInputOption=RAW` с экранированием формул.

1. В Google Cloud Console включите **Google Sheets API** и создайте **OAuth 2.0 Client ID** (Web application) со scope `https://www.googleapis.com/auth/spreadsheets`.
2. Получите `refresh_token` через [OAuth 2.0 Playground](https://developers.google.com/oauthplayground/) под аккаунтом с доступом к таблице.
3. Заполните в `.env` переменные `GOOGLE_OAUTH_*`, `GOOGLE_SHEETS_SPREADSHEET_ID` и установите `STORAGE_PROVIDER=google_sheets` (`GOOGLE_SHEETS_WRITE_ENABLED=true` включайте после согласования столбцов в `backend/internal/storage/sheets_mapper.go`).

> Вся работа с данными изолирована за интерфейсом `storage.Repository` (`backend/internal/storage/repository.go`), что позволяет перевести бэкенд на PostgreSQL без изменений во фронтенде и HTTP-контрактах.
