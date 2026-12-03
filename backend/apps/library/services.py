"""Library domain operations. Views stay thin; rules live here."""

from __future__ import annotations

from django.db import transaction
from django.utils import timezone
from rest_framework.exceptions import ValidationError

from apps.catalog.models import Book
from apps.core.exceptions import ConflictError

from .models import UserBook

OPEN_SESSION_STATUSES = ("ACTIVE", "PAUSED")


def validate_page(book: Book, page: int, field: str = "current_page") -> None:
    if page is None:
        return
    if page < 0:
        raise ValidationError({field: ["Số trang không được âm."]})
    if book.page_count and page > book.page_count:
        raise ValidationError({field: [f"Số trang không được vượt quá {book.page_count}."]})


def _apply_status(user_book: UserBook, new_status: str) -> None:
    now = timezone.now()
    old_status = user_book.status
    if new_status == old_status:
        return
    user_book.status = new_status
    if new_status == UserBook.Status.READING and user_book.started_at is None:
        user_book.started_at = now
    if new_status == UserBook.Status.COMPLETED:
        user_book.completed_at = now
        if user_book.started_at is None:
            user_book.started_at = now
        if user_book.book.page_count:
            user_book.current_page = user_book.book.page_count
    elif old_status == UserBook.Status.COMPLETED:
        # Explicit user action to reopen the book: completion no longer applies.
        user_book.completed_at = None


@transaction.atomic
def add_to_library(*, user, book: Book, status: str = UserBook.Status.WANT_TO_READ) -> tuple[UserBook, bool]:
    """Add a book. Returns (user_book, created). Restores an archived entry."""
    existing = (
        UserBook.objects.select_for_update().select_related("book").filter(user=user, book=book).first()
    )
    if existing and existing.archived_at is None:
        raise ConflictError(
            "Cuốn sách này đã có trong thư viện của bạn.",
            code="already_in_library",
            details={"user_book_id": existing.id},
        )
    if existing:
        existing.archived_at = None
        _apply_status(existing, status)
        existing.save()
        return existing, False

    user_book = UserBook(user=user, book=book, status=UserBook.Status.WANT_TO_READ)
    _apply_status(user_book, status)
    user_book.save()
    return user_book, True


@transaction.atomic
def update_user_book(user_book: UserBook, *, data: dict) -> UserBook:
    user_book = UserBook.objects.select_for_update().select_related("book").get(pk=user_book.pk)
    if "status" in data:
        _apply_status(user_book, data["status"])
    if "current_page" in data and data["current_page"] is not None:
        validate_page(user_book.book, data["current_page"])
        user_book.current_page = data["current_page"]
    if "rating" in data:
        user_book.rating = data["rating"]
    user_book.save()
    return user_book


@transaction.atomic
def archive_user_book(user_book: UserBook) -> None:
    user_book = UserBook.objects.select_for_update().get(pk=user_book.pk)
    if user_book.sessions.filter(status__in=OPEN_SESSION_STATUSES).exists():
        raise ConflictError(
            "Hãy kết thúc hoặc huỷ phiên đọc đang mở trước khi gỡ sách khỏi thư viện.",
            code="session_open",
        )
    user_book.archived_at = timezone.now()
    user_book.save(update_fields=["archived_at", "updated_at"])
