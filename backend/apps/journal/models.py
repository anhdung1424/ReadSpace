from django.conf import settings
from django.db import models
from django.db.models import Q


class JournalEntry(models.Model):
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="journal_entries"
    )
    # SET_NULL: personal writing must survive even if a library record disappears.
    user_book = models.ForeignKey(
        "library.UserBook", on_delete=models.SET_NULL, null=True, blank=True, related_name="journal_entries"
    )
    title = models.CharField(max_length=200, blank=True)
    content = models.TextField(max_length=20000)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]
        indexes = [models.Index(fields=["user", "-created_at"])]
        verbose_name_plural = "journal entries"

    def __str__(self) -> str:
        return f"JournalEntry {self.pk}"  # never expose content in logs/admin titles


class Quote(models.Model):
    # UserBook rows are archived, never hard-deleted by the app, so quotes persist.
    user_book = models.ForeignKey("library.UserBook", on_delete=models.CASCADE, related_name="quotes")
    content = models.TextField(max_length=2000)
    page_number = models.PositiveIntegerField(null=True, blank=True)
    personal_note = models.TextField(max_length=2000, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]
        constraints = [
            models.CheckConstraint(
                condition=Q(page_number__isnull=True) | Q(page_number__gt=0),
                name="journal_quote_page_positive",
            )
        ]
        indexes = [models.Index(fields=["user_book", "-created_at"])]

    def __str__(self) -> str:
        return f"Quote {self.pk}"
