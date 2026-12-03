from rest_framework import serializers

from apps.core.timeutils import local_today, month_bounds, week_bounds
from apps.insights.metrics import metric_value

from .models import ReadingGoal


class GoalProgressSerializer(serializers.Serializer):
    current = serializers.IntegerField()
    target = serializers.IntegerField()
    percent = serializers.IntegerField()
    is_complete = serializers.BooleanField()
    is_current_window = serializers.BooleanField()
    days_remaining = serializers.IntegerField()


def goal_progress(goal: ReadingGoal, user) -> dict:
    current = metric_value(user, goal.metric, goal.start_date, goal.end_date)
    today = local_today(user)
    in_window = goal.start_date <= today <= goal.end_date
    if today < goal.start_date:
        days_remaining = (goal.end_date - goal.start_date).days + 1
    elif today > goal.end_date:
        days_remaining = 0
    else:
        days_remaining = (goal.end_date - today).days + 1
    return {
        "current": current,
        "target": goal.target_value,
        "percent": min(100, round(current * 100 / goal.target_value)) if goal.target_value else 0,
        "is_complete": current >= goal.target_value,
        "is_current_window": in_window,
        "days_remaining": days_remaining,
    }


class ReadingGoalSerializer(serializers.ModelSerializer):
    progress = serializers.SerializerMethodField()

    class Meta:
        model = ReadingGoal
        fields = [
            "id",
            "metric",
            "period",
            "target_value",
            "start_date",
            "end_date",
            "is_archived",
            "progress",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ["id", "progress", "created_at", "updated_at"]

    def get_progress(self, obj) -> GoalProgressSerializer:
        return goal_progress(obj, self.context["request"].user)

    def validate_target_value(self, value: int) -> int:
        if value <= 0:
            raise serializers.ValidationError("Mục tiêu phải là số nguyên dương.")
        if value > 100000:
            raise serializers.ValidationError("Mục tiêu quá lớn.")
        return value

    def validate(self, attrs):
        instance = self.instance
        period = attrs.get("period", getattr(instance, "period", None))
        metric = attrs.get("metric", getattr(instance, "metric", None))
        start = attrs.get("start_date", getattr(instance, "start_date", None))
        end = attrs.get("end_date", getattr(instance, "end_date", None))
        archived = attrs.get("is_archived", getattr(instance, "is_archived", False))

        if start and end:
            expected = week_bounds(start) if period == ReadingGoal.Period.WEEKLY else month_bounds(start)
            if (start, end) != expected:
                label = (
                    "tuần (Thứ Hai – Chủ Nhật)"
                    if period == ReadingGoal.Period.WEEKLY
                    else "tháng (ngày 1 – ngày cuối tháng)"
                )
                raise serializers.ValidationError(
                    {"start_date": [f"Khoảng thời gian phải trùng với một {label}."]}
                )

        if not archived:
            user = self.context["request"].user
            duplicates = ReadingGoal.objects.filter(
                user=user, metric=metric, period=period, start_date=start, is_archived=False
            )
            if instance is not None:
                duplicates = duplicates.exclude(pk=instance.pk)
            if duplicates.exists():
                raise serializers.ValidationError(
                    {"non_field_errors": ["Bạn đã có mục tiêu tương tự cho khoảng thời gian này."]}
                )
        return attrs
