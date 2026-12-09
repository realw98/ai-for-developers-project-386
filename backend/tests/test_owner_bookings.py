from datetime import UTC, date, datetime, time, timedelta
from zoneinfo import ZoneInfo

from app.models import Booking, MeetingType


def seed_type(session, **overrides):
    values = {
        "name": "Звонок",
        "name_key": "звонок",
        "description": "Короткий звонок",
        "duration_minutes": 30,
        "status": "active",
    }
    values.update(overrides)
    meeting_type = MeetingType(**values)
    session.add(meeting_type)
    session.commit()
    return meeting_type


def seed_booking(session, meeting_type_id, start_utc, end_utc, **overrides):
    values = {
        "meeting_type_id": meeting_type_id,
        "guest_name": "Иван Петров",
        "guest_email": "ivan@example.com",
        "start": start_utc,
        "end": end_utc,
    }
    values.update(overrides)
    booking = Booking(**values)
    session.add(booking)
    session.commit()
    return booking


def selectable_date(client, index=0):
    response = client.get("/api/booking-window")
    assert response.status_code == 200
    return date.fromisoformat(response.json["selectableDates"][index])


def window_zone(client) -> ZoneInfo:
    response = client.get("/api/booking-window")
    assert response.status_code == 200
    return ZoneInfo(response.json["timeZone"])


def to_naive_utc(local_wall_time: datetime, zone: ZoneInfo) -> datetime:
    return local_wall_time.replace(tzinfo=zone).astimezone(UTC).replace(tzinfo=None)


def booking_interval(day: date, start: time, end: time, zone: ZoneInfo):
    return (
        to_naive_utc(datetime.combine(day, start), zone),
        to_naive_utc(datetime.combine(day, end), zone),
    )


def list_bookings(client):
    response = client.get("/api/owner/bookings")
    assert response.status_code == 200
    return response.json


class TestListOwnerBookings:
    def test_empty_list_returns_200(self, client):
        assert list_bookings(client) == []

    def test_returns_upcoming_booking_with_full_payload(self, client, db_session):
        meeting_type = seed_type(db_session)
        zone = window_zone(client)
        day = selectable_date(client)
        start_utc, end_utc = booking_interval(day, time(9, 0), time(9, 30), zone)

        seed_booking(db_session, meeting_type.id, start_utc, end_utc)

        body = list_bookings(client)

        assert len(body) == 1
        entry = body[0]
        assert set(entry) == {
            "id",
            "guestName",
            "guestEmail",
            "meetingTypeId",
            "meetingTypeName",
            "meetingTypeStatus",
            "start",
            "end",
            "timeZone",
        }
        assert entry["id"] >= 1
        assert entry["guestName"] == "Иван Петров"
        assert entry["guestEmail"] == "ivan@example.com"
        assert entry["meetingTypeId"] == meeting_type.id
        assert entry["meetingTypeName"] == "Звонок"
        assert entry["meetingTypeStatus"] == "active"
        assert entry["start"].startswith(f"{day.isoformat()}T09:00:00")
        assert entry["end"].startswith(f"{day.isoformat()}T09:30:00")
        assert entry["timeZone"] == zone.key

    def test_sorted_from_nearest_start(self, client, db_session):
        first = seed_type(db_session, name="Первый", name_key="первый")
        second = seed_type(db_session, name="Второй", name_key="второй")
        zone = window_zone(client)
        day = selectable_date(client)
        late_start, late_end = booking_interval(day, time(12, 0), time(12, 30), zone)
        early_start, early_end = booking_interval(day, time(9, 0), time(9, 30), zone)

        seed_booking(db_session, second.id, late_start, late_end)
        seed_booking(db_session, first.id, early_start, early_end)

        body = list_bookings(client)

        assert [entry["start"][11:16] for entry in body] == ["09:00", "12:00"]
        assert [entry["meetingTypeName"] for entry in body] == ["Первый", "Второй"]

    def test_excludes_started_and_completed_meetings(self, client, db_session):
        meeting_type = seed_type(db_session)
        now = datetime.now(UTC)

        started_recently = now - timedelta(minutes=5)
        completed = now - timedelta(hours=2)
        day_after = now + timedelta(days=1)

        seed_booking(
            db_session,
            meeting_type.id,
            started_recently.replace(tzinfo=None),
            (started_recently + timedelta(minutes=30)).replace(tzinfo=None),
        )
        seed_booking(
            db_session,
            meeting_type.id,
            completed.replace(tzinfo=None),
            (completed + timedelta(minutes=30)).replace(tzinfo=None),
        )
        upcoming = seed_booking(
            db_session,
            meeting_type.id,
            day_after.replace(tzinfo=None),
            (day_after + timedelta(minutes=30)).replace(tzinfo=None),
        )

        body = list_bookings(client)

        assert [entry["id"] for entry in body] == [upcoming.id]

    def test_removed_type_booking_stays_in_the_list(self, client, db_session):
        meeting_type = seed_type(db_session, status="removed")
        zone = window_zone(client)
        day = selectable_date(client)
        start_utc, end_utc = booking_interval(day, time(9, 0), time(9, 30), zone)

        seed_booking(db_session, meeting_type.id, start_utc, end_utc)

        body = list_bookings(client)

        assert len(body) == 1
        assert body[0]["meetingTypeStatus"] == "removed"
        assert body[0]["meetingTypeName"] == "Звонок"
