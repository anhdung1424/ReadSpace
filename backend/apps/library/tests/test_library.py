import pytest
from django.db import IntegrityError

from apps.library.models import UserBook

pytestmark = pytest.mark.django_db


def add(api, book, status=None):
    payload = {"book_id": book.id}
    if status:
        payload["status"] = status
    return api.post("/api/v1/library/", payload, format="json")


def test_requires_auth(anon):
    assert anon.get("/api/v1/library/").status_code == 401


def test_add_defaults_to_want_to_read_and_duplicate_is_handled(api, book):
    res = add(api, book)
    assert res.status_code == 201
    assert res.data["status"] == "WANT_TO_READ"
    dup = add(api, book)
    assert dup.status_code == 409
    assert dup.data["error"]["code"] == "already_in_library"
    assert dup.data["error"]["details"]["user_book_id"] == res.data["id"]
    assert UserBook.objects.count() == 1


def test_unique_user_book_at_db_level(user, book):
    UserBook.objects.create(user=user, book=book)
    with pytest.raises(IntegrityError):
        UserBook.objects.create(user=user, book=book)


def test_rating_constraint_at_db_level(user, book):
    with pytest.raises(IntegrityError):
        UserBook.objects.create(user=user, book=book, rating=6)


def test_update_status_progress_rating(api, book):
    ub = add(api, book).data
    res = api.patch(
        f"/api/v1/library/{ub['id']}/", {"status": "READING", "current_page": 50, "rating": 4}, format="json"
    )
    assert res.status_code == 200
    assert res.data["status"] == "READING"
    assert res.data["current_page"] == 50
    assert res.data["progress_percent"] == 25
    assert res.data["started_at"] is not None


def test_progress_validation(api, book):
    ub = add(api, book).data
    over = api.patch(f"/api/v1/library/{ub['id']}/", {"current_page": 201}, format="json")
    assert over.status_code == 400
    assert "current_page" in over.data["error"]["details"]
    neg = api.patch(f"/api/v1/library/{ub['id']}/", {"current_page": -1}, format="json")
    assert neg.status_code == 400
    bad_rating = api.patch(f"/api/v1/library/{ub['id']}/", {"rating": 0}, format="json")
    assert bad_rating.status_code == 400
    unknown = api.patch(f"/api/v1/library/{ub['id']}/", {"user": 99}, format="json")
    assert unknown.status_code == 400


def test_unknown_page_count_shows_no_percentage(api, make_book):
    book = make_book(page_count=None)
    ub = add(api, book).data
    res = api.patch(f"/api/v1/library/{ub['id']}/", {"current_page": 999}, format="json")
    assert res.status_code == 200
    assert res.data["progress_percent"] is None


def test_complete_records_completed_at_and_reopen_clears_it(api, book):
    ub = add(api, book, "READING").data
    done = api.patch(f"/api/v1/library/{ub['id']}/", {"status": "COMPLETED"}, format="json").data
    assert done["completed_at"] is not None
    assert done["current_page"] == 200
    reopened = api.patch(f"/api/v1/library/{ub['id']}/", {"status": "READING"}, format="json").data
    assert reopened["completed_at"] is None


def test_filters_search_and_summary(api, make_book):
    a = make_book(title="Alpha Story")
    b = make_book(title="Beta Tale")
    add(api, a, "READING")
    add(api, b)
    reading = api.get("/api/v1/library/", {"status": "READING"}).data
    assert [r["book"]["title"] for r in reading["results"]] == ["Alpha Story"]
    found = api.get("/api/v1/library/", {"search": "beta"}).data
    assert found["count"] == 1
    by_title = api.get("/api/v1/library/", {"ordering": "title"}).data["results"]
    assert [r["book"]["title"] for r in by_title] == ["Alpha Story", "Beta Tale"]
    summary = api.get("/api/v1/library/summary/").data
    assert summary["total"] == 2 and summary["READING"] == 1 and summary["WANT_TO_READ"] == 1


def test_archive_preserves_writing_and_readd_restores(api, book):
    ub = add(api, book, "READING").data
    api.post("/api/v1/journal/entries/", {"content": "Kept", "user_book_id": ub["id"]}, format="json")
    api.post("/api/v1/journal/quotes/", {"content": "Line", "user_book_id": ub["id"]}, format="json")

    assert api.delete(f"/api/v1/library/{ub['id']}/").status_code == 204
    assert api.get("/api/v1/library/").data["count"] == 0
    assert api.get("/api/v1/journal/entries/").data["count"] == 1
    assert api.get("/api/v1/journal/quotes/").data["count"] == 1

    restored = add(api, book)
    assert restored.status_code == 200
    assert restored.data["id"] == ub["id"]
    assert restored.data["is_archived"] is False


def test_archive_blocked_while_session_open(api, book):
    ub = add(api, book, "READING").data
    api.post("/api/v1/reading-sessions/", {"user_book_id": ub["id"]}, format="json")
    res = api.delete(f"/api/v1/library/{ub['id']}/")
    assert res.status_code == 409
    assert res.data["error"]["code"] == "session_open"


def test_cross_user_isolation(api, other_api, book):
    ub = add(api, book).data
    assert other_api.get("/api/v1/library/").data["count"] == 0
    for call in (
        lambda: other_api.get(f"/api/v1/library/{ub['id']}/"),
        lambda: other_api.patch(f"/api/v1/library/{ub['id']}/", {"rating": 1}, format="json"),
        lambda: other_api.delete(f"/api/v1/library/{ub['id']}/"),
    ):
        res = call()
        assert res.status_code == 404
        assert res.data["error"]["code"] == "not_found"
    assert UserBook.objects.get(pk=ub["id"]).rating is None
