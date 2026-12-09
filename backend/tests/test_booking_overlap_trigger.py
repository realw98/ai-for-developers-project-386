"""Direct checks of the database overlap invariant.

The API computes ``end`` itself, so invalid or off-grid intervals are
unreachable through HTTP; these tests exercise the trigger on its own
seam, as recommended by ``research/overlapping-bookings.md`` — a real
file-backed SQLite database with independent sessions.
"""

from datetime import datetime

import pytest
from sqlalchemy import create_engine
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import sessionmaker

from app.models import Booking, MeetingType
from app.models.base import Base
from app.models.booking import OVERLAP_ABORT_MESSAGE


@pytest.fixture
def session(tmp_path):
    engine = create_engine(f"sqlite:///{tmp_path / 'triggers.db'}")
    Base.metadata.create_all(engine)
    factory = sessionmaker(bind=engine, autoflush=False, expire_on_commit=False)

    with factory() as current:
        current.add(
            MeetingType(
                name="Звонок",
                name_key="звонок",
                description="Короткий звонок",
                duration_minutes=30,
                status="active",
            )
        )
        current.commit()
        yield current

    engine.dispose()


def at(hour: int, minute: int = 0) -> datetime:
    return datetime(2026, 6, 11, hour, minute)


def insert(session, start, end) -> Booking:
    booking = Booking(
        meeting_type_id=1,
        guest_name="Гость",
        guest_email="guest@example.com",
        start=start,
        end=end,
    )
    session.add(booking)
    session.commit()
    return booking


def assert_conflict(session, start, end):
    with pytest.raises(IntegrityError) as excinfo:
        insert(session, start, end)
    session.rollback()
    assert OVERLAP_ABORT_MESSAGE in str(excinfo.value.orig)


class TestOverlapTrigger:
    def test_accepts_adjacent_intervals(self, session):
        insert(session, at(10), at(11))
        insert(session, at(11), at(12))
        insert(session, at(9), at(10))

    def test_rejects_same_start(self, session):
        insert(session, at(10), at(11))
        assert_conflict(session, at(10), at(10, 30))

    def test_rejects_partial_overlap(self, session):
        insert(session, at(10), at(11))
        assert_conflict(session, at(10, 30), at(11, 30))

    def test_rejects_nested_interval(self, session):
        insert(session, at(10), at(11))
        assert_conflict(session, at(10, 15), at(10, 45))

    def test_rejects_backwards_interval(self, session):
        assert_conflict(session, at(11), at(10))

    def test_allows_updating_own_fields(self, session):
        booking = insert(session, at(10), at(11))

        booking.guest_name = "Другое имя"
        session.commit()

    def test_rejects_update_into_conflict(self, session):
        insert(session, at(10), at(11))
        mover = insert(session, at(12), at(13))

        mover.start = at(10, 30)
        mover.end = at(11, 30)
        with pytest.raises(IntegrityError) as excinfo:
            session.commit()
        session.rollback()
        assert OVERLAP_ABORT_MESSAGE in str(excinfo.value.orig)
