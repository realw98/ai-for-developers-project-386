import re
from datetime import UTC, date, datetime, time, timedelta

from flask import Blueprint, current_app, jsonify, request
from sqlalchemy import select

from app.generated.models import (
    AvailableSlot,
    FieldError,
    MeetingTypeAvailability,
    MeetingTypeNotFoundError,
    MeetingTypeValidationError,
)
from app.models import Booking, MeetingType
from app.scheduling import (
    build_booking_window,
    get_calendar_zone,
    local_today,
    overlaps_any,
    work_slots,
)

availability_bp = Blueprint("availability", __name__)

VALIDATION_MESSAGE = "Проверьте корректность выбора даты."
NOT_FOUND_MESSAGE = "Тип встречи не найден или удалён."
DATE_FORMAT_MESSAGE = "Некорректная дата: используйте формат YYYY-MM-DD."
OUT_OF_WINDOW_MESSAGE = "Выберите будний день внутри окна записи."

DATE_PATTERN = re.compile(r"\d{4}-\d{2}-\d{2}")


@availability_bp.get("/meeting-types/<int:id>/availability")
def get_availability(id: int):
    """Available slots of one date, excluding overlaps with any booking."""
    raw_date = request.args.get("date")
    if raw_date is None or DATE_PATTERN.fullmatch(raw_date) is None:
        return _date_validation_error(DATE_FORMAT_MESSAGE)

    try:
        selected = date.fromisoformat(raw_date)
    except ValueError:
        return _date_validation_error(DATE_FORMAT_MESSAGE)

    zone = get_calendar_zone()
    window = build_booking_window(local_today(zone))
    if selected not in window.selectable_dates:
        return _date_validation_error(OUT_OF_WINDOW_MESSAGE)

    session_factory = current_app.extensions["db_session_factory"]
    with session_factory() as session:
        meeting_type = session.get(MeetingType, id)
        if meeting_type is None or meeting_type.status != "active":
            return _not_found_response()

        slots = work_slots(selected, meeting_type.duration_minutes, zone)
        booked = _booked_intervals(session, selected, zone)
        available = [slot for slot in slots if not overlaps_any(slot, booked)]

    body = MeetingTypeAvailability(
        date=selected,
        timeZone=zone.key,
        slots=[AvailableSlot(start=start, end=end) for start, end in available],
    )
    return jsonify(body.model_dump(mode="json")), 200


def _booked_intervals(session, day: date, zone) -> list[tuple[datetime, datetime]]:
    """Bookings overlapping the local day, as aware UTC interval bounds.

    The SQL range is a prefilter only; the half-open overlap test itself
    runs on the full slot list.
    """
    day_start_utc = (
        datetime.combine(day, time.min).replace(tzinfo=zone).astimezone(UTC)
    )
    day_end_utc = day_start_utc + timedelta(days=1)
    rows = session.execute(
        select(Booking.start, Booking.end).where(
            Booking.start < day_end_utc.replace(tzinfo=None),
            Booking.end > day_start_utc.replace(tzinfo=None),
        )
    ).all()
    return [
        (start.replace(tzinfo=UTC), end.replace(tzinfo=UTC))
        for start, end in rows
    ]


def _date_validation_error(message: str):
    body = MeetingTypeValidationError(
        code="VALIDATION_ERROR",
        message=VALIDATION_MESSAGE,
        fieldErrors=[FieldError(field="date", message=message)],
    )
    return jsonify(body.model_dump(mode="json")), 400


def _not_found_response():
    body = MeetingTypeNotFoundError(
        code="MEETING_TYPE_NOT_FOUND",
        message=NOT_FOUND_MESSAGE,
    )
    return jsonify(body.model_dump(mode="json")), 404
