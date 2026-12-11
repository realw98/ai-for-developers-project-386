#!/usr/bin/env bash
# Starts the backend for Playwright E2E runs with an isolated, freshly
# migrated SQLite database. Reused development servers on port 5000 are
# NOT isolated; stop them for a clean E2E run.
set -euo pipefail

e2e_db="${E2E_DB_PATH:-/tmp/opencode/calendar-e2e.db}"

script_dir="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
backend_dir="$(cd "$script_dir/../../backend" && pwd)"

mkdir -p "$(dirname "$e2e_db")"
rm -f "$e2e_db"

export DATABASE_URL="sqlite:///$e2e_db"

cd "$backend_dir"
uv run alembic upgrade head
exec uv run flask --app app:create_app run --host 127.0.0.1 --port 5000
