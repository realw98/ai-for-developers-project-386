from sqlalchemy import Index, Integer, String, Text, text
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base


class MeetingType(Base):
    """A publishable meeting offer: name, description and duration.

    ``name_key`` keeps the lower-cased name (SQLite ``lower()`` is
    ASCII-only, so the case folding happens in Python) and backs the
    partial unique index over active names.
    """

    __tablename__ = "meeting_types"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    name: Mapped[str] = mapped_column(String(120), nullable=False)
    name_key: Mapped[str] = mapped_column(String(120), nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=False)
    duration_minutes: Mapped[int] = mapped_column(Integer, nullable=False)
    status: Mapped[str] = mapped_column(
        String(16),
        nullable=False,
        default="active",
        server_default=text("'active'"),
    )

    __table_args__ = (
        Index(
            "uq_meeting_types_active_name_key",
            "name_key",
            unique=True,
            sqlite_where=text("status = 'active'"),
        ),
    )
