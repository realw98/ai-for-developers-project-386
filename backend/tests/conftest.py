import pytest

from app import create_app
from app.models.base import Base


@pytest.fixture
def app(tmp_path):
    db_path = tmp_path / "test.db"

    app = create_app({
        "TESTING": True,
        "DATABASE_URL": f"sqlite:///{db_path}",
    })

    Base.metadata.create_all(app.extensions["db_engine"])

    yield app

    engine = app.extensions["db_engine"]
    engine.dispose()


@pytest.fixture
def client(app):
    return app.test_client()


@pytest.fixture
def db_session(app):
    session_factory = app.extensions["db_session_factory"]

    with session_factory() as session:
        yield session
        session.rollback()
