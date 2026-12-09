"""Metric definitions — the single source of truth for every number shown.

- Books completed: UserBook with status COMPLETED and completed_at in range
  (archived entries still count: archiving does not erase history).
- Pages read: sum of (pages_end - pages_start) over COMPLETED sessions whose
  ended_at falls in range. Manual progress edits are NOT counted, which avoids
  double counting the same pages.
- Reading time: sum of duration_seconds over COMPLETED sessions in range.
- Active day: a local calendar date (user's timezone) with >= 1 completed
  session with duration > 0.
- Streak: consecutive active days ending today, or ending yesterday if there is
  no activity yet today (the streak is not broken until the day is over).
- Cancelled, active and paused sessions never count.
"""

from __future__ import annotations

from datetime import date, datetime, timedelta

from django.db.models import Count, F, Q, Sum
from django.db.models.functions import TruncDate

from apps.core.timeutils import local_day_bounds, local_today, user_tz
from apps.library.models import UserBook
from apps.reading.models import ReadingSession


def completed_sessions(user):
    return ReadingSession.objects.filter(user_book__user=user, status=ReadingSession.Status.COMPLETED)


def session_totals(user, lower: datetime | None = None, upper: datetime | None = None) -> dict:
    qs = completed_sessions(user)
    if lower is not None:
        qs = qs.filter(ended_at__gte=lower)
    if upper is not None:
        qs = qs.filter(ended_at__lt=upper)
    agg = qs.aggregate(
        seconds=Sum("duration_seconds"),
        pages=Sum(F("pages_end") - F("pages_start"), filter=Q(pages_end__isnull=False)),
        sessions=Count("id"),
    )
    seconds = agg["seconds"] or 0
    return {
        "reading_seconds": seconds,
        "reading_minutes": seconds // 60,
        "pages_read": agg["pages"] or 0,
        "sessions": agg["sessions"] or 0,
    }


def completed_books(user, lower: datetime | None = None, upper: datetime | None = None):
    qs = UserBook.objects.filter(user=user, status=UserBook.Status.COMPLETED, completed_at__isnull=False)
    if lower is not None:
        qs = qs.filter(completed_at__gte=lower)
    if upper is not None:
        qs = qs.filter(completed_at__lt=upper)
    return qs


def metric_value(user, metric: str, start: date, end: date) -> int:
    lower, upper = local_day_bounds(user, start, end)
    if metric == "BOOKS":
        return completed_books(user, lower, upper).count()
    totals = session_totals(user, lower, upper)
    if metric == "PAGES":
        return totals["pages_read"]
    if metric == "MINUTES":
        return totals["reading_minutes"]
    raise ValueError(f"Unknown metric {metric}")


def daily_activity(user, lower: datetime | None = None, upper: datetime | None = None) -> dict[date, dict]:
    """Map local date -> {seconds, pages, sessions} for completed sessions."""
    qs = completed_sessions(user).filter(duration_seconds__gt=0)
    if lower is not None:
        qs = qs.filter(ended_at__gte=lower)
    if upper is not None:
        qs = qs.filter(ended_at__lt=upper)
    rows = (
        qs.annotate(day=TruncDate("ended_at", tzinfo=user_tz(user)))
        .values("day")
        .annotate(
            seconds=Sum("duration_seconds"),
            pages=Sum(F("pages_end") - F("pages_start"), filter=Q(pages_end__isnull=False)),
            sessions=Count("id"),
        )
    )
    return {
        row["day"]: {"seconds": row["seconds"] or 0, "pages": row["pages"] or 0, "sessions": row["sessions"]}
        for row in rows
    }


def streaks(user) -> dict:
    """Current and longest streak of consecutive local active days."""
    days = sorted(daily_activity(user).keys())
    if not days:
        return {"current": 0, "longest": 0, "last_active_date": None}

    longest = run = 1
    for prev, cur in zip(days, days[1:], strict=False):
        run = run + 1 if cur - prev == timedelta(days=1) else 1
        longest = max(longest, run)

    today = local_today(user)
    day_set = set(days)
    anchor = today if today in day_set else today - timedelta(days=1)
    current = 0
    while anchor in day_set:
        current += 1
        anchor -= timedelta(days=1)
    return {"current": current, "longest": longest, "last_active_date": days[-1].isoformat()}


# --- Calendar and highlights (iteration 5) ---------------------------------
#
# Highlights are only reported when there is enough real data to support them:
#   time_of_day     >= 3 completed sessions; buckets by local start hour, weighted by duration
#   week_over_week  last 7 local days vs the 7 before; needs reading in both windows
#   top_category    >= 2 completed sessions with a categorised book; duration-weighted
# A book in several categories counts toward each of them.

TIME_BUCKETS = (("morning", 5, 11), ("afternoon", 11, 17), ("evening", 17, 22))  # else "night"


def calendar(user, days: int = 365) -> dict:
    today = local_today(user)
    start = today - timedelta(days=days - 1)
    lower, upper = local_day_bounds(user, start, today)
    daily = daily_activity(user, lower, upper)
    return {
        "start": start.isoformat(),
        "end": today.isoformat(),
        "days": [
            {"date": d.isoformat(), "minutes": v["seconds"] // 60, "sessions": v["sessions"]}
            for d, v in sorted(daily.items())
        ],
    }


def _bucket(hour: int) -> str:
    for name, lo, hi in TIME_BUCKETS:
        if lo <= hour < hi:
            return name
    return "night"


def highlights(user, lower: datetime | None = None, upper: datetime | None = None) -> list[dict]:
    """Time of day and top category cover [lower, upper) (all time when None); week-over-week is
    always the last 7 days vs the 7 before, as its sentence says."""
    tz = user_tz(user)
    out: list[dict] = []
    scoped = completed_sessions(user).filter(duration_seconds__gt=0)
    if lower is not None:
        scoped = scoped.filter(ended_at__gte=lower)
    if upper is not None:
        scoped = scoped.filter(ended_at__lt=upper)
    sessions = list(scoped.values("started_at", "duration_seconds"))
    if len(sessions) >= 3:
        weight: dict[str, int] = {}
        for s in sessions:
            b = _bucket(s["started_at"].astimezone(tz).hour)
            weight[b] = weight.get(b, 0) + s["duration_seconds"]
        best = max(weight, key=weight.get)
        out.append(
            {
                "kind": "time_of_day",
                "bucket": best,
                "share": round(weight[best] * 100 / sum(weight.values())),
                "sessions": len(sessions),
            }
        )

    today = local_today(user)
    this_lo, this_hi = local_day_bounds(user, today - timedelta(days=6), today)
    prev_lo, prev_hi = local_day_bounds(user, today - timedelta(days=13), today - timedelta(days=7))
    this_min = session_totals(user, this_lo, this_hi)["reading_minutes"]
    prev_min = session_totals(user, prev_lo, prev_hi)["reading_minutes"]
    if this_min > 0 and prev_min > 0:
        out.append(
            {
                "kind": "week_over_week",
                "this_minutes": this_min,
                "previous_minutes": prev_min,
                "change": round((this_min - prev_min) * 100 / prev_min),
            }
        )

    by_cat = (
        scoped.filter(user_book__book__categories__isnull=False)
        .values("user_book__book__categories__name")
        .annotate(seconds=Sum("duration_seconds"), n=Count("id", distinct=True))
        .order_by("-seconds")
    )
    total_sessions = scoped.filter(user_book__book__categories__isnull=False).distinct().count()
    if total_sessions >= 2 and by_cat:
        top = by_cat[0]
        out.append(
            {
                "kind": "top_category",
                "category": top["user_book__book__categories__name"],
                "minutes": top["seconds"] // 60,
            }
        )
    return out
