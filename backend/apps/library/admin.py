from django.contrib import admin

from .models import UserBook


@admin.register(UserBook)
class UserBookAdmin(admin.ModelAdmin):
    """Operational view only (status/progress); no personal writing is shown here."""

    list_display = ["id", "user", "book", "status", "current_page", "added_at", "archived_at"]
    list_filter = ["status"]
    raw_id_fields = ["user", "book"]
    search_fields = ["user__email", "book__title"]
