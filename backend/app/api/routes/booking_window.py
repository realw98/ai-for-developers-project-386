from flask import Blueprint, jsonify

from app.generated.models import BookingWindow as BookingWindowBody
from app.scheduling import build_booking_window, get_calendar_zone, local_today

booking_window_bp = Blueprint("booking_window", __name__)


@booking_window_bp.get("/booking-window")
def get_booking_window():
    """Booking window and selectable weekdays in the owner's timezone."""
    zone = get_calendar_zone()
    window = build_booking_window(local_today(zone))

    body = BookingWindowBody(
        timeZone=zone.key,
        startDate=window.start_date,
        endDate=window.end_date,
        selectableDates=list(window.selectable_dates),
    )
    return jsonify(body.model_dump(mode="json")), 200
