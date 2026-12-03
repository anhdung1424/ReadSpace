from django.db import IntegrityError, transaction
from django_filters.rest_framework import DjangoFilterBackend
from drf_spectacular.utils import extend_schema, extend_schema_view
from rest_framework import viewsets

from apps.core.exceptions import ConflictError

from .models import ReadingGoal
from .serializers import ReadingGoalSerializer


@extend_schema_view(
    list=extend_schema(tags=["goals"]),
    retrieve=extend_schema(tags=["goals"]),
    create=extend_schema(tags=["goals"]),
    partial_update=extend_schema(tags=["goals"]),
    destroy=extend_schema(tags=["goals"]),
)
class ReadingGoalViewSet(viewsets.ModelViewSet):
    serializer_class = ReadingGoalSerializer
    filter_backends = [DjangoFilterBackend]
    filterset_fields = ["is_archived", "metric", "period"]
    pagination_class = None
    http_method_names = ["get", "post", "patch", "delete", "head", "options"]

    def get_queryset(self):
        if getattr(self, "swagger_fake_view", False):  # schema generation
            return ReadingGoal.objects.none()
        return ReadingGoal.objects.filter(user=self.request.user).order_by(
            "is_archived", "-start_date", "metric"
        )

    def perform_create(self, serializer):
        try:
            with transaction.atomic():
                serializer.save(user=self.request.user)
        except IntegrityError as exc:
            raise ConflictError(
                "Bạn đã có mục tiêu tương tự cho khoảng thời gian này.", code="duplicate_goal"
            ) from exc

    def perform_update(self, serializer):
        try:
            with transaction.atomic():
                serializer.save()
        except IntegrityError as exc:
            raise ConflictError(
                "Bạn đã có mục tiêu tương tự cho khoảng thời gian này.", code="duplicate_goal"
            ) from exc
