#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$ROOT_DIR"

ENV_FILE="${ENV_FILE:-.env.dev}"
PROJECT_NAME="${COMPOSE_PROJECT_NAME:-edulab-dev}"
COMPOSE_ARGS=(-p "$PROJECT_NAME" --env-file "$ENV_FILE" -f deploy/docker-compose.yml -f deploy/docker-compose.dev.yml)

usage() {
  cat <<'EOF'
Использование: ./dev.sh [команда] [флаги]

Команды:
  up [--no-build]   Собрать и запустить локальный стенд (по умолчанию)
  down              Остановить контейнеры (данные в volume сохраняются)
  restart           Перезапустить контейнеры без пересборки
  logs [сервис]     Показать логи (например: ./dev.sh logs backend)
  status            Показать статус контейнеров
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

ensure_env() {
  if [ ! -f "$ENV_FILE" ]; then
    if [ -f deploy/env/.env.dev.example ]; then
      cp deploy/env/.env.dev.example "$ENV_FILE"
      echo "Создан $ENV_FILE из deploy/env/.env.dev.example"
    else
      echo "Ошибка: не найден $ENV_FILE и шаблон deploy/env/.env.dev.example" >&2
      exit 1
    fi
  fi
}

read_env_var() {
  local key="$1"
  local fallback="$2"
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
ensure_env

case "$CMD" in
  up)
    BUILD_FLAG="--build"
    for arg in "$@"; do
      if [ "$arg" = "--no-build" ]; then
        BUILD_FLAG="--no-build"
      fi
    done

    docker compose "${COMPOSE_ARGS[@]}" up -d "$BUILD_FLAG" --wait

    BIND="$(read_env_var FRONTEND_BIND 127.0.0.1)"
    FPORT="$(read_env_var FRONTEND_PORT 3000)"
    BPORT="$(read_env_var BACKEND_PORT 8080)"
    HOST="$BIND"
    if [ "$HOST" = "0.0.0.0" ]; then
      HOST="127.0.0.1"
    fi

    echo ""
    echo "Локальный стенд запущен:"
    echo "  Главная:        http://${HOST}:${FPORT}/"
    echo "  Студентам:      http://${HOST}:${FPORT}/students"
    echo "  Преподавателям: http://${HOST}:${FPORT}/faculty"
    echo "  API health:     http://127.0.0.1:${BPORT}/health"
    echo ""
    echo "Остановить: ./dev.sh down | Логи: ./dev.sh logs"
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
