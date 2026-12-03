from django.conf import settings
from django.db import models
from django.db.models import Q


class UserBook(models.Model):
    """One reader's private relationship with a catalog book."""

    class Status(models.TextChoices):
        WANT_TO_READ = "WANT_TO_READ", "Muốn đọc"
        READING = "READING", "Đang đọc"
        COMPLETED = "COMPLETED", "Đã đọc xong"
        PAUSED = "PAUSED", "Tạm dừng"
        DROPPED = "DROPPED", "Bỏ dở"

    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="library")
    book = models.ForeignKey("catalog.Book", on_delete=models.PROTECT, related_name="user_books")
    status = models.CharField(max_length=20, choices=Status.choices, default=Status.WANT_TO_READ)
    current_page = models.PositiveIntegerField(default=0)
    rating = models.PositiveSmallIntegerField(null=True, blank=True)
    added_at = models.DateTimeField(auto_now_add=True)
    started_at = models.DateTimeField(null=True, blank=True)
    completed_at = models.DateTimeField(null=True, blank=True)
    # Removal = archive. Sessions, journal entries and quotes are preserved.
    archived_at = models.DateTimeField(null=True, blank=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(fields=["user", "book"], name="library_userbook_unique_user_book"),
            models.CheckConstraint(
                condition=Q(rating__isnull=True) | Q(rating__gte=1, rating__lte=5),
                name="library_userbook_rating_1_5",
            ),
            models.CheckConstraint(
                condition=Q(current_page__gte=0), name="library_userbook_current_page_non_negative"
            ),
            models.CheckConstraint(
                condition=Q(status="COMPLETED", completed_at__isnull=False) | ~Q(status="COMPLETED"),
                name="library_userbook_completed_has_date",
            ),
        ]
        indexes = [
            models.Index(fields=["user", "status"]),
            models.Index(fields=["user", "-added_at"]),
            models.Index(fields=["user", "completed_at"]),
        ]

    def __str__(self) -> str:
        return f"{self.user_id}:{self.book_id} ({self.status})"

    @property
    def progress_percent(self) -> int | None:
        page_count = self.book.page_count
        if not page_count:
            return None
        return min(100, round(self.current_page * 100 / page_count))
