from datetime import date, datetime, timedelta
from zoneinfo import ZoneInfo


def iter_dates(start: date, end: date):
    current = start
    while current <= end:
        yield current
        current += timedelta(days=1)


class TestGetBookingWindow:
    def test_returns_window_in_owner_timezone(self, client):
        response = client.get("/api/booking-window")

        assert response.status_code == 200
        body = response.json

        zone = ZoneInfo(body["timeZone"])
        today = datetime.now(zone).date()
        start = date.fromisoformat(body["startDate"])
        end = date.fromisoformat(body["endDate"])

        assert body["timeZone"] == zone.key
        assert start == today + timedelta(days=1)
        assert end == today + timedelta(days=14)
        assert (end - start).days == 13

        expected_selectable = [
            day.isoformat() for day in iter_dates(start, end) if day.weekday() < 5
        ]
        assert body["selectableDates"] == expected_selectable

    def test_selectable_dates_exclude_weekends(self, client):
        response = client.get("/api/booking-window")

        assert response.status_code == 200
        for value in response.json["selectableDates"]:
            assert date.fromisoformat(value).weekday() < 5
