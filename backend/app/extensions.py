from flask import Flask
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker


def init_extensions(app: Flask):
    engine = create_engine(
        app.config["DATABASE_URL"],
        connect_args={"check_same_thread": False},
    )

    app.extensions["db_engine"] = engine
    app.extensions["db_session_factory"] = sessionmaker(
        bind=engine,
        autoflush=False,
        expire_on_commit=False,
    )