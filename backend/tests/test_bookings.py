import sqlite3
import threading
from datetime import UTC, date, datetime, time, timedelta
from zoneinfo import ZoneInfo

from app import create_app
from app.models import Booking, MeetingType
from app.models.base import Base

VALIDATION_MESSAGE = "Проверьте корректность заполнения полей."
INVALID_BODY_MESSAGE = "Некорректное тело запроса."
NOT_FOUND_MESSAGE = "Тип встречи не найден или удалён."
CONFLICT_MESSAGE = "Это время уже занято. Выберите другое."
TEMPORARILY_UNAVAILABLE_MESSAGE = (
    "Сервер сейчас перегружен. Повторите бронирование через некоторое время."
)
SLOT_NOT_IN_WINDOW_MESSAGE = "Выберите слот внутри окна записи."
SLOT_NOT_ON_GRID_MESSAGE = "Выберите точное время начала слота из предложенных."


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


def local_timestamp(day: date, wall_time: time, zone: ZoneInfo) -> str:
    return datetime.combine(day, wall_time).replace(tzinfo=zone).isoformat()


def availability_slots(client, meeting_type_id, day):
    response = client.get(
        f"/api/meeting-types/{meeting_type_id}/availability?date={day.isoformat()}"
    )
    assert response.status_code == 200
    return response.json["slots"], response.json["timeZone"]


def first_slot(client, meeting_type_id, day):
    slots, zone = availability_slots(client, meeting_type_id, day)
    assert slots
    return slots[0], zone


def slot_at(slots: list[dict], wall_time: str) -> dict:
    """Slot whose local start is ``HH:MM``; timestamps carry the owner offset."""
    return next(slot for slot in slots if slot["start"][11:16] == wall_time)


def window_zone(client) -> ZoneInfo:
    response = client.get("/api/booking-window")
    assert response.status_code == 200
    return ZoneInfo(response.json["timeZone"])


def booking_payload(meeting_type_id, start, **overrides):
    payload = {
        "meetingTypeId": meeting_type_id,
        "start": start,
        "guestName": "Иван Петров",
        "guestEmail": "ivan@example.com",
    }
    payload.update(overrides)
    return payload


def create_booking(client, payload):
    return client.post("/api/bookings", json=payload)


class TestCreateBookingSuccess:
    def test_returns_confirmation_for_exact_slot(self, client, db_session):
        meeting_type = seed_type(db_session)
        day = selectable_date(client)
        slot, zone = first_slot(client, meeting_type.id, day)

        response = create_booking(
            client,
            booking_payload(meeting_type.id, slot["start"]),
        )

        assert response.status_code == 201
        body = response.json
        assert set(body) == {"id", "meetingTypeName", "start", "end", "timeZone"}
        assert body["id"] >= 1
        assert body["meetingTypeName"] == "Звонок"
        assert body["start"] == slot["start"]
        assert body["end"] == slot["end"]
        assert body["timeZone"] == zone

    def test_stores_trimmed_guest_fields(self, client, db_session):
        meeting_type = seed_type(db_session)
        day = selectable_date(client)
        slot, _ = first_slot(client, meeting_type.id, day)

        response = create_booking(
            client,
            booking_payload(
                meeting_type.id,
                slot["start"],
                guestName="  Иван Петров  ",
                guestEmail="  Guest@Example.COM  ",
            ),
        )

        assert response.status_code == 201
        stored = db_session.get(Booking, response.json["id"])
        assert stored.guest_name == "Иван Петров"
        assert stored.guest_email == "Guest@Example.COM"

    def test_touching_boundaries_are_allowed(self, client, db_session):
        meeting_type = seed_type(db_session)
        day = selectable_date(client)
        slots, zone = availability_slots(client, meeting_type.id, day)

        seed_booking(
            db_session,
            meeting_type.id,
            to_naive_utc(datetime.combine(day, time(10, 0)), ZoneInfo(zone)),
            to_naive_utc(datetime.combine(day, time(11, 0)), ZoneInfo(zone)),
        )

        before = create_booking(
            client,
            booking_payload(meeting_type.id, slot_at(slots, "09:00")["start"]),
        )
        after = create_booking(
            client,
            booking_payload(
                meeting_type.id,
                slot_at(slots, "11:00")["start"],
                guestEmail="second@example.com",
            ),
        )

        assert before.status_code == 201
        assert after.status_code == 201


class TestCreateBookingValidation:
    def test_missing_body_returns_validation_error(self, client, db_session):
        response = client.post("/api/bookings")

        assert response.status_code == 400
        assert response.json["code"] == "VALIDATION_ERROR"
        assert response.json["message"] == INVALID_BODY_MESSAGE
        assert "fieldErrors" not in response.json

    def test_missing_guest_fields_return_field_errors(self, client, db_session):
        meeting_type = seed_type(db_session)
        day = selectable_date(client)
        slot, _ = first_slot(client, meeting_type.id, day)

        response = create_booking(
            client,
            {
                "meetingTypeId": meeting_type.id,
                "start": slot["start"],
            },
        )

        assert response.status_code == 400
        assert response.json["code"] == "VALIDATION_ERROR"
        fields = {error["field"]: error["message"] for error in response.json["fieldErrors"]}
        assert fields["guestName"] == "Укажите имя."
        assert fields["guestEmail"] == "Укажите email."

    def test_whitespace_only_name_returns_field_error(self, client, db_session):
        meeting_type = seed_type(db_session)
        day = selectable_date(client)
        slot, _ = first_slot(client, meeting_type.id, day)

        response = create_booking(
            client,
            booking_payload(meeting_type.id, slot["start"], guestName="   "),
        )

        assert response.status_code == 400
        fields = {error["field"] for error in response.json["fieldErrors"]}
        assert "guestName" in fields

    def test_invalid_email_returns_field_error(self, client, db_session):
        meeting_type = seed_type(db_session)
        day = selectable_date(client)
        slot, _ = first_slot(client, meeting_type.id, day)

        response = create_booking(
            client,
            booking_payload(meeting_type.id, slot["start"], guestEmail="не-email"),
        )

        assert response.status_code == 400
        fields = {error["field"] for error in response.json["fieldErrors"]}
        assert "guestEmail" in fields

    def test_too_long_name_returns_field_error(self, client, db_session):
        meeting_type = seed_type(db_session)
        day = selectable_date(client)
        slot, _ = first_slot(client, meeting_type.id, day)

        response = create_booking(
            client,
            booking_payload(meeting_type.id, slot["start"], guestName="А" * 121),
        )

        assert response.status_code == 400
        fields = {error["field"] for error in response.json["fieldErrors"]}
        assert "guestName" in fields

    def test_missing_start_returns_field_error(self, client, db_session):
        meeting_type = seed_type(db_session)

        response = create_booking(
            client,
            {
                "meetingTypeId": meeting_type.id,
                "guestName": "Иван Петров",
                "guestEmail": "ivan@example.com",
            },
        )

        assert response.status_code == 400
        fields = {error["field"] for error in response.json["fieldErrors"]}
        assert "start" in fields

    def test_naive_start_returns_field_error(self, client, db_session):
        meeting_type = seed_type(db_session)
        day = selectable_date(client)
        naive_start = datetime.combine(day, time(9, 0)).isoformat()

        response = create_booking(
            client,
            booking_payload(meeting_type.id, naive_start),
        )

        assert response.status_code == 400
        fields = {error["field"] for error in response.json["fieldErrors"]}
        assert "start" in fields


class TestCreateBookingSlotRevalidation:
    def test_start_off_the_grid_returns_field_error(self, client, db_session):
        meeting_type = seed_type(db_session)
        day = selectable_date(client)
        zone = window_zone(client)
        off_grid = local_timestamp(day, time(9, 10), zone)

        response = create_booking(client, booking_payload(meeting_type.id, off_grid))

        assert response.status_code == 400
        assert response.json["fieldErrors"] == [
            {"field": "start", "message": SLOT_NOT_ON_GRID_MESSAGE}
        ]

    def test_start_today_returns_field_error(self, client, db_session):
        meeting_type = seed_type(db_session)
        zone = window_zone(client)
        today = datetime.now(zone).date()
        start = local_timestamp(today, time(9, 0), zone)

        response = create_booking(client, booking_payload(meeting_type.id, start))

        assert response.status_code == 400
        assert response.json["fieldErrors"] == [
            {"field": "start", "message": SLOT_NOT_IN_WINDOW_MESSAGE}
        ]

    def test_start_on_weekend_returns_field_error(self, client, db_session):
        meeting_type = seed_type(db_session)
        day = weekend_in_window(client)
        zone = window_zone(client)
        start = local_timestamp(day, time(9, 0), zone)

        response = create_booking(client, booking_payload(meeting_type.id, start))

        assert response.status_code == 400
        assert response.json["fieldErrors"] == [
            {"field": "start", "message": SLOT_NOT_IN_WINDOW_MESSAGE}
        ]


class TestCreateBookingTypeLookup:
    def test_unknown_type_returns_not_found(self, client, db_session):
        day = selectable_date(client)
        meeting_type = seed_type(db_session)
        slot, _ = first_slot(client, meeting_type.id, day)

        response = create_booking(client, booking_payload(999, slot["start"]))

        assert response.status_code == 404
        assert response.json == {
            "code": "MEETING_TYPE_NOT_FOUND",
            "message": NOT_FOUND_MESSAGE,
        }

    def test_removed_type_returns_not_found(self, client, db_session):
        meeting_type = seed_type(db_session, status="removed")
        day = selectable_date(client)
        active = seed_type(db_session, name="Активный", name_key="активный")
        slot, _ = first_slot(client, active.id, day)

        response = create_booking(client, booking_payload(meeting_type.id, slot["start"]))

        assert response.status_code == 404
        assert response.json["code"] == "MEETING_TYPE_NOT_FOUND"


class TestCreateBookingConflicts:
    def test_overlapping_booking_returns_conflict(self, client, db_session):
        meeting_type = seed_type(db_session)
        day = selectable_date(client)
        slots, zone = availability_slots(client, meeting_type.id, day)
        target = slot_at(slots, "10:00")

        seed_booking(
            db_session,
            meeting_type.id,
            to_naive_utc(datetime.combine(day, time(10, 0)), ZoneInfo(zone)),
            to_naive_utc(datetime.combine(day, time(11, 0)), ZoneInfo(zone)),
        )

        response = create_booking(client, booking_payload(meeting_type.id, target["start"]))

        assert response.status_code == 409
        assert response.json == {"code": "SLOT_UNAVAILABLE", "message": CONFLICT_MESSAGE}

    def test_same_start_returns_conflict(self, client, db_session):
        meeting_type = seed_type(db_session, duration_minutes=30)
        day = selectable_date(client)
        slots, _zone = availability_slots(client, meeting_type.id, day)
        target = slots[2]

        first = create_booking(client, booking_payload(meeting_type.id, target["start"]))
        second = create_booking(
            client,
            booking_payload(
                meeting_type.id,
                target["start"],
                guestEmail="second@example.com",
            ),
        )

        assert first.status_code == 201
        assert second.status_code == 409
        assert second.json["code"] == "SLOT_UNAVAILABLE"

    def test_partial_overlap_returns_conflict(self, client, db_session):
        meeting_type = seed_type(db_session, duration_minutes=60)
        day = selectable_date(client)
        slots, zone = availability_slots(client, meeting_type.id, day)
        target = slots[1]

        seed_booking(
            db_session,
            meeting_type.id,
            to_naive_utc(datetime.combine(day, time(10, 30)), ZoneInfo(zone)),
            to_naive_utc(datetime.combine(day, time(12, 0)), ZoneInfo(zone)),
        )

        response = create_booking(client, booking_payload(meeting_type.id, target["start"]))

        assert response.status_code == 409

    def test_conflict_spans_meeting_types(self, client, db_session):
        meeting_type = seed_type(db_session)
        other_type = seed_type(
            db_session,
            name="Консультация",
            name_key="консультация",
            duration_minutes=45,
        )
        day = selectable_date(client)
        zone = window_zone(client)
        seed_booking(
            db_session,
            meeting_type.id,
            to_naive_utc(datetime.combine(day, time(10, 0)), zone),
            to_naive_utc(datetime.combine(day, time(11, 0)), zone),
        )
        # A 45-minute grid slot of the other type that the booking now
        # blocks; the guest submits it as if it had still been available.
        stale_slot_start = local_timestamp(day, time(9, 45), zone)

        response = create_booking(
            client,
            booking_payload(other_type.id, stale_slot_start),
        )

        assert response.status_code == 409


class TestCreateBookingRaces:
    def test_concurrent_requests_book_the_slot_once(self, app, db_session):
        meeting_type = seed_type(db_session)
        day = selectable_date(app.test_client())
        slot, _ = first_slot(app.test_client(), meeting_type.id, day)

        barrier = threading.Barrier(2)
        statuses: dict[str, int] = {}

        def book(index: int) -> None:
            guest_client = app.test_client()
            barrier.wait()
            response = create_booking(
                guest_client,
                booking_payload(
                    meeting_type.id,
                    slot["start"],
                    guestName=f"Гость {index}",
                    guestEmail=f"guest-{index}@example.com",
                ),
            )
            statuses[index] = response.status_code

        threads = [threading.Thread(target=book, args=(index,)) for index in range(2)]
        for thread in threads:
            thread.start()
        for thread in threads:
            thread.join()

        assert sorted(statuses.values()) == [201, 409]

        slots, _ = availability_slots(app.test_client(), meeting_type.id, day)
        assert all(available["start"] != slot["start"] for available in slots)

    def test_busy_database_returns_temporarily_unavailable(self, tmp_path):
        app = create_app(
            {
                "TESTING": True,
                "DATABASE_URL": f"sqlite:///{tmp_path / 'busy.db'}",
                "DATABASE_BUSY_TIMEOUT_SECONDS": 0.05,
            }
        )
        Base.metadata.create_all(app.extensions["db_engine"])

        session_factory = app.extensions["db_session_factory"]
        with session_factory() as session:
            meeting_type = seed_type(session)

        client = app.test_client()
        day = selectable_date(client)
        slot, _ = first_slot(client, meeting_type.id, day)

        blocker = sqlite3.connect(tmp_path / "busy.db")
        blocker.execute("BEGIN IMMEDIATE")
        try:
            response = create_booking(
                client,
                booking_payload(meeting_type.id, slot["start"]),
            )
        finally:
            blocker.rollback()
            blocker.close()

        assert response.status_code == 503
        assert response.json == {
            "code": "BOOKING_TEMPORARILY_UNAVAILABLE",
            "message": TEMPORARILY_UNAVAILABLE_MESSAGE,
        }
