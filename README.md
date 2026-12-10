# Научный портал лаборатории Университета Иннополис

Платформа для внутренней работы преподавателей (планируемые статьи, магистранты и аспиранты, направления исследований, задачи для студентов) и выбора задач/тем студентами («Делать» и «Исследовать»).

## Структура репозитория

```text
├── backend/        # Go HTTP API (JSON-хранилище, Google Sheets, тесты)
├── frontend/       # Next.js 16 (App Router, TypeScript, Tailwind CSS)
├── deploy/         # Docker Compose (base/dev/prod), Caddyfile и шаблоны .env
├── dev.sh          # Локальный запуск и управление
├── prod.sh         # Production-запуск с HTTPS (Caddy)
└── .github/        # CI (Go + Frontend)
```

## Локальный запуск (dev)

```bash
./dev.sh
```

При первом запуске скрипт сам создаст `.env.dev` из `deploy/env/.env.dev.example`, соберёт образы и поднимет стенд:

- **Главная:** http://127.0.0.1:3000/
- **Студентам («Делать» и «Исследовать»):** http://127.0.0.1:3000/students
- **Преподавателям:** http://127.0.0.1:3000/faculty
- **API healthcheck:** http://127.0.0.1:8080/health

Команды: `./dev.sh --no-build`, `./dev.sh logs`, `./dev.sh status`, `./dev.sh down`.

## Production-запуск (prod)

```bash
cp deploy/env/.env.prod.example .env.prod
# Укажите SITE_ADDRESS (и CADDYFILE=Caddyfile.internal для внутренней сети без DNS)
./prod.sh check
./prod.sh
```

Команды: `./prod.sh --no-build`, `./prod.sh status`, `./prod.sh logs proxy`, `./prod.sh down`.


## Подключение Google Sheets

В `.env.prod` задайте `STORAGE_PROVIDER=google_sheets`, `GOOGLE_SHEETS_WRITE_ENABLED=true`, `FACULTY_ACCESS_PASSWORD` и `SESSION_SECRET` (минимум 32 символа). Передайте однострочный JSON ключа в `GOOGLE_SERVICE_ACCOUNT_JSON` или заполните `GOOGLE_SERVICE_ACCOUNT_EMAIL` и `GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY`. При запуске Go напрямую можно передать путь к JSON в `GOOGLE_APPLICATION_CREDENTIALS`. Для текущих трёх книг ID заданы по умолчанию.

Для отдельного комплекта таблиц укажите `GOOGLE_SHEETS_SPREADSHEET_ID`, `GOOGLE_SHEETS_TASKS_ID` и `GOOGLE_SHEETS_TOPICS_ID` и подготовьте вкладки перед запуском.

```bash
docker compose --env-file .env.prod -f deploy/docker-compose.yml run --rm --build backend -init-sheets
```

- «Делать» читает `DEV MVP` и «Задачи с лендинга». Форма преподавателя пишет задачи в «Задачи с лендинга». `DEV MVP` используется только для чтения.
- «Исследовать» читает «Темы (копия)». Выбор задачи и выбор темы записываются в «Направления исследований» с одним из двух ID. Повторная заявка того же студента обновляет ту же строку.
- Формы статей и магистрантов пишут на «Статьи» и «Магистранты, Аспиранты». Отдельная форма преподавателя о его научном направлении сохраняется в локальном хранилище портала.

Запускайте один пишущий экземпляр бэкенда на комплект Google Sheets. Старые установки на OAuth продолжают использовать заданные диапазоны `Research` и `Applications`.

## Веб-приложение Google Apps Script

Сборка использует интерфейс из `frontend/src`, функции из `deploy/apps-script/src` и Google Sheets для каталога и форм. Портал открывается после входа в аккаунт Google. Для операций с таблицами он использует сервисный аккаунт.

```bash
npm --prefix frontend ci
npm --prefix frontend run build:apps-script
node --test deploy/apps-script/smoke.test.mjs
```

Команда сборки создаёт `deploy/apps-script/build`. Для обновления опубликованного портала укажите `scriptId` и `"rootDir": "build"` в локальном `deploy/apps-script/.clasp.json`. Проверьте проект и ID текущего развёртывания перед обновлением.

```bash
cd deploy/apps-script
npx --yes @google/clasp@3 login
npx --yes @google/clasp@3 list-deployments
npx --yes @google/clasp@3 push --force
npx --yes @google/clasp@3 redeploy ID_РАЗВЁРТЫВАНИЯ --description "Lab Web — Google Apps Script"
```

При первом запуске после публикации или изменения разрешений откройте ссылку под аккаунтом публикации и подтвердите доступ в Google.

В свойствах скрипта добавьте `GOOGLE_SERVICE_ACCOUNT_JSON` с JSON-ключом бота. Боту нужны права редактора трёх книг, а в его проекте Google Cloud должен быть включён Google Sheets API. Для работы с другими книгами задайте ID в свойствах скрипта `GOOGLE_SHEETS_SPREADSHEET_ID`, `GOOGLE_SHEETS_TASKS_ID` и `GOOGLE_SHEETS_TOPICS_ID`. Новые направления преподавателей сохраняются на вкладке «Направления преподавателей». Портал создаёт её при первой отправке формы.
