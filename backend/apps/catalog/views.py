from django.db.models import Case, Count, IntegerField, OuterRef, Subquery, Value, When
from django_filters.rest_framework import DjangoFilterBackend
from drf_spectacular.utils import OpenApiParameter, extend_schema, extend_schema_view
from rest_framework import filters, generics, viewsets
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.library.models import UserBook

from .filters import BookFilter
from .models import Author, Book, Category
from .serializers import AuthorSerializer, BookDetailSerializer, BookListSerializer, CategorySerializer


def annotate_library_entry(queryset, user):
    """Attach the *requesting* user's own library entry, if any, in a single query."""
    if not user or not user.is_authenticated:
        return queryset
    own = UserBook.objects.filter(user=user, book=OuterRef("pk"), archived_at__isnull=True)
    return queryset.annotate(
        library_entry_id=Subquery(own.values("id")[:1]),
        library_entry_status=Subquery(own.values("status")[:1]),
    )


@extend_schema_view(
    list=extend_schema(
        tags=["catalog"],
        parameters=[
            OpenApiParameter("search", str, description="Title, author or ISBN (accent-insensitive)"),
            OpenApiParameter("category", str, description="Category slug or id"),
            OpenApiParameter("language", str, description="ISO 639-1 language code"),
            OpenApiParameter("ordering", str, enum=["title", "-created_at"]),
        ],
    ),
    retrieve=extend_schema(tags=["catalog"]),
)
class BookViewSet(viewsets.ReadOnlyModelViewSet):
    permission_classes = [AllowAny]
    filterset_class = BookFilter
    filter_backends = [DjangoFilterBackend, filters.OrderingFilter]
    ordering_fields = ["title", "created_at"]
    ordering = ["title"]

    def get_queryset(self):
        qs = Book.objects.prefetch_related("authors", "categories")
        return annotate_library_entry(qs, self.request.user)

    def get_serializer_class(self):
        return BookDetailSerializer if self.action == "retrieve" else BookListSerializer

    def retrieve(self, request, *args, **kwargs):
        book = self.get_object()
        data = self.get_serializer(book).data
        category_ids = [c.id for c in book.categories.all()]
        related = []
        if category_ids:
            related_qs = annotate_library_entry(
                Book.objects.filter(categories__id__in=category_ids)
                .exclude(id=book.id)
                .annotate(shared=Count("categories"))
                .prefetch_related("authors", "categories"),
                request.user,
            ).order_by("-shared", "title")[:6]
            related = BookListSerializer(related_qs, many=True, context=self.get_serializer_context()).data
        data["related"] = related
        return Response(data)


@extend_schema(tags=["catalog"])
class CategoryListView(generics.ListAPIView):
    permission_classes = [AllowAny]
    serializer_class = CategorySerializer
    pagination_class = None
    filter_backends = []

    def get_queryset(self):
        return Category.objects.annotate(book_count=Count("books")).order_by("name")


@extend_schema(tags=["catalog"])
class AuthorListView(generics.ListAPIView):
    permission_classes = [AllowAny]
    serializer_class = AuthorSerializer
    filter_backends = [filters.SearchFilter]
    search_fields = ["name"]
    queryset = Author.objects.order_by("name")


@extend_schema(
    tags=["catalog"],
    parameters=[OpenApiParameter("per", int, description="Books per shelf (1-16, default 10)")],
    responses=dict,
)
class CategoryShelvesView(APIView):
    """Every category with its first books — one request renders the Discover shelves."""

    permission_classes = [AllowAny]

    def get(self, request):
        try:
            per = max(1, min(16, int(request.query_params.get("per", 10))))
        except ValueError:
            per = 10
        categories = (
            Category.objects.annotate(book_count=Count("books")).filter(book_count__gt=0).order_by("name")
        )
        shelves = []
        for category in categories:
            books = (
                annotate_library_entry(
                    Book.objects.filter(categories=category).prefetch_related("authors", "categories"),
                    request.user,
                )
                .annotate(
                    has_cover=Case(
                        When(cover_url="", then=Value(0)), default=Value(1), output_field=IntegerField()
                    )
                )
                .order_by("-has_cover", "title")[:per]
            )
            shelves.append(
                {
                    **CategorySerializer(category).data,
                    "books": BookListSerializer(books, many=True, context={"request": request}).data,
                }
            )
        return Response(shelves)
