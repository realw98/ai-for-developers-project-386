from datetime import datetime

from sqlalchemy import DDL, DateTime, ForeignKey, Integer, String, event
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base

# The overlap invariant lives in the database itself: a trigger aborts any
# INSERT/UPDATE whose half-open interval [start, end) intersects an existing
# booking of ANY meeting type (touching boundaries are allowed). SQLite
# serializes writers, so the check and the write happen on one serialized
# path and concurrent conflicting requests cannot both succeed. The same SQL
# is repeated in migration 0003 for databases managed by Alembic.
# The abort message lets the API layer tell a domain conflict apart from
# other integrity errors.
OVERLAP_ABORT_MESSAGE = "BOOKING_INTERVAL_CONFLICT"


def _overlap_predicate(row_filter: str) -> str:
    """Half-open overlap test used by the bookings triggers.

    ``row_filter`` lets the UPDATE trigger skip the row being changed;
    the INSERT trigger passes a no-op filter instead.
    """
    return f"""
        NEW.start >= NEW.end
        OR EXISTS (
            SELECT 1 FROM bookings AS existing
            WHERE {row_filter}
              AND NEW.start < existing.end
              AND existing.start < NEW.end
        )
    """


_INSERT_TRIGGER_SQL = f"""
    CREATE TRIGGER IF NOT EXISTS trg_bookings_no_overlap_insert
    BEFORE INSERT ON bookings
    FOR EACH ROW
    WHEN {_overlap_predicate("1 = 1")}
    BEGIN
        SELECT RAISE(ABORT, '{OVERLAP_ABORT_MESSAGE}');
    END
    """

_UPDATE_TRIGGER_SQL = f"""
    CREATE TRIGGER IF NOT EXISTS trg_bookings_no_overlap_update
    BEFORE UPDATE ON bookings
    FOR EACH ROW
    WHEN {_overlap_predicate("existing.id != OLD.id")}
    BEGIN
        SELECT RAISE(ABORT, '{OVERLAP_ABORT_MESSAGE}');
    END
    """


class Booking(Base):
    """A meeting reserved by a guest for a chosen slot.

    ``start``/``end`` are stored as naive UTC timestamps — one consistently
    orderable format for the shared owner calendar (see
    ``research/overlapping-bookings.md``); serialization to the owner's
    timezone happens at the API layer.
    """

    __tablename__ = "bookings"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    meeting_type_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("meeting_types.id"),
        nullable=False,
    )
    guest_name: Mapped[str] = mapped_column(String(120), nullable=False)
    guest_email: Mapped[str] = mapped_column(String(254), nullable=False)
    start: Mapped[datetime] = mapped_column(DateTime, nullable=False)
    end: Mapped[datetime] = mapped_column(DateTime, nullable=False)


# ``Base.metadata.create_all`` (used by tests and fresh dev databases) must
# install the same triggers as migration 0003.
event.listen(
    Booking.__table__,
    "after_create",
    DDL(_INSERT_TRIGGER_SQL),
)
event.listen(
    Booking.__table__,
    "after_create",
    DDL(_UPDATE_TRIGGER_SQL),
)
