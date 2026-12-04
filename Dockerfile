# Frontend build
FROM node:24-slim AS frontend-build
WORKDIR /app

RUN corepack enable

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY frontend/package.json frontend/package.json
COPY spec/package.json spec/package.json

RUN pnpm install --frozen-lockfile

COPY frontend ./frontend
COPY spec ./spec

RUN pnpm --filter frontend build

# Backend runtime
FROM python:3.13-slim AS production
WORKDIR /app/backend

ENV PYTHONDONTWRITEBYTECODE=1
ENV PYTHONUNBUFFERED=1

ARG UV_VERSION
RUN pip install --no-cache-dir "uv==${UV_VERSION}"

COPY backend/pyproject.toml backend/uv.lock ./
RUN uv sync --frozen --no-dev --no-install-project

COPY backend/ ./
RUN uv sync --frozen --no-dev

COPY --from=frontend-build \
  /app/frontend/dist \
  /app/frontend/dist

RUN mkdir -p /data

ENV DATABASE_URL=sqlite:////data/app.db

EXPOSE 8000

CMD ["sh", "-c", \
  "uv run alembic upgrade head && \
   uv run gunicorn --bind 0.0.0.0:8000 \
   --workers 1 --threads 2 'app:create_app()'"]