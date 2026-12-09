from flask import Flask
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

# How long a SQLite connection waits for a competing writer before giving
# up with SQLITE_BUSY; the booking endpoint retries a few times on top of
# this and finally reports 503.
BUSY_TIMEOUT_SECONDS = 5


def init_extensions(app: Flask):
    engine = create_engine(
        app.config["DATABASE_URL"],
        connect_args={
            "check_same_thread": False,
            "timeout": app.config.get("DATABASE_BUSY_TIMEOUT_SECONDS", BUSY_TIMEOUT_SECONDS),
        },
    )

    app.extensions["db_engine"] = engine
    app.extensions["db_session_factory"] = sessionmaker(
        bind=engine,
        autoflush=False,
        expire_on_commit=False,
    )