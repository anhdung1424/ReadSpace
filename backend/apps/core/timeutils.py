"""Timezone helpers. All aggregation uses the reader's local calendar."""

from __future__ import annotations

from datetime import date, datetime, time, timedelta
from zoneinfo import ZoneInfo

from django.conf import settings
from django.utils import timezone


def user_tz(user) -> ZoneInfo:
    try:
        return ZoneInfo(user.timezone or settings.DEFAULT_USER_TIMEZONE)
    except Exception:  # noqa: BLE001 - invalid tz stored somehow; fall back safely
        return ZoneInfo(settings.DEFAULT_USER_TIMEZONE)


def local_today(user) -> date:
    return timezone.now().astimezone(user_tz(user)).date()


def local_day_bounds(user, start: date, end: date) -> tuple[datetime, datetime]:
    """Aware UTC range [start 00:00 local, (end+1) 00:00 local)."""
    tz = user_tz(user)
    lower = datetime.combine(start, time.min, tzinfo=tz)
    upper = datetime.combine(end + timedelta(days=1), time.min, tzinfo=tz)
    return lower, upper


def week_bounds(day: date) -> tuple[date, date]:
    start = day - timedelta(days=day.weekday())
    return start, start + timedelta(days=6)


def month_bounds(day: date) -> tuple[date, date]:
    start = day.replace(day=1)
    next_month = (start.replace(day=28) + timedelta(days=4)).replace(day=1)
    return start, next_month - timedelta(days=1)
