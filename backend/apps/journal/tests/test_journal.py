import pytest

from apps.library.models import UserBook

pytestmark = pytest.mark.django_db


@pytest.fixture
def my_book(user, book):
    return UserBook.objects.create(user=user, book=book, status="READING")


@pytest.fixture
def their_book(other_user, make_book):
    return UserBook.objects.create(user=other_user, book=make_book(), status="READING")


def test_entry_crud_and_reverse_chronological(api, my_book):
    first = api.post("/api/v1/journal/entries/", {"content": "First thought"}, format="json")
    assert first.status_code == 201
    assert first.data["user_book"] is None
    second = api.post(
        "/api/v1/journal/entries/",
        {"title": "On attention", "content": "Second", "user_book_id": my_book.id},
        format="json",
    ).data
    assert second["user_book"]["book"]["title"] == my_book.book.title

    listing = api.get("/api/v1/journal/entries/").data["results"]
    assert [e["id"] for e in listing] == [second["id"], first.data["id"]]

    upd = api.patch(f"/api/v1/journal/entries/{second['id']}/", {"user_book_id": None}, format="json")
    assert upd.status_code == 200 and upd.data["user_book"] is None
    assert api.delete(f"/api/v1/journal/entries/{second['id']}/").status_code == 204


def test_entry_validation(api):
    assert api.post("/api/v1/journal/entries/", {"content": "   "}, format="json").status_code == 400
    too_long = api.post("/api/v1/journal/entries/", {"content": "x" * 20001}, format="json")
    assert too_long.status_code == 400
    unknown = api.post("/api/v1/journal/entries/", {"content": "ok", "user": 1}, format="json")
    assert unknown.status_code == 400


def test_entry_cannot_link_other_users_book(api, their_book):
    res = api.post("/api/v1/journal/entries/", {"content": "x", "user_book_id": their_book.id}, format="json")
    assert res.status_code == 400
    assert "user_book_id" in res.data["error"]["details"]


def test_journal_privacy_e2e_02(api, other_api, my_book):
    entry = api.post(
        "/api/v1/journal/entries/", {"content": "Private", "user_book_id": my_book.id}, format="json"
    ).data
    assert other_api.get("/api/v1/journal/entries/").data["count"] == 0
    assert other_api.get(f"/api/v1/journal/entries/{entry['id']}/").status_code == 404
    assert (
        other_api.patch(
            f"/api/v1/journal/entries/{entry['id']}/", {"content": "pwn"}, format="json"
        ).status_code
        == 404
    )
    assert other_api.delete(f"/api/v1/journal/entries/{entry['id']}/").status_code == 404
    mine = api.get(f"/api/v1/journal/entries/{entry['id']}/")
    assert mine.status_code == 200 and mine.data["content"] == "Private"
    assert (
        api.patch(f"/api/v1/journal/entries/{entry['id']}/", {"content": "Edited"}, format="json").status_code
        == 200
    )


def test_quote_crud_validation_and_privacy(api, other_api, my_book, their_book):
    q = api.post(
        "/api/v1/journal/quotes/",
        {"user_book_id": my_book.id, "content": "A line", "page_number": 12, "personal_note": "Why"},
        format="json",
    )
    assert q.status_code == 201
    qid = q.data["id"]
    assert (
        api.post(
            "/api/v1/journal/quotes/",
            {"user_book_id": my_book.id, "content": "x", "page_number": 9999},
            format="json",
        ).status_code
        == 400
    )
    assert (
        api.post(
            "/api/v1/journal/quotes/",
            {"user_book_id": my_book.id, "content": "x", "page_number": 0},
            format="json",
        ).status_code
        == 400
    )
    assert (
        api.post(
            "/api/v1/journal/quotes/", {"user_book_id": their_book.id, "content": "x"}, format="json"
        ).status_code
        == 400
    )

    assert other_api.get("/api/v1/journal/quotes/").data["count"] == 0
    assert (
        other_api.patch(f"/api/v1/journal/quotes/{qid}/", {"content": "pwn"}, format="json").status_code
        == 404
    )
    assert other_api.delete(f"/api/v1/journal/quotes/{qid}/").status_code == 404

    filtered = api.get("/api/v1/journal/quotes/", {"user_book": my_book.id}).data
    assert filtered["count"] == 1
    assert (
        api.patch(f"/api/v1/journal/quotes/{qid}/", {"personal_note": ""}, format="json").status_code == 200
    )
    assert api.delete(f"/api/v1/journal/quotes/{qid}/").status_code == 204


def test_public_book_endpoint_never_exposes_private_content(anon, api, my_book):
    api.post(
        "/api/v1/journal/entries/", {"content": "SECRET-NOTE", "user_book_id": my_book.id}, format="json"
    )
    api.post(
        "/api/v1/journal/quotes/", {"content": "SECRET-QUOTE", "user_book_id": my_book.id}, format="json"
    )
    body = anon.get(f"/api/v1/books/{my_book.book_id}/").content.decode()
    assert "SECRET" not in body
