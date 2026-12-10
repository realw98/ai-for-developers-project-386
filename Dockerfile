# Frontend build
FROM node:24-slim AS frontend-build
WORKDIR /app

RUN corepack enable

COPY pnpm-lock.yaml pnpm-workspace.yaml ./
COPY frontend/package.json frontend/package.json

RUN pnpm install --frozen-lockfile

COPY frontend ./frontend

WORKDIR /app/frontend
RUN pnpm build

# Backend runtime
FROM python:3.14-slim AS production
WORKDIR /app/backend

ENV PYTHONDONTWRITEBYTECODE=1
ENV PYTHONUNBUFFERED=1

ARG UV_VERSION=0.13.12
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

EXPOSE 10000

CMD ["sh", "-c", \
  "uv run alembic upgrade head && \
   exec uv run gunicorn --bind 0.0.0.0:${PORT:-10000} \
   --workers 1 --threads 2 'app:create_app()'"]
