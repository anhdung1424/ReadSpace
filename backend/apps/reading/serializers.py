from django.utils import timezone
from rest_framework import serializers

from apps.catalog.serializers import BookCompactSerializer
from apps.library.models import UserBook

from .models import ReadingSession


class SessionUserBookSerializer(serializers.ModelSerializer):
    book = BookCompactSerializer(read_only=True)

    class Meta:
        model = UserBook
        fields = ["id", "status", "current_page", "book"]


class ReadingSessionSerializer(serializers.ModelSerializer):
    user_book = SessionUserBookSerializer(read_only=True)
    elapsed_seconds = serializers.SerializerMethodField()
    pages_read = serializers.IntegerField(read_only=True)
    server_time = serializers.SerializerMethodField()

    class Meta:
        model = ReadingSession
        fields = [
            "id",
            "user_book",
            "status",
            "started_at",
            "current_segment_started_at",
            "ended_at",
            "accumulated_seconds",
            "duration_seconds",
            "elapsed_seconds",
            "pages_start",
            "pages_end",
            "pages_read",
            "server_time",
        ]
        read_only_fields = fields

    def _now(self):
        if "now" not in self.context:
            self.context["now"] = timezone.now()
        return self.context["now"]

    def get_elapsed_seconds(self, obj) -> int:
        return obj.elapsed_seconds(self._now())

    def get_server_time(self, obj) -> str:
        return self._now().isoformat()


class StartSessionSerializer(serializers.Serializer):
    user_book_id = serializers.IntegerField()
    pages_start = serializers.IntegerField(min_value=0, required=False)


class FinishSessionSerializer(serializers.Serializer):
    pages_end = serializers.IntegerField(min_value=0, required=False, allow_null=True)
