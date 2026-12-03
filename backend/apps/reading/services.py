"""Reading-session state machine.

    NoSession --start--> ACTIVE <--pause/resume--> PAUSED
    ACTIVE|PAUSED --finish--> COMPLETED
    ACTIVE|PAUSED --cancel--> CANCELLED

Invariants:
- At most one open (ACTIVE or PAUSED) session per user. Enforced by locking the
  user's row (SELECT ... FOR UPDATE) so concurrent starts serialize.
- All durations come from server timestamps; clients never submit durations.
- Every transition runs inside a transaction and re-reads the session row under lock.
"""

from __future__ import annotations

from django.contrib.auth import get_user_model
from django.db import transaction
from django.utils import timezone
from rest_framework.exceptions import ValidationError

from apps.core.exceptions import ConflictError, DomainError
from apps.library.models import UserBook
from apps.library.services import validate_page

from .models import ReadingSession

Status = ReadingSession.Status

STARTABLE_BOOK_STATUSES = {UserBook.Status.WANT_TO_READ, UserBook.Status.READING, UserBook.Status.PAUSED}


def get_open_session(user) -> ReadingSession | None:
    return (
        ReadingSession.objects.filter(user_book__user=user, status__in=ReadingSession.OPEN_STATUSES)
        .select_related("user_book__book")
        .prefetch_related("user_book__book__authors")
        .first()
    )


def _lock_user(user) -> None:
    get_user_model().objects.select_for_update().filter(pk=user.pk).first()


def _lock_session(user, session_id: int) -> ReadingSession:
    session = (
        ReadingSession.objects.select_for_update(of=("self",))
        .select_related("user_book__book")
        .filter(pk=session_id, user_book__user=user)
        .first()
    )
    if session is None:
        # Same response whether it doesn't exist or belongs to someone else.
        raise DomainError("Không tìm thấy phiên đọc.", code="not_found", status_code=404)
    return session


def _invalid_transition(session: ReadingSession, action: str) -> DomainError:
    return ConflictError(
        f"Không thể {action} phiên đọc ở trạng thái hiện tại.",
        code="invalid_transition",
        details={"status": session.status},
    )


@transaction.atomic
def start_session(user, user_book: UserBook, pages_start: int | None = None) -> ReadingSession:
    _lock_user(user)
    user_book = UserBook.objects.select_for_update().select_related("book").get(pk=user_book.pk, user=user)
    if user_book.archived_at is not None:
        raise DomainError("Sách này không còn trong thư viện.", code="book_archived")
    if user_book.status not in STARTABLE_BOOK_STATUSES:
        raise DomainError(
            "Chỉ có thể bắt đầu đọc sách ở trạng thái Muốn đọc, Đang đọc hoặc Tạm dừng.",
            code="book_not_startable",
        )
    if ReadingSession.objects.filter(user_book__user=user, status__in=ReadingSession.OPEN_STATUSES).exists():
        raise ConflictError("Bạn đang có một phiên đọc khác chưa kết thúc.", code="session_already_open")

    if pages_start is None:
        pages_start = user_book.current_page
    validate_page(user_book.book, pages_start, field="pages_start")

    now = timezone.now()
    if user_book.status != UserBook.Status.READING:
        user_book.status = UserBook.Status.READING
        if user_book.started_at is None:
            user_book.started_at = now
        user_book.save(update_fields=["status", "started_at", "updated_at"])

    return ReadingSession.objects.create(
        user_book=user_book,
        status=Status.ACTIVE,
        started_at=now,
        current_segment_started_at=now,
        pages_start=pages_start,
    )


@transaction.atomic
def pause_session(user, session_id: int) -> ReadingSession:
    session = _lock_session(user, session_id)
    if session.status != Status.ACTIVE:
        raise _invalid_transition(session, "tạm dừng")
    session.accumulated_seconds = session.elapsed_seconds(timezone.now())
    session.current_segment_started_at = None
    session.status = Status.PAUSED
    session.save(update_fields=["accumulated_seconds", "current_segment_started_at", "status", "updated_at"])
    return session


@transaction.atomic
def resume_session(user, session_id: int) -> ReadingSession:
    session = _lock_session(user, session_id)
    if session.status != Status.PAUSED:
        raise _invalid_transition(session, "tiếp tục")
    session.current_segment_started_at = timezone.now()
    session.status = Status.ACTIVE
    session.save(update_fields=["current_segment_started_at", "status", "updated_at"])
    return session


@transaction.atomic
def finish_session(user, session_id: int, pages_end: int | None = None) -> ReadingSession:
    session = _lock_session(user, session_id)
    if session.status not in ReadingSession.OPEN_STATUSES:
        raise _invalid_transition(session, "kết thúc")

    book = session.user_book.book
    if pages_end is not None:
        validate_page(book, pages_end, field="pages_end")
        if pages_end < session.pages_start:
            raise ValidationError(
                {"pages_end": [f"Trang kết thúc không được nhỏ hơn trang bắt đầu ({session.pages_start})."]}
            )

    now = timezone.now()
    session.duration_seconds = session.elapsed_seconds(now)
    session.accumulated_seconds = session.duration_seconds
    session.current_segment_started_at = None
    session.ended_at = now
    session.pages_end = pages_end
    session.status = Status.COMPLETED
    session.save()

    if pages_end is not None:
        user_book = UserBook.objects.select_for_update().get(pk=session.user_book_id)
        user_book.current_page = pages_end
        user_book.save(update_fields=["current_page", "updated_at"])
        session.user_book = user_book
    return session


@transaction.atomic
def cancel_session(user, session_id: int) -> ReadingSession:
    session = _lock_session(user, session_id)
    if session.status not in ReadingSession.OPEN_STATUSES:
        raise _invalid_transition(session, "huỷ")
    now = timezone.now()
    # Elapsed time is retained for audit but cancelled sessions never count in metrics.
    session.accumulated_seconds = session.elapsed_seconds(now)
    session.current_segment_started_at = None
    session.ended_at = now
    session.status = Status.CANCELLED
    session.save()
    return session
