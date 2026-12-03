from django.contrib import admin

from .models import Author, Book, Category


@admin.register(Author)
class AuthorAdmin(admin.ModelAdmin):
    search_fields = ["name"]
    list_display = ["name", "created_at"]


@admin.register(Category)
class CategoryAdmin(admin.ModelAdmin):
    list_display = ["name", "slug"]
    prepopulated_fields = {"slug": ["name"]}
    search_fields = ["name"]


@admin.register(Book)
class BookAdmin(admin.ModelAdmin):
    list_display = ["title", "author_names", "language", "page_count", "source", "created_at"]
    list_filter = ["source", "language", "categories"]
    search_fields = ["title", "subtitle", "isbn_10", "isbn_13", "authors__name"]
    autocomplete_fields = ["authors"]
    filter_horizontal = ["categories"]
    readonly_fields = ["created_at", "updated_at"]

    def get_queryset(self, request):
        return super().get_queryset(request).prefetch_related("authors")

    @admin.display(description="Tác giả")
    def author_names(self, obj):
        return ", ".join(a.name for a in obj.authors.all())
