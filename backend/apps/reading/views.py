from django_filters.rest_framework import DjangoFilterBackend
from drf_spectacular.utils import OpenApiExample, extend_schema, extend_schema_view
from rest_framework import mixins, status, viewsets
from rest_framework.decorators import action
from rest_framework.response import Response

from apps.core.exceptions import DomainError
from apps.library.models import UserBook

from . import services
from .models import ReadingSession
from .serializers import FinishSessionSerializer, ReadingSessionSerializer, StartSessionSerializer


@extend_schema_view(
    list=extend_schema(tags=["reading"]),
    retrieve=extend_schema(tags=["reading"]),
)
class ReadingSessionViewSet(mixins.ListModelMixin, mixins.RetrieveModelMixin, viewsets.GenericViewSet):
    serializer_class = ReadingSessionSerializer
    lookup_value_regex = r"\d+"
    filter_backends = [DjangoFilterBackend]
    filterset_fields = ["user_book", "status"]

    def get_queryset(self):
        if getattr(self, "swagger_fake_view", False):  # schema generation
            return ReadingSession.objects.none()
        return (
            ReadingSession.objects.filter(user_book__user=self.request.user)
            .select_related("user_book__book")
            .prefetch_related("user_book__book__authors", "user_book__book__categories")
            .order_by("-started_at")
        )

    @extend_schema(
        tags=["reading"],
        request=StartSessionSerializer,
        responses={201: ReadingSessionSerializer},
        examples=[OpenApiExample("Start", value={"user_book_id": 17, "pages_start": 65}, request_only=True)],
    )
    def create(self, request):
        serializer = StartSessionSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user_book = UserBook.objects.filter(
            pk=serializer.validated_data["user_book_id"], user=request.user
        ).first()
        if user_book is None:
            raise DomainError("Không tìm thấy sách trong thư viện.", code="not_found", status_code=404)
        session = services.start_session(
            request.user, user_book, serializer.validated_data.get("pages_start")
        )
        return Response(ReadingSessionSerializer(session).data, status=status.HTTP_201_CREATED)

    @extend_schema(tags=["reading"], responses={200: ReadingSessionSerializer, 204: None})
    @action(detail=False, methods=["get"])
    def active(self, request):
        session = services.get_open_session(request.user)
        if session is None:
            return Response(status=status.HTTP_204_NO_CONTENT)
        return Response(ReadingSessionSerializer(session).data)

    @extend_schema(tags=["reading"], request=None, responses=ReadingSessionSerializer)
    @action(detail=True, methods=["post"])
    def pause(self, request, pk=None):
        return Response(ReadingSessionSerializer(services.pause_session(request.user, int(pk))).data)

    @extend_schema(tags=["reading"], request=None, responses=ReadingSessionSerializer)
    @action(detail=True, methods=["post"])
    def resume(self, request, pk=None):
        return Response(ReadingSessionSerializer(services.resume_session(request.user, int(pk))).data)

    @extend_schema(
        tags=["reading"],
        request=FinishSessionSerializer,
        responses=ReadingSessionSerializer,
        examples=[OpenApiExample("Finish", value={"pages_end": 82}, request_only=True)],
    )
    @action(detail=True, methods=["post"])
    def finish(self, request, pk=None):
        serializer = FinishSessionSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        session = services.finish_session(request.user, int(pk), serializer.validated_data.get("pages_end"))
        return Response(ReadingSessionSerializer(session).data)

    @extend_schema(tags=["reading"], request=None, responses=ReadingSessionSerializer)
    @action(detail=True, methods=["post"])
    def cancel(self, request, pk=None):
        return Response(ReadingSessionSerializer(services.cancel_session(request.user, int(pk))).data)
