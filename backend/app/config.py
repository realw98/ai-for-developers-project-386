import os
from pathlib import Path

DB_PATH = (
    Path(__file__).resolve().parents[1]
    / "instance"
    / "app.db"
)

class Config:
    SECRET_KEY = os.getenv("SECRET_KEY", "dev-only-secret")
    DATABASE_URL = os.getenv(
        "DATABASE_URL",
        f"sqlite:///{DB_PATH}",
    )