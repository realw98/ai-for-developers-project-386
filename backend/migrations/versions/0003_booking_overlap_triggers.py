"""add booking overlap triggers

Revision ID: 0003
Revises: 0002
Create Date: 2026-12-10

"""
from collections.abc import Sequence

from alembic import op

# revision identifiers, used by Alembic.
revision: str = "0003"
down_revision: str | Sequence[str] | None = "0002"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

# Mirrors the DDL attached to ``Booking`` in ``app/models/booking.py``:
# reject any interval that is empty/backwards or overlaps an existing
# booking of any meeting type; half-open semantics, so touching
# boundaries stay allowed. On UPDATE the changed row is excluded from
# the overlap search.
INSERT_TRIGGER = """
    CREATE TRIGGER IF NOT EXISTS trg_bookings_no_overlap_insert
    BEFORE INSERT ON bookings
    FOR EACH ROW
    WHEN
        NEW.start >= NEW.end
        OR EXISTS (
            SELECT 1 FROM bookings AS existing
            WHERE 1 = 1
              AND NEW.start < existing.end
              AND existing.start < NEW.end
        )
    BEGIN
        SELECT RAISE(ABORT, 'BOOKING_INTERVAL_CONFLICT');
    END
"""

UPDATE_TRIGGER = """
    CREATE TRIGGER IF NOT EXISTS trg_bookings_no_overlap_update
    BEFORE UPDATE ON bookings
    FOR EACH ROW
    WHEN
        NEW.start >= NEW.end
        OR EXISTS (
            SELECT 1 FROM bookings AS existing
            WHERE existing.id != OLD.id
              AND NEW.start < existing.end
              AND existing.start < NEW.end
        )
    BEGIN
        SELECT RAISE(ABORT, 'BOOKING_INTERVAL_CONFLICT');
    END
"""


def upgrade() -> None:
    """Enforce the booking overlap invariant in the database."""
    op.execute(INSERT_TRIGGER)
    op.execute(UPDATE_TRIGGER)


def downgrade() -> None:
    """Remove the booking overlap triggers."""
    op.execute("DROP TRIGGER IF EXISTS trg_bookings_no_overlap_insert")
    op.execute("DROP TRIGGER IF EXISTS trg_bookings_no_overlap_update")
