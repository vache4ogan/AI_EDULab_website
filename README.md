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

- **Портал** — http://127.0.0.1:3010
- **Задачи и темы для студентов** — http://127.0.0.1:3010/students
- **Каталог исследований и заявки** — http://127.0.0.1:3010/students/catalog
- **Кабинет преподавателей** — http://127.0.0.1:3010/faculty. Открывается без входа по паролю.
- **API healthcheck** — http://127.0.0.1:8080/health

Compose использует переменные `EDULAB_WEBSITE_*` из `.env.example`. Если входящий прокси заменяет `X-Forwarded-For` на один адрес клиента, можно включить `EDULAB_WEBSITE_TRUST_PROXY=true`. При выключенной настройке лимиты запросов считают подключения от одного прокси общим источником.

### Данные кабинета при обновлении Compose

Статьи, обучающиеся, научные направления, задачи и закрепления хранятся в томе `portal-data` по пути `/app/data/portal-state.json`. Режим `demo` хранит исследования и заявки в памяти до перезапуска backend.

Если предыдущий Compose запускался без тома, сохраните файл из старого контейнера **до его пересоздания**. Команды ниже предполагают стандартный путь к файлу и новый пустой том.

```bash
docker compose cp backend:/app/data/portal-state.json ./portal-state.backup.json
docker compose build backend
docker compose run --rm --no-deps -u 0 --entrypoint sh \
  -v "$PWD/portal-state.backup.json:/tmp/portal-state.json:ro" backend -c \
  'test ! -e /app/data/portal-state.json &&
   cp /tmp/portal-state.json /app/data/portal-state.json &&
   chown nobody:nobody /app/data/portal-state.json &&
   chmod 600 /app/data/portal-state.json'
docker compose up --build -d
```

Резервная копия содержит персональные данные. Храните её вне Git.

## Локальная разработка (без Docker)

```bash
# Терминал 1 — Go backend (:8080)
make dev-backend

# Терминал 2 — Next.js frontend (:3000)
cd frontend && npm ci && npm run dev
```

Проверка качества кода:

```bash
make test   # go vet + go test
make lint   # next typegen + tsc + eslint
make build  # production-сборка backend + frontend
```

## Подключение Google Sheets

Бэкенд работает с закрытой таблицей в режиме production. Для этого режима задайте пароль и секрет сессии длиной от 32 символов для отдельного API исследований и заявок. Для записи бэкенд использует `valueInputOption=RAW` с экранированием формул.

1. Включите Google Sheets API. Настройте Service Account с доступом к таблице или OAuth 2.0.
2. Для Service Account укажите адрес и PEM-ключ в `EDULAB_WEBSITE_GOOGLE_SERVICE_ACCOUNT_*`. Для OAuth укажите ID, секрет клиента и refresh token в `EDULAB_WEBSITE_GOOGLE_OAUTH_*`. Refresh token можно получить через [OAuth 2.0 Playground](https://developers.google.com/oauthplayground/) со scope `https://www.googleapis.com/auth/spreadsheets`.
3. Укажите `EDULAB_WEBSITE_GOOGLE_SHEETS_SPREADSHEET_ID` и `EDULAB_WEBSITE_STORAGE_PROVIDER=google_sheets`. Включите `EDULAB_WEBSITE_GOOGLE_SHEETS_WRITE_ENABLED=true` после согласования столбцов в [маппере таблицы](backend/internal/storage/sheets_mapper.go).

> Вся работа с данными изолирована за интерфейсом `storage.Repository` (`backend/internal/storage/repository.go`), что позволяет перевести бэкенд на PostgreSQL без изменений во фронтенде и HTTP-контрактах.
