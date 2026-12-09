.PHONY: up down logs dev-backend dev-frontend test lint build

up:
	docker compose up --build -d

down:
	docker compose down

logs:
	docker compose logs -f

dev-backend:
	cd backend && go run ./cmd/server

dev-frontend:
	cd frontend && npm run dev

test:
	cd backend && go vet ./... && go test -v ./...

lint:
	cd frontend && npx next typegen && npx tsc --noEmit && npm run lint

build:
	cd backend && go build -o /tmp/iu-backend ./cmd/server && rm -f /tmp/iu-backend
	cd frontend && npm run build
