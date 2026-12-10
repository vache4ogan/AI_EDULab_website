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
