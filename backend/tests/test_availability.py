from datetime import UTC, date, datetime, time, timedelta
from zoneinfo import ZoneInfo

from app.models import Booking, MeetingType

FORMAT_MESSAGE = "Некорректная дата: используйте формат YYYY-MM-DD."
OUT_OF_WINDOW_MESSAGE = "Выберите будний день внутри окна записи."
NOT_FOUND_MESSAGE = "Тип встречи не найден или удалён."


def seed_type(session, **overrides):
    values = {
        "name": "Звонок",
        "name_key": "звонок",
        "description": "Короткий звонок",
        "duration_minutes": 60,
        "status": "active",
    }
    values.update(overrides)
    meeting_type = MeetingType(**values)
    session.add(meeting_type)
    session.commit()
    return meeting_type


def seed_booking(session, meeting_type_id, start_utc, end_utc):
    booking = Booking(
        meeting_type_id=meeting_type_id,
        guest_name="Гость",
        guest_email="guest@example.com",
        start=start_utc,
        end=end_utc,
    )
    session.add(booking)
    session.commit()
    return booking


def selectable_date(client, index=0):
    response = client.get("/api/booking-window")
    assert response.status_code == 200
    return date.fromisoformat(response.json["selectableDates"][index])


def weekend_in_window(client):
    response = client.get("/api/booking-window")
    body = response.json
    start = date.fromisoformat(body["startDate"])
    end = date.fromisoformat(body["endDate"])
    current = start
    while current <= end:
        if current.weekday() >= 5:
            return current
        current += timedelta(days=1)
    raise AssertionError("Window must contain a weekend date")


def to_naive_utc(local_wall_time: datetime, zone: ZoneInfo) -> datetime:
    return local_wall_time.replace(tzinfo=zone).astimezone(UTC).replace(tzinfo=None)


def expected_grid(day: date, duration_minutes: int, zone: ZoneInfo):
    step = timedelta(minutes=duration_minutes)
    slots = []
    start = datetime.combine(day, time(9, 0))
    day_end = datetime.combine(day, time(18, 0))
    while start + step <= day_end:
        slots.append(
            {
                "start": start.replace(tzinfo=zone).isoformat(),
                "end": (start + step).replace(tzinfo=zone).isoformat(),
            }
        )
        start += step
    return slots


def normalize_slot_timestamps(slots: list[dict[str, str]]) -> list[tuple[str, str]]:
    return [
        (
            datetime.fromisoformat(slot["start"]).isoformat(),
            datetime.fromisoformat(slot["end"]).isoformat(),
        )
        for slot in slots
    ]


def availability(client, meeting_type_id, day):
    return client.get(f"/api/meeting-types/{meeting_type_id}/availability?date={day.isoformat()}")


class TestGetMeetingTypeAvailability:
    def test_returns_slot_grid_sorted_by_start(self, client, db_session):
        meeting_type = seed_type(db_session, duration_minutes=60)
        day = selectable_date(client)

        response = availability(client, meeting_type.id, day)

        assert response.status_code == 200
        body = response.json
        zone = ZoneInfo(body["timeZone"])
        assert body["date"] == day.isoformat()
        assert normalize_slot_timestamps(body["slots"]) == normalize_slot_timestamps(
            expected_grid(day, 60, zone)
        )
        assert len(body["slots"]) == 9

    def test_long_duration_stops_before_six_pm(self, client, db_session):
        meeting_type = seed_type(db_session, name="Мастер-класс", name_key="мастер-класс", duration_minutes=240)
        day = selectable_date(client)

        response = availability(client, meeting_type.id, day)

        assert response.status_code == 200
        body = response.json
        zone = ZoneInfo(body["timeZone"])
        assert normalize_slot_timestamps(body["slots"]) == normalize_slot_timestamps(
            expected_grid(day, 240, zone)
        )
        assert len(body["slots"]) == 2
        assert "T17:00:00" in body["slots"][-1]["end"]

    def test_empty_slots_when_day_fully_booked(self, client, db_session):
        meeting_type = seed_type(db_session)
        day = selectable_date(client)
        response = availability(client, meeting_type.id, day)
        zone = ZoneInfo(response.json["timeZone"])

        seed_booking(
            db_session,
            meeting_type.id,
            to_naive_utc(datetime.combine(day, time(8, 0)), zone),
            to_naive_utc(datetime.combine(day, time(19, 0)), zone),
        )

        response = availability(client, meeting_type.id, day)

        assert response.status_code == 200
        assert response.json["slots"] == []

    def test_excludes_slots_overlapping_booking_of_any_type(self, client, db_session):
        meeting_type = seed_type(db_session)
        other_type = seed_type(db_session, name="Другой", name_key="другой")
        day = selectable_date(client)
        response = availability(client, meeting_type.id, day)
        zone = ZoneInfo(response.json["timeZone"])

        seed_booking(
            db_session,
            other_type.id,
            to_naive_utc(datetime.combine(day, time(10, 0)), zone),
            to_naive_utc(datetime.combine(day, time(10, 45)), zone),
        )

        response = availability(client, meeting_type.id, day)

        assert response.status_code == 200
        slots = response.json["slots"]
        assert all("T10:00:00" not in slot["start"] for slot in slots)
        assert any("T09:00:00" in slot["start"] for slot in slots)
        assert any("T11:00:00" in slot["start"] for slot in slots)

    def test_touching_booking_boundaries_do_not_block_slots(self, client, db_session):
        meeting_type = seed_type(db_session)
        day = selectable_date(client)
        response = availability(client, meeting_type.id, day)
        zone = ZoneInfo(response.json["timeZone"])

        seed_booking(
            db_session,
            meeting_type.id,
            to_naive_utc(datetime.combine(day, time(10, 0)), zone),
            to_naive_utc(datetime.combine(day, time(11, 0)), zone),
        )

        response = availability(client, meeting_type.id, day)

        assert response.status_code == 200
        slots = response.json["slots"]
        assert any("T09:00:00" in slot["start"] for slot in slots)
        assert any("T11:00:00" in slot["start"] for slot in slots)
        assert all("T10:00:00" not in slot["start"] for slot in slots)

    def test_bookings_of_other_dates_do_not_block_slots(self, client, db_session):
        meeting_type = seed_type(db_session)
        day = selectable_date(client, index=0)
        other_day = selectable_date(client, index=1)
        response = availability(client, meeting_type.id, day)
        zone = ZoneInfo(response.json["timeZone"])
        baseline = len(response.json["slots"])

        seed_booking(
            db_session,
            meeting_type.id,
            to_naive_utc(datetime.combine(other_day, time(10, 0)), zone),
            to_naive_utc(datetime.combine(other_day, time(11, 0)), zone),
        )

        response = availability(client, meeting_type.id, day)

        assert response.status_code == 200
        assert len(response.json["slots"]) == baseline

    def test_missing_date_returns_field_error(self, client, db_session):
        meeting_type = seed_type(db_session)

        response = client.get(f"/api/meeting-types/{meeting_type.id}/availability")

        assert response.status_code == 400
        assert response.json["code"] == "VALIDATION_ERROR"
        assert response.json["fieldErrors"] == [{"field": "date", "message": FORMAT_MESSAGE}]

    def test_malformed_date_returns_field_error(self, client, db_session):
        meeting_type = seed_type(db_session)

        response = client.get(f"/api/meeting-types/{meeting_type.id}/availability?date=11.12.2026")

        assert response.status_code == 400
        assert response.json["fieldErrors"] == [{"field": "date", "message": FORMAT_MESSAGE}]

    def test_impossible_date_returns_field_error(self, client, db_session):
        meeting_type = seed_type(db_session)

        response = client.get(f"/api/meeting-types/{meeting_type.id}/availability?date=2026-13-45")

        assert response.status_code == 400
        assert response.json["fieldErrors"] == [{"field": "date", "message": FORMAT_MESSAGE}]

    def test_weekend_date_returns_field_error(self, client, db_session):
        meeting_type = seed_type(db_session)

        response = availability(client, meeting_type.id, weekend_in_window(client))

        assert response.status_code == 400
        assert response.json["fieldErrors"] == [{"field": "date", "message": OUT_OF_WINDOW_MESSAGE}]

    def test_date_outside_window_returns_field_error(self, client, db_session):
        meeting_type = seed_type(db_session)
        window = client.get("/api/booking-window").json
        before_window = date.fromisoformat(window["startDate"]) - timedelta(days=1)
        after_window = date.fromisoformat(window["endDate"]) + timedelta(days=1)

        for day in (before_window, after_window):
            response = availability(client, meeting_type.id, day)
            assert response.status_code == 400
            assert response.json["fieldErrors"] == [{"field": "date", "message": OUT_OF_WINDOW_MESSAGE}]

    def test_unknown_type_returns_not_found(self, client, db_session):
        day = selectable_date(client)

        response = availability(client, 999, day)

        assert response.status_code == 404
        assert response.json == {
            "code": "MEETING_TYPE_NOT_FOUND",
            "message": NOT_FOUND_MESSAGE,
        }

    def test_removed_type_returns_not_found(self, client, db_session):
        meeting_type = seed_type(db_session, status="removed")
        day = selectable_date(client)

        response = availability(client, meeting_type.id, day)

        assert response.status_code == 404
        assert response.json["code"] == "MEETING_TYPE_NOT_FOUND"
