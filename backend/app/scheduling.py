"""Booking window and slot grid for the owner's calendar.

The owner's timezone in this MVP is the server's configured IANA timezone:
the ``TZ`` environment variable wins, then the system's ``/etc/localtime``
link, with UTC as the last resort. Working hours are weekdays 09:00–18:00
in that timezone, and the booking window covers 14 calendar days starting
tomorrow and ending ``today + 14`` inclusive.
"""

import os
from collections.abc import Iterator, Sequence
from dataclasses import dataclass
from datetime import date, datetime, time, timedelta
from pathlib import Path
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

WORK_DAY_START = time(9, 0)
WORK_DAY_END = time(18, 0)
WINDOW_LENGTH_DAYS = 14

_LOCALTIME_LINK = Path("/etc/localtime")
_TIMEZONE_FILE = Path("/etc/timezone")
_ZONEINFO_ROOT = Path("/usr/share/zoneinfo")


@dataclass(frozen=True)
class BookingWindow:
    """Booking window derived from "today" in the owner's timezone.

    ``selectable_dates`` are the weekdays of the window; they stay
    selectable regardless of slot availability.
    """

    start_date: date
    end_date: date
    selectable_dates: tuple[date, ...]


def get_calendar_zone() -> ZoneInfo:
    """Resolve the owner's IANA timezone from the server configuration."""
    for name in _zone_name_candidates():
        try:
            return ZoneInfo(name)
        except (ZoneInfoNotFoundError, ValueError):
            continue
    return ZoneInfo("UTC")


def _zone_name_candidates() -> Iterator[str]:
    tz_env = os.environ.get("TZ", "").strip()
    if tz_env:
        yield tz_env.removeprefix(":")
    try:
        yield str(_LOCALTIME_LINK.resolve().relative_to(_ZONEINFO_ROOT))
    except (OSError, ValueError):
        pass
    try:
        yield _TIMEZONE_FILE.read_text(encoding="utf-8").strip()
    except OSError:
        pass


def local_today(zone: ZoneInfo) -> date:
    """Current calendar date in the owner's timezone."""
    return datetime.now(zone).date()


def build_booking_window(today: date) -> BookingWindow:
    """Build the window from tomorrow to ``today + 14`` inclusive."""
    start_date = today + timedelta(days=1)
    end_date = today + timedelta(days=WINDOW_LENGTH_DAYS)
    selectable_dates = tuple(
        day for day in _iter_dates(start_date, end_date) if day.weekday() < 5
    )
    return BookingWindow(start_date, end_date, selectable_dates)


def _iter_dates(start: date, end: date) -> Iterator[date]:
    current = start
    while current <= end:
        yield current
        current += timedelta(days=1)


def work_slots(day: date, duration_minutes: int, zone: ZoneInfo) -> list[tuple[datetime, datetime]]:
    """Slot grid of one working day in the owner's timezone.

    Slot starts go from 09:00 with a fixed step equal to the meeting
    duration; a slot exists only when it ends by 18:00. Timestamps are
    aware and carry the owner's UTC offset, resolved per slot.
    """
    step = timedelta(minutes=duration_minutes)
    first_start = datetime.combine(day, WORK_DAY_START)
    day_end = datetime.combine(day, WORK_DAY_END)

    slots: list[tuple[datetime, datetime]] = []
    start = first_start
    while start + step <= day_end:
        end = start + step
        slots.append((start.replace(tzinfo=zone), end.replace(tzinfo=zone)))
        start = end
    return slots


def overlaps_any(
    slot: tuple[datetime, datetime],
    booked: Sequence[tuple[datetime, datetime]],
) -> bool:
    """Half-open overlap test: touching boundaries do not conflict."""
    start, end = slot
    return any(start < booked_end and booked_start < end for booked_start, booked_end in booked)
