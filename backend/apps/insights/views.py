from __future__ import annotations

from datetime import date, timedelta

from django.db.models import Count
from drf_spectacular.utils import OpenApiParameter, extend_schema
from rest_framework.decorators import api_view
from rest_framework.exceptions import ValidationError
from rest_framework.response import Response

from apps.catalog.models import Category
from apps.core.timeutils import local_day_bounds, local_today, month_bounds, week_bounds
from apps.goals.models import ReadingGoal
from apps.goals.serializers import ReadingGoalSerializer
from apps.journal.models import JournalEntry, Quote
from apps.library.models import UserBook
from apps.library.serializers import UserBookSerializer
from apps.reading.models import ReadingSession
from apps.reading.serializers import ReadingSessionSerializer
from apps.reading.services import get_open_session

from . import metrics

PERIODS = ("week", "month", "year", "all")


def _period_range(user, period: str) -> tuple[date | None, date | None]:
    today = local_today(user)
    if period == "week":
        return week_bounds(today)
    if period == "month":
        return month_bounds(today)
    if period == "year":
        return date(today.year, 1, 1), date(today.year, 12, 31)
    return None, None


def _book_mini(book) -> dict:
    return {
        "id": book.id,
        "title": book.title,
        "cover_url": book.cover_url,
        "cover_color": book.cover_color,
        "page_count": book.page_count,
        "authors": [a.name for a in book.authors.all()],
    }


def _latest_quote(user) -> dict | None:
    q = (
        Quote.objects.filter(user_book__user=user)
        .select_related("user_book__book")
        .prefetch_related("user_book__book__authors")
        .order_by("-created_at")
        .first()
    )
    if not q:
        return None
    return {
        "id": q.id,
        "content": q.content,
        "page_number": q.page_number,
        "user_book_id": q.user_book_id,
        "book": _book_mini(q.user_book.book),
    }


def _latest_entry(user) -> dict | None:
    e = (
        JournalEntry.objects.filter(user=user)
        .select_related("user_book__book")
        .order_by("-created_at")
        .first()
    )
    if not e:
        return None
    return {
        "id": e.id,
        "title": e.title,
        "excerpt": e.content[:280],
        "created_at": e.created_at,
        "book_title": e.user_book.book.title if e.user_book else None,
    }


def _recent_activity(user, limit: int = 8) -> list[dict]:
    events: list[dict] = []
    sessions = (
        ReadingSession.objects.filter(user_book__user=user, status=ReadingSession.Status.COMPLETED)
        .select_related("user_book__book")
        .prefetch_related("user_book__book__authors")
        .order_by("-ended_at")[:limit]
    )
    for s in sessions:
        events.append(
            {
                "type": "session_completed",
                "at": s.ended_at,
                "user_book_id": s.user_book_id,
                "book": _book_mini(s.user_book.book),
                "minutes": (s.duration_seconds or 0) // 60,
                "seconds": s.duration_seconds or 0,
                "pages_read": s.pages_read,
            }
        )
    library = UserBook.objects.filter(user=user).select_related("book").prefetch_related("book__authors")
    for ub in library.order_by("-added_at")[:limit]:
        events.append(
            {"type": "book_added", "at": ub.added_at, "user_book_id": ub.id, "book": _book_mini(ub.book)}
        )
    for ub in library.filter(completed_at__isnull=False).order_by("-completed_at")[:limit]:
        events.append(
            {
                "type": "book_completed",
                "at": ub.completed_at,
                "user_book_id": ub.id,
                "book": _book_mini(ub.book),
            }
        )
    entries = (
        JournalEntry.objects.filter(user=user)
        .select_related("user_book__book")
        .prefetch_related("user_book__book__authors")
        .order_by("-created_at")[:limit]
    )
    for e in entries:
        events.append(
            {
                "type": "journal_entry",
                "at": e.created_at,
                "entry_id": e.id,
                "title": e.title,
                "user_book_id": e.user_book_id,
                "book": _book_mini(e.user_book.book) if e.user_book else None,
            }
        )
    quotes = (
        Quote.objects.filter(user_book__user=user)
        .select_related("user_book__book")
        .prefetch_related("user_book__book__authors")
        .order_by("-created_at")[:limit]
    )
    for q in quotes:
        events.append(
            {
                "type": "quote",
                "at": q.created_at,
                "user_book_id": q.user_book_id,
                "book": _book_mini(q.user_book.book),
            }
        )
    events.sort(key=lambda e: e["at"], reverse=True)
    return events[:limit]


@extend_schema(tags=["insights"], responses=dict)
@api_view(["GET"])
def dashboard_summary(request):
    user = request.user
    today = local_today(user)
    session = get_open_session(user)
    currently_reading = (
        UserBook.objects.filter(user=user, status=UserBook.Status.READING, archived_at__isnull=True)
        .select_related("book")
        .prefetch_related("book__authors", "book__categories")
        .order_by("-updated_at")[:4]
    )
    goals = ReadingGoal.objects.filter(
        user=user, is_archived=False, start_date__lte=today, end_date__gte=today
    ).order_by("period", "metric")
    library_counts = {
        row["status"]: row["n"]
        for row in UserBook.objects.filter(user=user, archived_at__isnull=True)
        .values("status")
        .annotate(n=Count("id"))
    }
    totals = metrics.session_totals(user)
    month_start, month_end = month_bounds(today)
    m_lower, m_upper = local_day_bounds(user, month_start, month_end)
    month_totals = metrics.session_totals(user, m_lower, m_upper)

    return Response(
        {
            "today": today.isoformat(),
            "active_session": ReadingSessionSerializer(session).data if session else None,
            "currently_reading": UserBookSerializer(currently_reading, many=True).data,
            "goals": ReadingGoalSerializer(goals, many=True, context={"request": request}).data,
            "recent_activity": _recent_activity(user),
            "library_counts": {s: library_counts.get(s, 0) for s in UserBook.Status.values},
            "totals": {
                "books_completed": metrics.completed_books(user).count(),
                "pages_read": totals["pages_read"],
                "reading_minutes": totals["reading_minutes"],
                "sessions": totals["sessions"],
            },
            "this_month": {
                "books_completed": metrics.completed_books(user, m_lower, m_upper).count(),
                "pages_read": month_totals["pages_read"],
                "reading_minutes": month_totals["reading_minutes"],
            },
            "streak": metrics.streaks(user),
            "latest_quote": _latest_quote(user),
            "latest_entry": _latest_entry(user),
        }
    )


def _parse_period(request, allowed=PERIODS, default="month") -> str:
    period = request.query_params.get("period", default)
    if period not in allowed:
        raise ValidationError({"period": [f"Giá trị hợp lệ: {', '.join(allowed)}."]})
    return period


@extend_schema(
    tags=["insights"],
    parameters=[OpenApiParameter("period", str, enum=list(PERIODS))],
    responses=dict,
)
@api_view(["GET"])
def insights_overview(request):
    user = request.user
    period = _parse_period(request)
    start, end = _period_range(user, period)
    lower, upper = local_day_bounds(user, start, end) if start else (None, None)

    totals = metrics.session_totals(user, lower, upper)
    completed = (
        metrics.completed_books(user, lower, upper)
        .select_related("book")
        .prefetch_related("book__authors", "book__categories")
        .order_by("-completed_at")
    )
    active_days = len(metrics.daily_activity(user, lower, upper))

    category_counts = (
        Category.objects.filter(books__user_books__in=completed.values("id"))
        .annotate(count=Count("books__user_books", distinct=True))
        .order_by("-count", "name")
    )

    return Response(
        {
            "period": period,
            "start": start.isoformat() if start else None,
            "end": end.isoformat() if end else None,
            "totals": {
                "books_completed": completed.count(),
                "pages_read": totals["pages_read"],
                "reading_minutes": totals["reading_minutes"],
                "reading_seconds": totals["reading_seconds"],
                "sessions": totals["sessions"],
                "active_days": active_days,
            },
            "streak": metrics.streaks(user),
            "categories": [{"slug": c.slug, "name": c.name, "count": c.count} for c in category_counts],
            "completed_books": [
                {
                    "user_book_id": ub.id,
                    "completed_at": ub.completed_at,
                    "rating": ub.rating,
                    "book": _book_mini(ub.book),
                }
                for ub in completed[:24]
            ],
        }
    )


@extend_schema(
    tags=["insights"],
    parameters=[OpenApiParameter("period", str, enum=["week", "month", "year"])],
    responses=dict,
)
@api_view(["GET"])
def insights_activity(request):
    user = request.user
    period = _parse_period(request, allowed=("week", "month", "year"))
    start, end = _period_range(user, period)
    lower, upper = local_day_bounds(user, start, end)
    daily = metrics.daily_activity(user, lower, upper)

    points = []
    if period == "year":
        for month in range(1, 13):
            bucket = [v for d, v in daily.items() if d.month == month]
            points.append(
                {
                    "date": date(start.year, month, 1).isoformat(),
                    "minutes": sum(v["seconds"] for v in bucket) // 60,
                    "pages": sum(v["pages"] for v in bucket),
                    "sessions": sum(v["sessions"] for v in bucket),
                }
            )
        granularity = "month"
    else:
        day = start
        while day <= end:
            v = daily.get(day, {"seconds": 0, "pages": 0, "sessions": 0})
            points.append(
                {
                    "date": day.isoformat(),
                    "minutes": v["seconds"] // 60,
                    "pages": v["pages"],
                    "sessions": v["sessions"],
                }
            )
            day += timedelta(days=1)
        granularity = "day"

    return Response(
        {
            "period": period,
            "start": start.isoformat(),
            "end": end.isoformat(),
            "granularity": granularity,
            "points": points,
        }
    )


@extend_schema(
    tags=["insights"],
    parameters=[OpenApiParameter("days", int, description="Days back from today (7-400, default 365)")],
    responses=dict,
)
@api_view(["GET"])
def insights_calendar(request):
    try:
        days = max(7, min(400, int(request.query_params.get("days", 365))))
    except ValueError as exc:
        raise ValidationError({"days": ["Phải là số nguyên."]}) from exc
    return Response(metrics.calendar(request.user, days))


@extend_schema(
    tags=["insights"],
    parameters=[OpenApiParameter("period", str, enum=list(PERIODS), description="Default: all")],
    responses=dict,
)
@api_view(["GET"])
def insights_highlights(request):
    """Data-backed observations for the period; only those with enough evidence are returned."""
    user = request.user
    period = _parse_period(request, default="all")
    start, end = _period_range(user, period)
    lower, upper = local_day_bounds(user, start, end) if start else (None, None)
    return Response({"highlights": metrics.highlights(user, lower, upper)})
