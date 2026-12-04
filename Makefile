.PHONY: install install-frontend install-backend dev dev-frontend dev-backend lint lint-frontend

FRONTEND_DIR := frontend
BACKEND_DIR := backend

install-mise:
	@echo "===> Install mise dependencies"
	mise install

install-frontend:
	@echo "===> Install frontend dependencies"
	cd $(FRONTEND_DIR) && pnpm install --frozen-lockfile

install-backend:
	@echo "===> Install backend dependencies"
	cd $(BACKEND_DIR) &&  uv sync --locked --all-groups

install: install-mise install-frontend install-backend

dev:
	@trap 'kill 0' INT TERM EXIT; \
	$(MAKE) dev-backend & \
	$(MAKE) dev-frontend & \
	wait

dev-frontend:
	@echo "===> Starting frontend development server"
	cd $(FRONTEND_DIR) && pnpm dev

dev-backend:
	@echo "===> Starting backend development server"
	cd $(BACKEND_DIR) && uv run flask --app app:create_app run --debug --host 0.0.0.0 --port 5000

build:
	@echo "===> Building frontend"
	cd $(FRONTEND_DIR) && pnpm build

test-frontend:
	@echo "===> Running frontend tests"
	cd $(FRONTEND_DIR) && pnpm test

test-backend:
	@echo "===> Running backend tests"
	cd $(BACKEND_DIR) && uv run pytest

test: test-frontend test-backend

lint-frontend:
	@echo "===> Running frontend linter"
	cd $(FRONTEND_DIR) && pnpm lint

lint-backend:
	@echo "===> Running backend linter"
	cd $(BACKEND_DIR)
#	uv run ruff check .
	@echo "Not implemented yet"

lint: lint-frontend lint-backend
