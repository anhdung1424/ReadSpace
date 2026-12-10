from datetime import datetime, time, timedelta
from zoneinfo import ZoneInfo

import pytest
from django.utils import timezone

from apps.core.timeutils import local_today
from apps.insights import metrics
from apps.library.models import UserBook
from apps.reading.models import ReadingSession

pytestmark = pytest.mark.django_db
TZ = ZoneInfo("Asia/Ho_Chi_Minh")


def session_on(user_book, local_day, hour=20, seconds=900, pages=(0, 10), status="COMPLETED"):
    ended = datetime.combine(local_day, time(hour, 0), tzinfo=TZ)
    return ReadingSession.objects.create(
        user_book=user_book,
        status=status,
        started_at=ended - timedelta(seconds=seconds),
        ended_at=ended,
        accumulated_seconds=seconds,
        duration_seconds=seconds if status == "COMPLETED" else None,
        pages_start=pages[0],
        pages_end=pages[1],
    )


@pytest.fixture
def ub(user, make_book):
    return UserBook.objects.create(user=user, book=make_book(categories=("fantasy",)), status="READING")


def test_empty_account_has_zeroes_not_invented_values(api):
    dash = api.get("/api/v1/dashboard/summary/").data
    assert dash["active_session"] is None
    assert dash["totals"] == {"books_completed": 0, "pages_read": 0, "reading_minutes": 0, "sessions": 0}
    assert dash["streak"]["current"] == 0
    assert dash["recent_activity"] == []
    overview = api.get("/api/v1/insights/overview/", {"period": "all"}).data
    assert overview["categories"] == []
    assert overview["totals"]["active_days"] == 0


def test_streak_counts_consecutive_local_days(user, ub):
    today = local_today(user)
    for offset in (0, 1, 2, 4, 5):
        session_on(ub, today - timedelta(days=offset))
    s = metrics.streaks(user)
    assert s["current"] == 3
    assert s["longest"] == 3


def test_streak_survives_until_today_ends(user, ub):
    today = local_today(user)
    session_on(ub, today - timedelta(days=1))
    session_on(ub, today - timedelta(days=2))
    assert metrics.streaks(user)["current"] == 2
    session_on(ub, today - timedelta(days=5))
    assert metrics.streaks(user)["longest"] == 2


def test_streak_broken_after_gap(user, ub):
    session_on(ub, local_today(user) - timedelta(days=2))
    assert metrics.streaks(user)["current"] == 0


def test_streak_uses_local_date_not_utc(user, ub):
    # 06:30 local = 23:30 UTC previous day; must land on the local date.
    today = local_today(user)
    session_on(ub, today, hour=6)
    days = metrics.daily_activity(user)
    assert list(days.keys()) == [today]


def test_cancelled_and_open_sessions_excluded(user, ub):
    today = local_today(user)
    session_on(ub, today, status="CANCELLED")
    ReadingSession.objects.create(
        user_book=ub, status="ACTIVE", started_at=timezone.now(), current_segment_started_at=timezone.now()
    )
    totals = metrics.session_totals(user)
    assert totals == {"reading_seconds": 0, "reading_minutes": 0, "pages_read": 0, "sessions": 0}
    assert metrics.streaks(user)["current"] == 0


def test_overview_totals_and_categories(api, user, ub):
    today = local_today(user)
    session_on(ub, today, seconds=1800, pages=(0, 40))
    session_on(ub, today, hour=21, seconds=600, pages=(40, 50))
    api.patch(f"/api/v1/library/{ub.id}/", {"status": "COMPLETED", "rating": 5}, format="json")
    data = api.get("/api/v1/insights/overview/", {"period": "month"}).data
    assert data["totals"]["reading_minutes"] == 40
    assert data["totals"]["pages_read"] == 50
    assert data["totals"]["sessions"] == 2
    assert data["totals"]["books_completed"] == 1
    assert data["totals"]["active_days"] == 1
    assert data["categories"] == [{"slug": "fantasy", "name": "Fantasy", "count": 1}]
    assert data["completed_books"][0]["rating"] == 5


def test_activity_series(api, user, ub):
    today = local_today(user)
    session_on(ub, today, seconds=1200, pages=(0, 12))
    week = api.get("/api/v1/insights/activity/", {"period": "week"}).data
    assert week["granularity"] == "day"
    assert len(week["points"]) == 7
    point = next(p for p in week["points"] if p["date"] == today.isoformat())
    assert point == {"date": today.isoformat(), "minutes": 20, "pages": 12, "sessions": 1}
    year = api.get("/api/v1/insights/activity/", {"period": "year"}).data
    assert len(year["points"]) == 12
    assert sum(p["minutes"] for p in year["points"]) == 20
    assert api.get("/api/v1/insights/activity/", {"period": "decade"}).status_code == 400


def test_dashboard_reflects_real_activity_and_is_private(api, other_api, user, ub):
    session_on(ub, local_today(user), seconds=600, pages=(0, 5))
    dash = api.get("/api/v1/dashboard/summary/").data
    assert dash["totals"]["reading_minutes"] == 10
    assert dash["currently_reading"][0]["id"] == ub.id
    assert dash["recent_activity"][0]["type"] in {"session_completed", "book_added"}
    other = other_api.get("/api/v1/dashboard/summary/").data
    assert other["totals"]["reading_minutes"] == 0
    assert other["currently_reading"] == []


def test_insights_require_auth(anon):
    for url in ("/api/v1/dashboard/summary/", "/api/v1/insights/overview/", "/api/v1/insights/activity/"):
        assert anon.get(url).status_code == 401


def test_calendar_returns_only_real_days(api, user, ub):
    today = local_today(user)
    session_on(ub, today, seconds=1200)
    session_on(ub, today - timedelta(days=3), seconds=600)
    data = api.get("/api/v1/insights/calendar/", {"days": 30}).data
    assert data["end"] == today.isoformat()
    assert {d["date"]: d["minutes"] for d in data["days"]} == {
        today.isoformat(): 20,
        (today - timedelta(days=3)).isoformat(): 10,
    }
    assert api.get("/api/v1/insights/calendar/", {"days": "x"}).status_code == 400


def test_highlights_need_enough_evidence(api, user, ub):
    assert api.get("/api/v1/insights/highlights/").data == {"highlights": []}
    session_on(ub, local_today(user), hour=21)
    assert api.get("/api/v1/insights/highlights/").data["highlights"] == []  # one session proves nothing


def test_highlights_time_of_day_week_over_week_and_category(api, user, ub):
    today = local_today(user)
    for d in (0, 1, 2):
        session_on(ub, today - timedelta(days=d), hour=21, seconds=1800)  # evenings (local)
    session_on(ub, today - timedelta(days=9), hour=8, seconds=900)  # one morning, previous week
    kinds = {h["kind"]: h for h in api.get("/api/v1/insights/highlights/").data["highlights"]}
    assert kinds["time_of_day"]["bucket"] == "evening"
    assert kinds["week_over_week"] == {
        "kind": "week_over_week",
        "this_minutes": 90,
        "previous_minutes": 15,
        "change": 500,
    }
    assert kinds["top_category"]["category"] == "Fantasy"


def test_highlights_follow_period(api, user, ub):
    today = local_today(user)
    for d in (400, 401, 402):  # well over a year ago, mornings
        session_on(ub, today - timedelta(days=d), hour=8, seconds=1800)
    everything = {h["kind"] for h in api.get("/api/v1/insights/highlights/").data["highlights"]}
    assert {"time_of_day", "top_category"} <= everything
    assert api.get("/api/v1/insights/highlights/", {"period": "year"}).data["highlights"] == []
    assert api.get("/api/v1/insights/highlights/", {"period": "x"}).status_code == 400


def test_dashboard_latest_quote_and_entry_are_own(api, other_api, user, ub):
    api.post(
        "/api/v1/journal/quotes/",
        {"user_book_id": ub.id, "content": "Câu của tôi", "page_number": 3},
        format="json",
    )
    api.post("/api/v1/journal/entries/", {"title": "Ghi chú", "content": "Nội dung riêng"}, format="json")
    mine = api.get("/api/v1/dashboard/summary/").data
    assert mine["latest_quote"]["content"] == "Câu của tôi"
    assert mine["latest_entry"]["title"] == "Ghi chú"
    theirs = other_api.get("/api/v1/dashboard/summary/").data
    assert theirs["latest_quote"] is None and theirs["latest_entry"] is None


def test_new_insight_endpoints_require_auth(anon):
    for url in ("/api/v1/insights/calendar/", "/api/v1/insights/highlights/"):
        assert anon.get(url).status_code == 401
