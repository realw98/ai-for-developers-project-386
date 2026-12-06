.PHONY: install install-frontend install-backend install-hooks dev dev-frontend \
	dev-backend lint lint-frontend check check-dockerfile check-agent-config \
	check-vulnerabilities check-secrets

FRONTEND_DIR := frontend
BACKEND_DIR := backend
SPEC_DIR := spec
UV_VERSION ?= 0.13.12

install-mise:
	@echo "===> Install mise dependencies"
	mise install

install-frontend:
	@echo "===> Install frontend dependencies"
	cd $(FRONTEND_DIR) && pnpm install --frozen-lockfile

install-backend:
	@echo "===> Install backend dependencies"
	cd $(BACKEND_DIR) &&  uv sync --locked --all-groups

install-spec:
	@echo "===> Install spec dependencies"
	cd $(SPEC_DIR) && pnpm install --frozen-lockfile

install: install-mise install-frontend install-backend install-spec install-hooks
	@echo "===> Installation complete"

install-hooks:
	@echo "===> Installing Git hooks"
	hk install --mise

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

build-frontend:
	@echo "===> Building frontend"
	cd $(FRONTEND_DIR) && pnpm build

build-openapi:
	@echo "===> Building OpenAPI spec"
	cd $(SPEC_DIR) && pnpm run generate

build: build-openapi build-frontend 
	@echo "===> Build complete"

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
	cd $(BACKEND_DIR) && uv run ruff check .

lint: lint-frontend lint-backend

check: lint test build check-spec check-dockerfile check-agent-config check-vulnerabilities check-secrets
	@echo "===> All checks passed"

check-dockerfile:
	@echo "===> Linting Dockerfile"
	hadolint --failure-threshold info Dockerfile

check-agent-config:
	@echo "===> Linting agent instructions"
	agnix --strict AGENTS.md

check-vulnerabilities:
	@echo "===> Scanning dependency lockfiles for vulnerabilities"
	osv-scanner scan source --lockfile=pnpm-lock.yaml --lockfile=backend/uv.lock

check-secrets:
	@echo "===> Scanning Git history for secrets"
	betterleaks git . --redact=100

check-spec:
	@echo "===> Check TypeSpec"
	cd $(SPEC_DIR) && pnpm run check


fix-lint-frontend:
	@echo "===> Fixing frontend linter issues"
	cd $(FRONTEND_DIR) && pnpm lint --fix

fix-lint-backend:
	@echo "===> Fixing backend linter issues"
	cd $(BACKEND_DIR) && uv run ruff check . --fix

fix-lint: fix-lint-frontend fix-lint-backend

migrate:
	@echo "===> Running database migrations"
	cd $(BACKEND_DIR) && uv run alembic upgrade head

build-docker:
	@echo "===> Building Docker image"
	UV_VERSION="$(UV_VERSION)" docker compose build

run-docker:
	@echo "===> Running Docker container"
	UV_VERSION="$(UV_VERSION)" docker compose up --build --remove-orphans --renew-anon-volumes
