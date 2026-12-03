from datetime import date, timedelta

import pytest
from django.db import IntegrityError
from django.utils import timezone

from apps.core.timeutils import local_today, month_bounds, week_bounds
from apps.goals.models import ReadingGoal
from apps.library.models import UserBook
from apps.reading.models import ReadingSession

pytestmark = pytest.mark.django_db


def month_goal(user, metric="PAGES", target=100):
    start, end = month_bounds(local_today(user))
    return {
        "metric": metric,
        "period": "MONTHLY",
        "target_value": target,
        "start_date": start.isoformat(),
        "end_date": end.isoformat(),
    }


def completed_session(user_book, pages=(0, 0), seconds=600, ended_at=None, status="COMPLETED"):
    ended_at = ended_at or timezone.now()
    return ReadingSession.objects.create(
        user_book=user_book,
        status=status,
        started_at=ended_at - timedelta(seconds=seconds),
        ended_at=ended_at,
        accumulated_seconds=seconds,
        duration_seconds=seconds if status == "COMPLETED" else None,
        pages_start=pages[0],
        pages_end=pages[1],
    )


def test_create_goal_and_alignment_validation(api, user):
    res = api.post("/api/v1/goals/", month_goal(user), format="json")
    assert res.status_code == 201
    assert res.data["progress"]["current"] == 0
    assert res.data["progress"]["is_current_window"] is True

    misaligned = month_goal(user)
    misaligned["start_date"] = (date.fromisoformat(misaligned["start_date"]) + timedelta(days=1)).isoformat()
    bad = api.post("/api/v1/goals/", misaligned, format="json")
    assert bad.status_code == 400
    assert "start_date" in bad.data["error"]["details"]

    start, end = week_bounds(local_today(user))
    weekly = {
        "metric": "MINUTES",
        "period": "WEEKLY",
        "target_value": 120,
        "start_date": start.isoformat(),
        "end_date": end.isoformat(),
    }
    assert api.post("/api/v1/goals/", weekly, format="json").status_code == 201

    zero = month_goal(user, metric="BOOKS", target=0)
    assert api.post("/api/v1/goals/", zero, format="json").status_code == 400


def test_duplicate_active_goal_prevented_but_archived_allows_new(api, user):
    first = api.post("/api/v1/goals/", month_goal(user), format="json").data
    dup = api.post("/api/v1/goals/", month_goal(user), format="json")
    assert dup.status_code == 400
    api.patch(f"/api/v1/goals/{first['id']}/", {"is_archived": True}, format="json")
    assert api.post("/api/v1/goals/", month_goal(user), format="json").status_code == 201


def test_db_constraints(user):
    today = date.today()
    with pytest.raises(IntegrityError):
        ReadingGoal.objects.create(
            user=user,
            metric="BOOKS",
            period="WEEKLY",
            target_value=1,
            start_date=today,
            end_date=today - timedelta(days=1),
        )


def test_goal_progress_e2e_03_cancelled_does_not_count(api, user, book):
    ub = UserBook.objects.create(user=user, book=book, status="READING")
    goal = api.post("/api/v1/goals/", month_goal(user, "PAGES", 50), format="json").data
    completed_session(ub, pages=(0, 30))
    completed_session(ub, pages=(30, 80), status="CANCELLED")
    progress = api.get(f"/api/v1/goals/{goal['id']}/").data["progress"]
    assert progress["current"] == 30
    assert progress["percent"] == 60
    assert progress["is_complete"] is False


def test_minutes_and_books_progress(api, user, make_book):
    ub = UserBook.objects.create(user=user, book=make_book(), status="READING")
    completed_session(ub, seconds=1500)
    completed_session(ub, seconds=659)
    minutes = api.post("/api/v1/goals/", month_goal(user, "MINUTES", 30), format="json").data
    assert minutes["progress"]["current"] == 35  # 2159s // 60

    api.patch(f"/api/v1/library/{ub.id}/", {"status": "COMPLETED"}, format="json")
    books = api.post("/api/v1/goals/", month_goal(user, "BOOKS", 1), format="json").data
    assert books["progress"]["current"] == 1
    assert books["progress"]["is_complete"] is True


def test_goal_progress_uses_user_timezone(api, user, book):
    """A session ending 23:30 local on the last day of last month must not count this month."""
    user.timezone = "Asia/Ho_Chi_Minh"
    user.save()
    ub = UserBook.objects.create(user=user, book=book, status="READING")
    start, _ = month_bounds(local_today(user))
    from datetime import datetime, time
    from zoneinfo import ZoneInfo

    tz = ZoneInfo("Asia/Ho_Chi_Minh")
    late_last_month = datetime.combine(start - timedelta(days=1), time(23, 30), tzinfo=tz)
    early_this_month = datetime.combine(start, time(0, 30), tzinfo=tz)
    completed_session(ub, pages=(0, 10), ended_at=late_last_month)
    completed_session(ub, pages=(10, 15), ended_at=early_this_month)
    goal = api.post("/api/v1/goals/", month_goal(user, "PAGES", 100), format="json").data
    assert goal["progress"]["current"] == 5


def test_goal_ownership(api, other_api, user):
    goal = api.post("/api/v1/goals/", month_goal(user), format="json").data
    assert other_api.get("/api/v1/goals/").data == []
    assert other_api.get(f"/api/v1/goals/{goal['id']}/").status_code == 404
    assert (
        other_api.patch(f"/api/v1/goals/{goal['id']}/", {"target_value": 1}, format="json").status_code == 404
    )
    assert other_api.delete(f"/api/v1/goals/{goal['id']}/").status_code == 404
    assert api.delete(f"/api/v1/goals/{goal['id']}/").status_code == 204
