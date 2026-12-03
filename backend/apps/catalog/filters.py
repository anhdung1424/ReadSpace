import django_filters
from django.db.models import Q

from .models import Book, normalize_isbn


class BookFilter(django_filters.FilterSet):
    search = django_filters.CharFilter(method="filter_search")
    category = django_filters.CharFilter(method="filter_category")
    language = django_filters.CharFilter(field_name="language", lookup_expr="iexact")

    class Meta:
        model = Book
        fields = ["search", "category", "language"]

    def filter_search(self, queryset, name, value):
        term = value.strip()
        if not term:
            return queryset
        # Accent-insensitive (unaccent) so "so do" finds "Số đỏ".
        query = (
            Q(title__unaccent__icontains=term)
            | Q(subtitle__unaccent__icontains=term)
            | Q(original_title__unaccent__icontains=term)
            | Q(authors__name__unaccent__icontains=term)
        )
        isbn = normalize_isbn(term)
        if len(isbn) in (10, 13) and isbn[:-1].isdigit():
            query |= Q(isbn_10=isbn) | Q(isbn_13=isbn)
        matching_ids = queryset.filter(query).values("id")
        return queryset.filter(id__in=matching_ids)

    def filter_category(self, queryset, name, value):
        value = value.strip()
        if not value:
            return queryset
        if value.isdigit():
            return queryset.filter(categories__id=int(value))
        return queryset.filter(categories__slug=value)
