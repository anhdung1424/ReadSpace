import json
from io import StringIO

import pytest
from django.core.exceptions import ValidationError
from django.core.management import call_command

from apps.catalog.models import Author, Book, Category, isbn10_is_valid, isbn13_is_valid

pytestmark = pytest.mark.django_db


def test_browse_is_public_and_paginated(anon, make_book):
    for i in range(30):
        make_book(title=f"Title {i:02d}")
    res = anon.get("/api/v1/books/")
    assert res.status_code == 200
    assert res.data["count"] == 30
    assert len(res.data["results"]) == 24
    assert res.data["next"]
    assert anon.get("/api/v1/books/?page_size=500").data["results"].__len__() <= 60


def test_search_title_author_isbn_and_accents(anon, make_book):
    make_book(title="Số đỏ", authors=("Vũ Trọng Phụng",))
    make_book(title="Dune", authors=("Frank Herbert",), isbn_13="9780441013593")
    make_book(title="Other")

    def titles(q):
        return [b["title"] for b in anon.get("/api/v1/books/", {"search": q}).data["results"]]

    assert titles("so do") == ["Số đỏ"]
    assert titles("trong phung") == ["Số đỏ"]
    assert titles("herbert") == ["Dune"]
    assert titles("978-0-441-01359-3") == ["Dune"]
    assert titles("zzz") == []


def test_filter_by_category_and_language_and_ordering(anon, make_book):
    make_book(title="B", categories=("fantasy",), language="en")
    make_book(title="A", categories=("fantasy", "classics"), language="vi")
    make_book(title="C", categories=("classics",), language="en")

    fantasy = anon.get("/api/v1/books/", {"category": "fantasy"}).data["results"]
    assert [b["title"] for b in fantasy] == ["A", "B"]
    english = anon.get("/api/v1/books/", {"language": "en"}).data["results"]
    assert {b["title"] for b in english} == {"B", "C"}
    newest = anon.get("/api/v1/books/", {"ordering": "-created_at"}).data["results"]
    assert newest[0]["title"] == "C"


def test_detail_includes_related_from_shared_categories(anon, make_book):
    main = make_book(title="Main", categories=("fantasy",))
    make_book(title="Sibling", categories=("fantasy",))
    make_book(title="Unrelated", categories=("science",))
    res = anon.get(f"/api/v1/books/{main.id}/")
    assert res.status_code == 200
    assert [b["title"] for b in res.data["related"]] == ["Sibling"]
    assert res.data["library_entry"] is None


def test_book_list_shows_only_own_library_entry(api, other_api, book):
    other_api.post("/api/v1/library/", {"book_id": book.id}, format="json")
    mine = api.get(f"/api/v1/books/{book.id}/").data
    assert mine["library_entry"] is None  # other user's entry is invisible
    api.post("/api/v1/library/", {"book_id": book.id, "status": "READING"}, format="json")
    mine = api.get(f"/api/v1/books/{book.id}/").data
    assert mine["library_entry"]["status"] == "READING"


def test_categories_list_with_counts(anon, make_book):
    make_book(categories=("poetry",))
    make_book(categories=("poetry",))
    res = anon.get("/api/v1/categories/")
    assert res.status_code == 200
    assert res.data[0]["slug"] == "poetry"
    assert res.data[0]["book_count"] == 2


def test_isbn_validation_helpers():
    assert isbn10_is_valid("0441013597")
    assert isbn13_is_valid("9780441013593")
    assert not isbn13_is_valid("9780441013594")
    book = Book(title="x", isbn_13="978-0441013594")
    with pytest.raises(ValidationError):
        book.clean()


def test_seed_catalog_is_idempotent(tmp_path):
    seed = {
        "categories": [{"slug": "classics", "name": "Kinh điển"}],
        "books": [
            {
                "source": "OPEN_LIBRARY",
                "external_id": "OL1W",
                "title": "Seeded",
                "authors": ["Someone"],
                "categories": ["classics"],
                "page_count": 100,
            }
        ],
    }
    path = tmp_path / "seed.json"
    path.write_text(json.dumps(seed), encoding="utf-8")
    call_command("seed_catalog", file=str(path), stdout=StringIO())
    call_command("seed_catalog", file=str(path), stdout=StringIO())
    assert Book.objects.count() == 1
    assert Author.objects.count() == 1
    assert Category.objects.count() == 1
    assert Book.objects.get().categories.count() == 1


def test_bundled_seed_file_loads(settings):
    call_command("seed_catalog", stdout=StringIO())
    assert Book.objects.count() >= 100
    assert not Book.objects.filter(title="").exists()
