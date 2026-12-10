#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$ROOT_DIR"

ENV_FILE="${ENV_FILE:-.env.prod}"
PROJECT_NAME="${COMPOSE_PROJECT_NAME:-edulab-prod}"
COMPOSE_ARGS=(-p "$PROJECT_NAME" --env-file "$ENV_FILE" -f deploy/docker-compose.yml -f deploy/docker-compose.prod.yml)

usage() {
  cat <<'EOF'
Использование: ./prod.sh [команда] [флаги]

Команды:
  up [--no-build]   Собрать и запустить production-стенд с HTTPS (Caddy)
  down              Остановить контейнеры (данные и TLS-сертификаты в volumes сохраняются)
  restart           Перезапустить контейнеры без пересборки
  logs [сервис]     Показать логи (например: ./prod.sh logs proxy)
  status            Показать статус контейнеров
  check             Проверить конфигурацию Compose и обязательные переменные .env.prod
  help              Показать эту справку
EOF
}

require_docker() {
  if ! command -v docker >/dev/null 2>&1; then
    echo "Ошибка: Docker не установлен или недоступен в PATH." >&2
    exit 1
  fi
  if ! docker compose version >/dev/null 2>&1; then
    echo "Ошибка: плагин 'docker compose' не найден." >&2
    exit 1
  fi
}

read_env_var() {
  local key="$1"
  local fallback="${2:-}"
  local val
  val="$(grep -E "^${key}=" "$ENV_FILE" | tail -n 1 | cut -d= -f2- | tr -d '\r' || true)"
  val="${val%\"}"
  val="${val#\"}"
  val="${val%\'}"
  val="${val#\'}"
  if [ -n "$val" ]; then
    printf '%s' "$val"
  else
    printf '%s' "$fallback"
  fi
}

validate_env() {
  if [ ! -f "$ENV_FILE" ]; then
    echo "Ошибка: файл $ENV_FILE не найден." >&2
    echo "Создайте его перед запуском: cp deploy/env/.env.prod.example $ENV_FILE" >&2
    exit 1
  fi

  local site_addr caddyfile storage_provider sheet_id sa_email sa_key oauth_id oauth_secret oauth_refresh
  site_addr="$(read_env_var SITE_ADDRESS)"
  if [ -z "$site_addr" ]; then
    echo "Ошибка: в $ENV_FILE не задана переменная SITE_ADDRESS." >&2
    exit 1
  fi
  caddyfile="$(read_env_var CADDYFILE Caddyfile)"
  if [ ! -f "deploy/caddy/$caddyfile" ]; then
    echo "Ошибка: файл Caddyfile 'deploy/caddy/$caddyfile' не найден." >&2
    exit 1
  fi

  storage_provider="$(read_env_var STORAGE_PROVIDER demo)"
  if [ "$storage_provider" = "google_sheets" ]; then
    sa_json="$(read_env_var GOOGLE_SERVICE_ACCOUNT_JSON)"
    sa_email="$(read_env_var GOOGLE_SERVICE_ACCOUNT_EMAIL)"
    sa_key="$(read_env_var GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY)"
    oauth_id="$(read_env_var GOOGLE_OAUTH_CLIENT_ID)"
    oauth_secret="$(read_env_var GOOGLE_OAUTH_CLIENT_SECRET)"
    oauth_refresh="$(read_env_var GOOGLE_OAUTH_REFRESH_TOKEN)"

    faculty_password="$(read_env_var FACULTY_ACCESS_PASSWORD)"
    session_secret="$(read_env_var SESSION_SECRET)"
    if [ -z "$faculty_password" ] || [ "${#session_secret}" -lt 32 ]; then
      echo "Ошибка: для Google Sheets задайте FACULTY_ACCESS_PASSWORD и SESSION_SECRET длиной от 32 символов." >&2
      exit 1
    fi
    if [ -z "$sa_json" ] && { [ -z "$sa_email" ] || [ -z "$sa_key" ]; }; then
      if [ -z "$(read_env_var GOOGLE_SHEETS_SPREADSHEET_ID)" ]; then
        echo "Ошибка: для OAuth укажите GOOGLE_SHEETS_SPREADSHEET_ID." >&2
        exit 1
      fi
      if [ -z "$oauth_id" ] || [ -z "$oauth_secret" ] || [ -z "$oauth_refresh" ]; then
        echo "Ошибка: при STORAGE_PROVIDER=google_sheets укажите Google Service Account или OAuth 2.0." >&2
        exit 1
      fi
    fi
  fi
}

CMD="${1:-up}"
if [ "$CMD" = "--no-build" ]; then
  CMD="up"
else
  shift || true
fi

case "$CMD" in
  -h|--help|help)
    usage
    exit 0
    ;;
esac

require_docker
validate_env

case "$CMD" in
  check)
    docker compose "${COMPOSE_ARGS[@]}" config --quiet
    echo "Конфигурация $ENV_FILE и Docker Compose валидна."
    ;;
  up)
    BUILD_FLAG="--build"
    for arg in "$@"; do
      if [ "$arg" = "--no-build" ]; then
        BUILD_FLAG="--no-build"
      fi
    done

    docker compose "${COMPOSE_ARGS[@]}" up -d "$BUILD_FLAG" --wait

    SITE="$(read_env_var SITE_ADDRESS)"
    HTTPS_PORT="$(read_env_var PROXY_HTTPS_PORT 443)"
    echo ""
    echo "Production-стенд запущен:"
    if [ "$HTTPS_PORT" = "443" ]; then
      echo "  Адрес: https://${SITE}"
    else
      echo "  Адрес: https://${SITE}:${HTTPS_PORT}"
    fi
    echo "  Статус: ./prod.sh status | Логи: ./prod.sh logs"
    ;;
  down)
    docker compose "${COMPOSE_ARGS[@]}" down
    ;;
  restart)
    docker compose "${COMPOSE_ARGS[@]}" restart "$@"
    ;;
  logs)
    docker compose "${COMPOSE_ARGS[@]}" logs -f --tail=100 "$@"
    ;;
  status|ps)
    docker compose "${COMPOSE_ARGS[@]}" ps
    ;;
  *)
    echo "Неизвестная команда: $CMD" >&2
    usage >&2
    exit 1
    ;;
esac
