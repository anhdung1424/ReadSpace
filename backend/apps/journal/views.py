from django_filters.rest_framework import DjangoFilterBackend
from drf_spectacular.utils import extend_schema
from rest_framework import viewsets

from .models import JournalEntry, Quote
from .serializers import JournalEntrySerializer, QuoteSerializer


@extend_schema(tags=["journal"])
class JournalEntryViewSet(viewsets.ModelViewSet):
    serializer_class = JournalEntrySerializer
    filter_backends = [DjangoFilterBackend]
    filterset_fields = ["user_book"]
    http_method_names = ["get", "post", "patch", "delete", "head", "options"]

    def get_queryset(self):
        if getattr(self, "swagger_fake_view", False):  # schema generation
            return JournalEntry.objects.none()
        return (
            JournalEntry.objects.filter(user=self.request.user)
            .select_related("user_book__book")
            .prefetch_related("user_book__book__authors")
            .order_by("-created_at")
        )

    def perform_create(self, serializer):
        serializer.save(user=self.request.user)


@extend_schema(tags=["journal"])
class QuoteViewSet(viewsets.ModelViewSet):
    serializer_class = QuoteSerializer
    filter_backends = [DjangoFilterBackend]
    filterset_fields = ["user_book"]
    http_method_names = ["get", "post", "patch", "delete", "head", "options"]

    def get_queryset(self):
        if getattr(self, "swagger_fake_view", False):  # schema generation
            return Quote.objects.none()
        return (
            Quote.objects.filter(user_book__user=self.request.user)
            .select_related("user_book__book")
            .prefetch_related("user_book__book__authors")
            .order_by("-created_at")
        )
