from datetime import datetime

from sqlalchemy import DateTime, ForeignKey, Integer, String
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base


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
