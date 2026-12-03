from django.db import models
from django.db.models import Q
from django.utils import timezone


class ReadingSession(models.Model):
    """A timed reading session. Timing is server-authoritative.

    accumulated_seconds         completed running segments
    current_segment_started_at  non-null only while ACTIVE
    duration_seconds            final active duration, set on COMPLETED
    """

    class Status(models.TextChoices):
        ACTIVE = "ACTIVE", "Đang đọc"
        PAUSED = "PAUSED", "Tạm dừng"
        COMPLETED = "COMPLETED", "Hoàn thành"
        CANCELLED = "CANCELLED", "Đã huỷ"

    OPEN_STATUSES = (Status.ACTIVE, Status.PAUSED)

    user_book = models.ForeignKey("library.UserBook", on_delete=models.CASCADE, related_name="sessions")
    status = models.CharField(max_length=10, choices=Status.choices, default=Status.ACTIVE)
    started_at = models.DateTimeField()
    current_segment_started_at = models.DateTimeField(null=True, blank=True)
    ended_at = models.DateTimeField(null=True, blank=True)
    accumulated_seconds = models.PositiveIntegerField(default=0)
    duration_seconds = models.PositiveIntegerField(null=True, blank=True)
    pages_start = models.PositiveIntegerField(default=0)
    pages_end = models.PositiveIntegerField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-started_at"]
        constraints = [
            models.CheckConstraint(
                condition=(Q(status="ACTIVE") & Q(current_segment_started_at__isnull=False))
                | (~Q(status="ACTIVE") & Q(current_segment_started_at__isnull=True)),
                name="reading_session_segment_matches_status",
            ),
            models.CheckConstraint(
                condition=~Q(status="COMPLETED")
                | (Q(ended_at__isnull=False) & Q(duration_seconds__isnull=False)),
                name="reading_session_completed_has_duration",
            ),
            models.CheckConstraint(
                condition=Q(pages_end__isnull=True) | Q(pages_end__gte=models.F("pages_start")),
                name="reading_session_pages_end_gte_start",
            ),
        ]
        indexes = [
            models.Index(fields=["user_book", "status"]),
            models.Index(fields=["status", "ended_at"]),
        ]

    def __str__(self) -> str:
        return f"Session {self.pk} ({self.status})"

    def elapsed_seconds(self, now=None) -> int:
        """Active reading time so far (paused intervals excluded)."""
        if self.status == self.Status.COMPLETED and self.duration_seconds is not None:
            return self.duration_seconds
        total = self.accumulated_seconds
        if self.status == self.Status.ACTIVE and self.current_segment_started_at:
            now = now or timezone.now()
            total += max(0, int((now - self.current_segment_started_at).total_seconds()))
        return total

    @property
    def pages_read(self) -> int:
        if self.pages_end is None:
            return 0
        return max(0, self.pages_end - self.pages_start)
