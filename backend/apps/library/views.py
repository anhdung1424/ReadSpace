import django_filters
from django.db.models import Count, F, FloatField, Q
from django.db.models.functions import Cast, NullIf
from django_filters.rest_framework import DjangoFilterBackend
from drf_spectacular.utils import OpenApiParameter, extend_schema, extend_schema_view
from rest_framework import filters, mixins, status, viewsets
from rest_framework.decorators import action
from rest_framework.response import Response

from .models import UserBook
from .serializers import (
    LibrarySummarySerializer,
    UserBookCreateSerializer,
    UserBookSerializer,
    UserBookUpdateSerializer,
)
from .services import add_to_library, archive_user_book, update_user_book


class UserBookFilter(django_filters.FilterSet):
    status = django_filters.ChoiceFilter(choices=UserBook.Status.choices)
    search = django_filters.CharFilter(method="filter_search")

    class Meta:
        model = UserBook
        fields = ["status", "search"]

    def filter_search(self, queryset, name, value):
        term = value.strip()
        if not term:
            return queryset
        ids = queryset.filter(
            Q(book__title__unaccent__icontains=term) | Q(book__authors__name__unaccent__icontains=term)
        ).values("id")
        return queryset.filter(id__in=ids)


@extend_schema_view(
    list=extend_schema(
        tags=["library"],
        parameters=[
            OpenApiParameter("ordering", str, enum=["-added_at", "title", "-updated_at", "-progress"])
        ],
    ),
    retrieve=extend_schema(tags=["library"]),
    create=extend_schema(
        tags=["library"], request=UserBookCreateSerializer, responses={201: UserBookSerializer}
    ),
    partial_update=extend_schema(
        tags=["library"], request=UserBookUpdateSerializer, responses=UserBookSerializer
    ),
    destroy=extend_schema(
        tags=["library"], description="Archive (soft-remove). Journal and quotes are kept."
    ),
)
class UserBookViewSet(
    mixins.ListModelMixin,
    mixins.RetrieveModelMixin,
    mixins.CreateModelMixin,
    mixins.UpdateModelMixin,
    mixins.DestroyModelMixin,
    viewsets.GenericViewSet,
):
    serializer_class = UserBookSerializer
    filter_backends = [DjangoFilterBackend, filters.OrderingFilter]
    filterset_class = UserBookFilter
    ordering_fields = ["added_at", "title", "updated_at", "progress"]
    ordering = ["-added_at"]
    http_method_names = ["get", "post", "patch", "delete", "head", "options"]

    def get_queryset(self):
        if getattr(self, "swagger_fake_view", False):  # schema generation
            return UserBook.objects.none()
        # Ownership: always scoped to the authenticated user.
        qs = (
            UserBook.objects.filter(user=self.request.user)
            .select_related("book")
            .prefetch_related("book__authors", "book__categories")
        )
        if self.action == "list":
            qs = qs.filter(archived_at__isnull=True).annotate(
                title=F("book__title"),
                progress=Cast(F("current_page"), FloatField()) / NullIf(F("book__page_count"), 0),
            )
        return qs

    def create(self, request, *args, **kwargs):
        serializer = UserBookCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user_book, created = add_to_library(user=request.user, **serializer.validated_data)
        return Response(
            UserBookSerializer(user_book).data,
            status=status.HTTP_201_CREATED if created else status.HTTP_200_OK,
        )

    def partial_update(self, request, *args, **kwargs):
        user_book = self.get_object()
        serializer = UserBookUpdateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user_book = update_user_book(user_book, data=serializer.validated_data)
        return Response(UserBookSerializer(user_book).data)

    def update(self, request, *args, **kwargs):
        return self.partial_update(request, *args, **kwargs)

    def destroy(self, request, *args, **kwargs):
        archive_user_book(self.get_object())
        return Response(status=status.HTTP_204_NO_CONTENT)

    @extend_schema(tags=["library"], responses=LibrarySummarySerializer)
    @action(detail=False, methods=["get"])
    def summary(self, request):
        rows = (
            UserBook.objects.filter(user=request.user, archived_at__isnull=True)
            .values("status")
            .annotate(n=Count("id"))
        )
        counts = {s: 0 for s in UserBook.Status.values}
        for row in rows:
            counts[row["status"]] = row["n"]
        return Response({"total": sum(counts.values()), **counts})
