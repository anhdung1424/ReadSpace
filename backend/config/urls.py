from django.conf import settings
from django.contrib import admin
from django.urls import include, path
from drf_spectacular.views import SpectacularAPIView, SpectacularSwaggerView
from rest_framework.routers import DefaultRouter

from apps.accounts.urls import auth_urlpatterns, user_urlpatterns
from apps.catalog.views import AuthorListView, BookViewSet, CategoryListView, CategoryShelvesView
from apps.core.views import health, health_db
from apps.goals.views import ReadingGoalViewSet
from apps.insights.views import (
    dashboard_summary,
    insights_activity,
    insights_calendar,
    insights_highlights,
    insights_overview,
)
from apps.journal.views import JournalEntryViewSet, QuoteViewSet
from apps.library.views import UserBookViewSet
from apps.reading.views import ReadingSessionViewSet

router = DefaultRouter()
router.include_root_view = False
router.register("books", BookViewSet, basename="book")
router.register("library", UserBookViewSet, basename="library")
router.register("reading-sessions", ReadingSessionViewSet, basename="reading-session")
router.register("goals", ReadingGoalViewSet, basename="goal")
router.register("journal/entries", JournalEntryViewSet, basename="journal-entry")
router.register("journal/quotes", QuoteViewSet, basename="journal-quote")

api_v1 = [
    path("health/", health, name="health"),
    path("health/db/", health_db, name="health-db"),
    path("auth/", include(auth_urlpatterns)),
    path("users/", include(user_urlpatterns)),
    path("categories/", CategoryListView.as_view(), name="category-list"),
    path("categories/shelves/", CategoryShelvesView.as_view(), name="category-shelves"),
    path("authors/", AuthorListView.as_view(), name="author-list"),
    path("dashboard/summary/", dashboard_summary, name="dashboard-summary"),
    path("insights/overview/", insights_overview, name="insights-overview"),
    path("insights/activity/", insights_activity, name="insights-activity"),
    path("insights/calendar/", insights_calendar, name="insights-calendar"),
    path("insights/highlights/", insights_highlights, name="insights-highlights"),
    path("", include(router.urls)),
]

urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/v1/", include(api_v1)),
]

if settings.DEBUG:
    urlpatterns += [
        path("api/v1/schema/", SpectacularAPIView.as_view(), name="schema"),
        path("api/v1/docs/", SpectacularSwaggerView.as_view(url_name="schema"), name="swagger-ui"),
    ]
