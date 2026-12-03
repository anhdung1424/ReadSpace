from rest_framework import serializers

from .models import Author, Book, Category


class AuthorSerializer(serializers.ModelSerializer):
    class Meta:
        model = Author
        fields = ["id", "name"]


class CategorySerializer(serializers.ModelSerializer):
    book_count = serializers.IntegerField(read_only=True, required=False)

    class Meta:
        model = Category
        fields = ["id", "name", "slug", "book_count"]


class LibraryEntrySerializer(serializers.Serializer):
    """The requesting user's own library record for a book (never other users')."""

    id = serializers.IntegerField()
    status = serializers.CharField()


class BookListSerializer(serializers.ModelSerializer):
    authors = AuthorSerializer(many=True, read_only=True)
    categories = CategorySerializer(many=True, read_only=True)
    library_entry = serializers.SerializerMethodField()

    class Meta:
        model = Book
        fields = [
            "id",
            "title",
            "subtitle",
            "authors",
            "categories",
            "cover_url",
            "cover_color",
            "page_count",
            "language",
            "published_date",
            "library_entry",
        ]

    def get_library_entry(self, obj) -> dict | None:
        entry_id = getattr(obj, "library_entry_id", None)
        if not entry_id:
            return None
        return {"id": entry_id, "status": obj.library_entry_status}


class BookDetailSerializer(BookListSerializer):
    class Meta(BookListSerializer.Meta):
        fields = BookListSerializer.Meta.fields + [
            "original_title",
            "cover_from_original",
            "source_url",
            "description",
            "publisher",
            "isbn_10",
            "isbn_13",
            "source",
        ]


class BookCompactSerializer(serializers.ModelSerializer):
    """Embedded representation used by library, sessions, journal."""

    authors = AuthorSerializer(many=True, read_only=True)
    categories = CategorySerializer(many=True, read_only=True)

    class Meta:
        model = Book
        fields = [
            "id",
            "title",
            "subtitle",
            "authors",
            "categories",
            "cover_url",
            "cover_color",
            "page_count",
            "language",
        ]
