import importlib.util
import json
import sys
from io import StringIO
from pathlib import Path

import pytest
from django.core.management import call_command

from apps.catalog.models import Book
from apps.library.models import UserBook

SCRIPTS = Path(__file__).resolve().parents[3] / "scripts"


def load_builder():
    pytest.importorskip("PIL")  # cover_colors needs Pillow (dev group)
    sys.path.insert(0, str(SCRIPTS))
    spec = importlib.util.spec_from_file_location("build_vi", SCRIPTS / "build_seed_catalog_vi.py")
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def volume(**info):
    base = {
        "title": "Nhà giả kim",
        "authors": ["Paulo Coelho"],
        "language": "vi",
        "industryIdentifiers": [{"type": "ISBN_13", "identifier": "9786041234567"}],
        "imageLinks": {"thumbnail": "http://x"},
        "pageCount": 228,
    }
    base.update(info)
    return {"id": "abc", "volumeInfo": base}


class TestVietnameseEditionFilter:
    def test_accepts_verified_vietnamese_edition(self):
        b = load_builder()
        ok, score = b.accept(volume(), "Nhà giả kim", "Paulo Coelho")
        assert ok and score > 0

    @pytest.mark.parametrize(
        "override",
        [
            {"language": "en"},
            {"industryIdentifiers": [{"type": "ISBN_13", "identifier": "9780062315007"}]},  # not 978-604
            {"title": "Một cuốn sách khác"},
            {"authors": ["Tác giả khác"]},
        ],
    )
    def test_rejects_unverified_results(self, override):
        b = load_builder()
        ok, _ = b.accept(volume(**override), "Nhà giả kim", "Paulo Coelho")
        assert not ok

    def test_accent_insensitive_title_match(self):
        b = load_builder()
        ok, _ = b.accept(volume(title="NHA GIA KIM"), "Nhà giả kim", "Paulo Coelho")
        assert ok

    def test_description_html_is_stripped(self):
        b = load_builder()
        assert b.clean_description("<p>Dòng một</p><b>đậm</b> &amp; hết") == "Dòng một\nđậm & hết"

    def test_date_never_invents_parts(self):
        b = load_builder()
        assert b.normalize_date("2020") == "2020"
        assert b.normalize_date("2020-05") == "2020-05"
        assert b.normalize_date("2020-05-17") == "2020-05-17"


@pytest.mark.django_db
def test_prune_removes_only_unreferenced_books(tmp_path, make_book, user):
    kept_in_library = make_book(title="Old but owned")
    make_book(title="Old unowned")
    UserBook.objects.create(user=user, book=kept_in_library)
    seed = {
        "categories": [{"slug": "classics", "name": "Kinh điển"}],
        "books": [
            {
                "source": "GOOGLE_BOOKS",
                "external_id": "v1",
                "title": "Mới",
                "authors": ["A"],
                "categories": ["classics"],
                "cover_color": "#aa5533",
            },
        ],
    }
    path = tmp_path / "seed.json"
    path.write_text(json.dumps(seed), encoding="utf-8")
    call_command("seed_catalog", file=str(path), prune=True, stdout=StringIO())
    titles = set(Book.objects.values_list("title", flat=True))
    assert titles == {"Mới", "Old but owned"}  # personal library data is never broken
    assert Book.objects.get(title="Mới").cover_color == "#aa5533"


@pytest.mark.django_db
def test_category_shelves_endpoint(anon, make_book):
    make_book(title="B", categories=("poetry",), cover_url="https://example.com/b.jpg")
    make_book(title="A", categories=("poetry",))
    make_book(title="C", categories=("science",))
    res = anon.get("/api/v1/categories/shelves/", {"per": 5})
    assert res.status_code == 200
    poetry = next(s for s in res.data if s["slug"] == "poetry")
    assert [b["title"] for b in poetry["books"]] == ["B", "A"]  # covers first
    assert poetry["book_count"] == 2


def load_enricher():
    pytest.importorskip("PIL")
    sys.path.insert(0, str(SCRIPTS))
    spec = importlib.util.spec_from_file_location("enrich_vi", SCRIPTS / "enrich_vi_editions.py")
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


class TestVietnameseCleanup:
    @pytest.mark.parametrize(
        ("raw", "fixed"),
        [("Nõ̂i buò̂n chié̂n tranh", "Nỗi buồn chiến tranh"), ("Tam Thẻ̂", "Tam Thể"), ("Má̆t bié̂c", "Mắt biếc")],
    )
    def test_reorders_combining_marks(self, raw, fixed):
        assert load_enricher().fix_vietnamese_marks(raw) == fixed

    def test_title_prefers_curated_spelling_and_keeps_subtitle(self):
        e = load_enricher()
        assert e.tidy_title("Kiêu hãnh và đinh kiến", "Kiêu hãnh và định kiến") == (
            "Kiêu hãnh và định kiến",
            "",
        )
        assert e.tidy_title("Rừng na-uy", "Rừng Na Uy") == ("Rừng Na Uy", "")
        assert e.tidy_title("Tâm lý học thành công : Sức mạnh của niềm tin", "Tâm lý học thành công") == (
            "Tâm lý học thành công",
            "Sức mạnh của niềm tin",
        )
        assert e.tidy_title("Một cuốn khác hẳn", "Nhà giả kim") == ("Một cuốn khác hẳn", "")

    def test_author_order_restored(self):
        e = load_enricher()
        assert e.tidy_author("Trọng Phụng Vũ", "Vũ Trọng Phụng") == "Vũ Trọng Phụng"
        assert e.tidy_author("Paulo  Coelho", "Coelho") == "Paulo Coelho"

    def test_rejects_adaptations_and_author_named_titles(self):
        e = load_enricher()
        assert e.rejected("Sapiens: Lược sử loài người bằng tranh", ["Yuval Noah Harari"])
        assert e.rejected("Vũ Trọng Phụng", ["Vũ Trọng Phụng"])
        assert not e.rejected("Số đỏ", ["Vũ Trọng Phụng"])

    def test_vietnam_isbn_extraction(self):
        e = load_enricher()
        assert e.vn_isbn13("ISBN: 978-604-1-28591-0 | Barcode: 8934974218746") == "9786041285910"
        assert e.vn_isbn13("ISBN 978-0-06-231500-7") == ""


class TestPublisherStoreRules:
    def test_reprint_and_price_suffixes_removed(self):
        e = load_enricher()
        assert e.clean_product_name("Nhà giả kim (TB 2026)") == "Nhà giả kim"
        assert e.clean_product_name("Kafka bên bờ biển (TB 158.000)") == "Kafka bên bờ biển"
        assert e.clean_product_name("Đồi gió hú - Tái bản 2024") == "Đồi gió hú"
        # a different work must stay different
        assert (
            e.clean_product_name("Totto-chan bên cửa sổ - Những chuyện tiếp theo") != "Totto-chan bên cửa sổ"
        )

    def test_tag_values(self):
        e = load_enricher()
        tags = ["1551", "Tác giả Paulo Coelho", "Dịch giả Lê Chu Cầu", "Số trang 228", "Ngày phát hành 2020"]
        assert e.tag_value(tags, "Tác giả") == "Paulo Coelho"
        assert e.tag_value(tags, "Số trang") == "228"
        assert e.tag_value(tags, "Nhà xuất bản") == ""


def test_pick_cover_prefers_image_named_after_the_title():
    e = load_enricher()
    hobbit = {
        "featured_image": "https://cdn.example/products/anmangmuoimotchu01.jpg?v=1",
        "images": [
            "https://cdn.example/products/anmangmuoimotchu01.jpg?v=1",
            "https://cdn.example/products/anhchanghobbitnew01-6d5a.jpg?v=1",
        ],
    }
    assert "anhchanghobbit" in e.pick_cover(hobbit, "Anh chàng Hobbit")
    opaque = {
        "featured_image": "https://cdn.example/products/72-71e9eac3.webp",
        "images": ["https://cdn.example/products/72-71e9eac3.webp"],
    }
    assert e.pick_cover(opaque, "Nhà giả kim").endswith("72-71e9eac3.webp")


def test_markdown_and_volume_subtitles_cleaned():
    e = load_enricher()
    assert (
        e.gb.strip_markdown("***A Game of Thrones*** is the *first* [novel](https://x)")
        == "A Game of Thrones is the first novel"
    )
    assert e.gb.strip_markdown("Giá 5 * 3 = 15") == "Giá 5 * 3 = 15"  # lone asterisks stay
    assert e.tidy_subtitle("Sói tuyết thành Winterfell. 1a") == "Tập 1A: Sói tuyết thành Winterfell"
    assert e.tidy_subtitle("Sức mạnh của niềm tin") == "Sức mạnh của niềm tin"
