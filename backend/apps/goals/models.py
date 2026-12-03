from django.conf import settings
from django.db import models
from django.db.models import F, Q


class ReadingGoal(models.Model):
    class Metric(models.TextChoices):
        BOOKS = "BOOKS", "Sách"
        PAGES = "PAGES", "Trang"
        MINUTES = "MINUTES", "Phút"

    class Period(models.TextChoices):
        WEEKLY = "WEEKLY", "Hằng tuần"
        MONTHLY = "MONTHLY", "Hằng tháng"

    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="goals")
    metric = models.CharField(max_length=10, choices=Metric.choices)
    period = models.CharField(max_length=10, choices=Period.choices)
    target_value = models.PositiveIntegerField()
    start_date = models.DateField()
    end_date = models.DateField()
    is_archived = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-start_date", "metric"]
        constraints = [
            models.CheckConstraint(condition=Q(target_value__gt=0), name="goals_target_positive"),
            models.CheckConstraint(condition=Q(end_date__gte=F("start_date")), name="goals_end_after_start"),
            models.UniqueConstraint(
                fields=["user", "metric", "period", "start_date"],
                condition=Q(is_archived=False),
                name="goals_unique_active_window",
            ),
        ]
        indexes = [models.Index(fields=["user", "is_archived", "-start_date"])]

    def __str__(self) -> str:
        return f"{self.metric}/{self.period} {self.target_value} ({self.start_date}..{self.end_date})"
