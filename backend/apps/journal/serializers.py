from rest_framework import serializers

from apps.catalog.models import Book
from apps.catalog.serializers import AuthorSerializer
from apps.library.models import UserBook

from .models import JournalEntry, Quote


class LinkedBookSerializer(serializers.ModelSerializer):
    authors = AuthorSerializer(many=True, read_only=True)

    class Meta:
        model = Book
        fields = ["id", "title", "cover_url", "page_count", "authors"]


class LinkedUserBookSerializer(serializers.ModelSerializer):
    book = LinkedBookSerializer(read_only=True)

    class Meta:
        model = UserBook
        fields = ["id", "status", "book"]


class OwnUserBookField(serializers.PrimaryKeyRelatedField):
    """Only accepts the requesting user's own library records."""

    def get_queryset(self):
        request = self.context["request"]
        return UserBook.objects.filter(user=request.user).select_related("book")

    def to_representation(self, value):
        return value.pk


def _reject_unknown(serializer: serializers.Serializer, attrs: dict) -> None:
    initial = getattr(serializer, "initial_data", {}) or {}
    writable = {name for name, field in serializer.fields.items() if not field.read_only}
    unknown = set(initial) - writable
    if unknown:
        raise serializers.ValidationError({key: ["Trường này không được hỗ trợ."] for key in unknown})


class JournalEntrySerializer(serializers.ModelSerializer):
    user_book_id = OwnUserBookField(
        source="user_book",
        required=False,
        allow_null=True,
        error_messages={"does_not_exist": "Sách không có trong thư viện của bạn."},
    )
    user_book = LinkedUserBookSerializer(read_only=True)

    class Meta:
        model = JournalEntry
        fields = ["id", "title", "content", "user_book_id", "user_book", "created_at", "updated_at"]
        read_only_fields = ["id", "user_book", "created_at", "updated_at"]

    def validate_content(self, value: str) -> str:
        if not value.strip():
            raise serializers.ValidationError("Nội dung không được để trống.")
        return value

    def validate(self, attrs):
        _reject_unknown(self, attrs)
        return attrs


class QuoteSerializer(serializers.ModelSerializer):
    user_book_id = OwnUserBookField(
        source="user_book", error_messages={"does_not_exist": "Sách không có trong thư viện của bạn."}
    )
    user_book = LinkedUserBookSerializer(read_only=True)

    class Meta:
        model = Quote
        fields = [
            "id",
            "content",
            "page_number",
            "personal_note",
            "user_book_id",
            "user_book",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ["id", "user_book", "created_at", "updated_at"]

    def validate_content(self, value: str) -> str:
        if not value.strip():
            raise serializers.ValidationError("Trích dẫn không được để trống.")
        return value

    def validate_page_number(self, value):
        if value is not None and value <= 0:
            raise serializers.ValidationError("Số trang phải lớn hơn 0.")
        return value

    def validate(self, attrs):
        _reject_unknown(self, attrs)
        user_book = attrs.get("user_book", getattr(self.instance, "user_book", None))
        page = attrs.get("page_number", getattr(self.instance, "page_number", None))
        if user_book and page and user_book.book.page_count and page > user_book.book.page_count:
            raise serializers.ValidationError(
                {"page_number": [f"Số trang không được vượt quá {user_book.book.page_count}."]}
            )
        return attrs
