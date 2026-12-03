from rest_framework import serializers

from apps.catalog.models import Book
from apps.catalog.serializers import BookCompactSerializer

from .models import UserBook


class UserBookSerializer(serializers.ModelSerializer):
    book = BookCompactSerializer(read_only=True)
    progress_percent = serializers.IntegerField(read_only=True, allow_null=True)
    is_archived = serializers.SerializerMethodField()

    class Meta:
        model = UserBook
        fields = [
            "id",
            "book",
            "status",
            "current_page",
            "progress_percent",
            "rating",
            "added_at",
            "started_at",
            "completed_at",
            "updated_at",
            "is_archived",
        ]
        read_only_fields = fields

    def get_is_archived(self, obj) -> bool:
        return obj.archived_at is not None


class UserBookCreateSerializer(serializers.Serializer):
    book_id = serializers.PrimaryKeyRelatedField(queryset=Book.objects.all(), source="book")
    status = serializers.ChoiceField(choices=UserBook.Status.choices, default=UserBook.Status.WANT_TO_READ)


class UserBookUpdateSerializer(serializers.Serializer):
    status = serializers.ChoiceField(choices=UserBook.Status.choices, required=False)
    current_page = serializers.IntegerField(min_value=0, required=False)
    rating = serializers.IntegerField(min_value=1, max_value=5, required=False, allow_null=True)

    def validate(self, attrs):
        unknown = set(self.initial_data) - set(self.fields)
        if unknown:
            raise serializers.ValidationError({key: ["Trường này không được hỗ trợ."] for key in unknown})
        return attrs


class LibrarySummarySerializer(serializers.Serializer):
    total = serializers.IntegerField()
    WANT_TO_READ = serializers.IntegerField()
    READING = serializers.IntegerField()
    COMPLETED = serializers.IntegerField()
    PAUSED = serializers.IntegerField()
    DROPPED = serializers.IntegerField()
