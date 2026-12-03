"""Merge verified Vietnamese editions into the seed catalog (owner decision D-37).

Development-time tool. For each curated title it looks for a Vietnamese edition
(ISBN 978-604) in this priority order:

    1. NXB Kim Đồng  — product JSON exposed by its Sapo store (found via sitemap)
    2. NXB Trẻ       — book pages listed on the publisher's author pages
    3. Google Books  — validated by build_seed_catalog_vi.accept()

The matched edition becomes the displayed edition (Vietnamese title, ISBN,
publisher, pages, description); the original title is kept as "Nguyên tác".
If the Vietnamese edition has no cover image, the original edition's cover is
kept and flagged `cover_from_original` so the UI can say so.

Crawling etiquette: identified User-Agent, robots.txt respected (Kim Đồng's
/search is disallowed, so only the sitemap + product pages are used; NXB Trẻ's
postback search form is not automated), at most one request per second per
site, and only metadata is read — never book content.

Usage (from backend/, needs GOOGLE_BOOKS_API_KEY in the repository .env):
    uv run python scripts/enrich_vi_editions.py --dry-run
    uv run python scripts/enrich_vi_editions.py
    uv run python scripts/enrich_vi_editions.py --covers-only   # publisher covers only, no Google
"""

from __future__ import annotations

import html
import json
import re
import shutil
import sys
import time
import unicodedata
import urllib.parse
import urllib.request
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import build_seed_catalog_vi as gb  # noqa: E402
import http_cache  # noqa: E402
from cover_colors import cover_aspect, dominant_color  # noqa: E402

DATA = gb.DATA
OUT = DATA / "seed_books.json"
BASE = DATA / "seed_books_openlibrary.json"
REPORT = Path(__file__).with_name("enrich_vi_report.json")
UA = "ReadSpace/0.1 (student course project; catalogue metadata; contact via repository)"

# English translations of Vietnamese works in the original catalog: the
# Vietnamese original supersedes them.
SUPERSEDED_TRANSLATIONS = {
    "Dumb Luck": "Số đỏ",
    "The Tale of Kieu": "Truyện Kiều",
    "Ticket to Childhood": "Cho tôi xin một vé đi tuổi thơ",
}

# Known bad matches from the sources (adaptations, collections, mangled records).
REJECT_TITLE_PATTERNS = [
    r"\bbang tranh\b",
    r"\btruyen tranh\b",
    r"\bcomic\b",
    r"\btom tat\b",
    r"\brut gon\b",
    r"\bsong ngu\b",
    r"\bto mau\b",
]

SHAPE_MARKS = {"\u0302", "\u0306", "\u031b"}  # circumflex, breve, horn
TONE_MARKS = {"\u0300", "\u0301", "\u0303", "\u0309", "\u0323"}


# --- Text cleanup -------------------------------------------------------------


def fix_vietnamese_marks(text: str) -> str:
    """Reorder combining marks (shape before tone) and recompose: 'Nõ̂i' -> 'Nỗi'."""
    decomposed = unicodedata.normalize("NFD", text or "")
    out, marks = [], []

    def flush():
        marks.sort(key=lambda m: (m not in SHAPE_MARKS, m not in TONE_MARKS))
        out.extend(marks)
        marks.clear()

    for ch in decomposed:
        if unicodedata.combining(ch):
            marks.append(ch)
        else:
            flush()
            out.append(ch)
    flush()
    return unicodedata.normalize("NFC", "".join(out)).strip()


fold = gb.fold


def slug(text: str) -> str:
    return fold(text).replace(" ", "-")


def tidy_subtitle(subtitle: str) -> str:
    """'Sói tuyết thành Winterfell. 1a' -> 'Tập 1A: Sói tuyết thành Winterfell'."""
    subtitle = fix_vietnamese_marks(re.sub(r"\s+", " ", subtitle or "")).strip(" .")
    m = re.match(r"^(.*?)[.,]\s*(\d{1,2}[a-zA-Z]?)$", subtitle)
    if m and m.group(1):
        return f"Tập {m.group(2).upper()}: {m.group(1)}"
    return subtitle


def tidy_title(found: str, curated: str) -> tuple[str, str]:
    """Prefer the curated spelling when it's the same title (fixes diacritics/case)."""
    found = fix_vietnamese_marks(re.sub(r"\s+", " ", found))
    f, c = fold(found), fold(curated)
    if f == c:
        return curated, ""
    if f.startswith(c + " "):
        # keep a real subtitle after ":" / "-", drop trailing noise otherwise
        m = re.search(r"\s[:\-–]\s*(.+)$|:\s*(.+)$", found)
        return curated, (m.group(1) or m.group(2)).strip() if m else ""
    return found, ""


def tidy_author(found: str, curated: str) -> str:
    found = fix_vietnamese_marks(re.sub(r"\s+", " ", found.replace("\u00a0", " ")))
    if set(fold(found).split()) == set(fold(curated).split()):
        return curated  # same name, possibly reversed by library cataloguing
    return found


def rejected(title: str, authors: list[str]) -> bool:
    if " & " in title:  # combined volumes ("A & B") are not the queried work
        return True
    t = fold(title)
    if any(re.search(p, t) for p in REJECT_TITLE_PATTERNS):
        return True
    return any(fold(a) == t for a in authors)


# --- HTTP ----------------------------------------------------------------------

_last_hit: dict[str, float] = {}


def fetch(url: str, as_json: bool = False):
    cached = http_cache.get(url)
    if cached is not None:
        return json.loads(cached) if as_json else cached
    host = urllib.parse.urlparse(url).netloc
    wait = 1.0 - (time.time() - _last_hit.get(host, 0))
    if wait > 0:
        time.sleep(wait)
    _last_hit[host] = time.time()
    req = urllib.request.Request(url, headers={"User-Agent": UA, "Accept": "application/json, text/html"})
    try:
        with urllib.request.urlopen(req, timeout=25) as resp:
            body = resp.read().decode("utf-8", errors="replace")
    except Exception as exc:  # noqa: BLE001 - dev tool; a miss just falls through to the next source
        print(f"  ! {url}: {exc}", file=sys.stderr)
        return None
    http_cache.put(url, body)
    return json.loads(body) if as_json else body


def field(pattern: str, text: str) -> str:
    m = re.search(pattern, text, flags=re.I | re.S)
    return html.unescape(re.sub(r"<[^>]+>", " ", m.group(1))).strip() if m else ""


def vn_isbn13(text: str) -> str:
    for raw in re.findall(r"97[89][\d\- ]{10,16}", text or ""):
        digits = re.sub(r"\D", "", raw)[:13]
        if len(digits) == 13 and digits.startswith(gb.VN_ISBN_PREFIX):
            return digits
    return ""


# --- Sources -------------------------------------------------------------------


def clean_product_name(name: str) -> str:
    """Drop reprint/price suffixes: 'Nhà giả kim (TB 2026)' -> 'Nhà giả kim'."""
    name = re.sub(r"\s*\((?:TB|tái bản|tb|tai ban|bìa|bản|phiên bản|\d)[^)]*\)", "", name, flags=re.I)
    name = re.sub(r"\s*[-–]\s*(?:TB|tái bản)\b.*$", "", name, flags=re.I)
    return fix_vietnamese_marks(re.sub(r"\s+", " ", name)).strip()


def tag_value(tags: list[str], label: str) -> str:
    for tag in tags or []:
        if fold(tag).startswith(fold(label) + " "):
            return tag[len(label) :].strip()
    return ""


def compact(text: str) -> str:
    return fold(text).replace(" ", "")


def pick_cover(product: dict, title: str) -> str:
    """Choose the product image that shows this book.

    Store data can be wrong: e.g. Nhã Nam's "Anh chàng Hobbit" lists another title's
    cover as its featured image. When an image's file name carries this title, prefer it;
    if the featured image is named after something else while another image matches, use
    the match. Opaque file names (hashes, numbers) fall back to the featured image.
    """
    images = [i if isinstance(i, str) else (i or {}).get("src", "") for i in product.get("images") or []]
    featured = product.get("featured_image") or (images[0] if images else "")
    want = compact(title)

    def stem(url: str) -> str:
        name = urllib.parse.urlparse(url).path.rsplit("/", 1)[-1]
        return re.sub(r"[^a-z]", "", name.lower())

    matching = [u for u in images if want and want in stem(u)]
    if matching:
        return matching[0].replace("http://", "https://")
    return featured.replace("http://", "https://")


class SapoStore:
    """A publisher's own Sapo storefront: sitemap + `<handle>.json` (the /search page is
    robots-disallowed and never used).

    Kim Đồng publishes ISBNs in the product description, so an ISBN 978-604 is required
    there. Nhã Nam and Alpha Books only expose a company EAN barcode, so their records are
    verified by an exact title match (reprint suffixes removed) plus an author match, on the
    publisher's own official store.
    """

    def __init__(self, source: str, base: str, publisher: str, require_isbn: bool):
        self.source, self.base, self.publisher, self.require_isbn = source, base, publisher, require_isbn
        host = re.escape(urllib.parse.urlparse(base).netloc)
        self.handles: list[str] = []
        for i in range(1, 8):
            xml = fetch(f"{base}/sitemap_products_{i}.xml") or ""
            found = re.findall(rf"<loc>https?://{host}/([^<]+)</loc>", xml)
            if not found:
                break
            self.handles += found
        print(f"{publisher} sitemap: {len(self.handles)} products", flush=True)

    def find(self, title: str, author: str) -> dict | None:
        s = slug(title)
        candidates = [h for h in self.handles if h == s or h.startswith(s + "-")]
        candidates = [h for h in candidates if not re.search(r"-(tap|quyen|phan)-\d", h) or h == s]
        for handle in sorted(candidates, key=len)[:3]:
            d = fetch(f"{self.base}/{handle}.json", as_json=True)
            if not d:
                continue
            content = d.get("content") or ""
            tags = d.get("tags") or []
            name = clean_product_name(d.get("name") or "")
            if fold(name) != fold(title):
                continue  # sequels, volume sets, companion books...
            isbn = vn_isbn13(content)
            if self.require_isbn and not isbn:
                continue
            authors_txt = field(r"Tác giả:\s*(?:</?[^>]+>\s*)*([^<]+)", content) or tag_value(tags, "Tác giả")
            evidence = " ".join([authors_txt, " ".join(tags), re.sub(r"<[^>]+>", " ", content)])
            # Some listings name only the translator. Accept those only when nothing
            # contradicts the author, the title matched exactly and is distinctive (3+ words).
            silent_on_author = not authors_txt and not tag_value(tags, "Tác giả")
            distinctive = len(fold(title).split()) >= 3
            if not author_matches(author, evidence) and not (silent_on_author and distinctive):
                continue
            pages = field(r"Số trang:\s*(?:</?[^>]+>\s*)*(\d+)", content) or tag_value(tags, "Số trang")
            year = tag_value(tags, "Ngày phát hành")[:4]
            desc_html = re.split(r"</ul>", content, maxsplit=1)[-1] if self.require_isbn else content
            return {
                "source": self.source,
                "external_id": str(d.get("id")),
                "title": name,
                "authors": [authors_txt] if authors_txt else [],
                "publisher": self.publisher,
                "isbn_13": isbn,
                "page_count": int(pages) if pages.isdigit() else None,
                "description": gb.clean_description(desc_html),
                "cover_url": pick_cover(d, name),
                "source_url": f"{self.base}/{handle}",
                "published_date": year if year.isdigit() else "",
            }
        return None


def publisher_sources() -> list:
    """Publisher stores in priority order (authoritative data and covers)."""
    return [
        SapoStore("KIM_DONG", "https://nxbkimdong.com.vn", "NXB Kim Đồng", require_isbn=True),
        NxbTre(),
        SapoStore("NHA_NAM", "https://nhanam.vn", "Nhã Nam", require_isbn=False),
        SapoStore("ALPHA_BOOKS", "https://www.alphabooks.vn", "Alpha Books", require_isbn=False),
    ]


class NxbTre:
    BASE = "https://www.nxbtre.com.vn"

    def __init__(self):
        home = fetch(f"{self.BASE}/") or ""
        self.authors = {}
        for href, name in re.findall(r'href="(/tac-gia/[^"/]+\.html)"[^>]*title="([^"]+)"', home):
            self.authors.setdefault(fold(name), href)
        for href, name in re.findall(r'href="(/tac-gia/[^"/]+\.html)"[^>]*>\s*([^<]{3,60})<', home):
            self.authors.setdefault(fold(name), href)
        self._lists: dict[str, list[tuple[str, str]]] = {}
        print(f"NXB Trẻ author pages discovered: {len(self.authors)}")

    def books_by(self, author: str) -> list[tuple[str, str]]:
        key = next((k for k in self.authors if set(fold(author).split()) <= set(k.split())), None)
        if not key:
            return []
        if key not in self._lists:
            page = fetch(self.BASE + self.authors[key]) or ""
            self._lists[key] = list(
                dict.fromkeys(re.findall(r'href="(/xem-them/\d+\.html)"[^>]*title="([^"]+)"', page))
            )
        return self._lists[key]

    def large_cover(self, path: str) -> str:
        """Book pages show a thumbnail; the publisher also serves a `_full_` rendition."""
        full = self.BASE + path.replace("_thumb_", "_full_")
        if full != self.BASE + path and cover_aspect(full) > 0:
            return full
        return self.BASE + path

    def find(self, title: str, author: str) -> dict | None:
        want = fold(title)
        matches = [
            (u, t) for u, t in self.books_by(author) if fold(t) == want or fold(t).startswith(want + " ")
        ]
        # prefer the plain edition over special/hardcover editions
        matches.sort(key=lambda m: (bool(re.search(r"dac biet|bia cung|ky niem", fold(m[1]))), len(m[1])))
        for url, _ in matches[:2]:
            page = fetch(self.BASE + url)
            if not page:
                continue
            isbn = vn_isbn13(field(r"ISBN:\s*<span[^>]*>(.*?)</span>", page))
            if not isbn:
                continue
            name = field(r"<h1[^>]*>(.*?)</h1>", page) or title
            img = re.search(r'src="(/Images/Book/[^"]+)"', page)
            pages = field(r"Số trang:\s*<span[^>]*>(\d+)</span>", page)
            desc = gb.clean_description(field(r"Giới thiệu tóm tắt tác phẩm:\s*</span>(.*?)</li>", page))
            return {
                "source": "NXB_TRE",
                "external_id": re.search(r"(\d+)\.html", url).group(1),
                "title": name,
                "authors": [field(r"Tác giả:\s*</span>\s*<a[^>]*>([^<]+)</a>", page)],
                "publisher": "NXB Trẻ",
                "isbn_13": isbn,
                "page_count": int(pages) if pages.isdigit() else None,
                "description": desc,
                "cover_url": self.large_cover(img.group(1)) if img else "",
                "source_url": self.BASE + url,
                "published_date": "",
            }
        return None


def author_matches(curated: str, found: str) -> bool:
    tokens = {t for t in fold(curated).split() if len(t) > 2}
    return bool(tokens & set(fold(found).split())) if tokens else True


def google_find(key: str, title: str, author: str) -> dict | None:
    res = gb.get_json(
        {
            "q": f'intitle:"{title}" inauthor:{author.split()[-1]}',
            "langRestrict": "vi",
            "printType": "books",
            "maxResults": 20,
            "key": key,
        }
    )
    best = None
    for item in res.get("items", []):
        ok, score = gb.accept(item, title, author)
        if ok and (best is None or score > best[0]):
            best = (score, item)
    if not best:
        return None
    item = best[1]
    info = item["volumeInfo"]
    isbn13, isbn10 = gb.vn_isbn(info)
    return {
        "source": "GOOGLE_BOOKS",
        "external_id": item["id"],
        "title": " ".join(filter(None, [info.get("title")])),
        "subtitle": info.get("subtitle") or "",
        "authors": info.get("authors") or [],
        "publisher": (info.get("publisher") or "").strip(),
        "isbn_13": isbn13,
        "isbn_10": isbn10 if len(isbn10) == 10 else "",
        "page_count": info.get("pageCount") or None,
        "description": gb.clean_description(info.get("description", "")),
        "cover_url": gb.cover_url(item["id"], info),
        "source_url": f"https://books.google.com/books?id={item['id']}",
        "published_date": gb.normalize_date(info.get("publishedDate", "")),
    }


# --- Merge ---------------------------------------------------------------------


def main(dry_run: bool) -> None:
    key = gb.load_api_key()
    if not key:
        sys.exit("GOOGLE_BOOKS_API_KEY is not set (add it to the repository .env).")
    if not BASE.exists():
        shutil.copy(OUT, BASE)  # keep the original-language catalog as the merge base
    base = json.loads(BASE.read_text(encoding="utf-8"))
    books = {fold(b["title"]): dict(b) for b in base["books"]}
    publishers = publisher_sources()

    report, added, merged = [], 0, 0
    rows = [r for r in gb.CURATED.strip().splitlines() if r.strip()]
    for i, row in enumerate(rows, 1):
        title, author, cats, original = (p.strip() for p in (row.split("|") + [""])[:4])
        print(f"[{i:3}/{len(rows)}] {title}", flush=True)
        try:
            edition = next((e for src in publishers if (e := src.find(title, author))), None) or google_find(
                key, title, author
            )
        except gb.QuotaExhausted as exc:
            sys.exit(f"Stopped at '{title}': {exc}")
        if not edition:
            report.append({"query": title, "result": "no verified Vietnamese edition"})
            continue
        vi_title, subtitle = tidy_title(edition["title"], title)
        authors = [tidy_author(a, author) for a in edition["authors"] if a] or [author]
        # Judge the raw source title too: tidy_title() may have trimmed "… bằng tranh".
        if rejected(edition["title"], authors) or rejected(vi_title, authors):
            report.append({"query": title, "result": f"rejected: {edition['title']}"})
            continue

        # Product shots padded to a square would show white bands in a 2:3 cover frame.
        if edition["cover_url"] and cover_aspect(edition["cover_url"]) < 1.25:
            edition["cover_url"] = ""

        target_key = fold(original) if original and fold(original) in books else fold(title)
        target = books.get(target_key)
        has_vn_cover = bool(edition["cover_url"])
        record = {
            "title": vi_title,
            "subtitle": tidy_subtitle(subtitle or edition.get("subtitle", "")),
            "language": "vi",
            "publisher": edition["publisher"],
            "published_date": edition["published_date"],
            "isbn_13": edition["isbn_13"],
            "isbn_10": edition.get("isbn_10", ""),
            "source_url": edition["source_url"],
        }
        if target:
            # Keep the catalog identity (source, external_id) so readers' libraries stay intact.
            target.update(record)
            if original:
                target["original_title"] = target.get("original_title") or base_title(base, target_key)
            if len(edition["description"]) >= 80:
                target["description"] = edition["description"]
            target["page_count"] = edition["page_count"] or target.get("page_count")
            if has_vn_cover:
                target["cover_url"] = edition["cover_url"]
                target["cover_color"] = "" if dry_run else dominant_color(edition["cover_url"])
                target["cover_from_original"] = False
            else:
                target["cover_from_original"] = bool(target.get("cover_url"))
            merged += 1
            books.pop(target_key)
            books[fold(vi_title)] = target
        else:
            books[fold(vi_title)] = {
                "source": edition["source"],
                "external_id": edition["external_id"],
                "authors": authors[:3],
                "categories": [c for c in cats.split(",") if c],
                "original_title": original,
                "description": edition["description"],
                "page_count": edition["page_count"],
                "cover_url": edition["cover_url"],
                "cover_color": "" if dry_run or not has_vn_cover else dominant_color(edition["cover_url"]),
                "cover_from_original": False,
                **record,
            }
            added += 1
        report.append(
            {
                "query": title,
                "result": "merged" if target else "added",
                "source": edition["source"],
                "title": vi_title,
                "raw_title": edition["title"],
                "isbn_13": edition["isbn_13"],
                "pages": edition["page_count"],
                "vn_cover": has_vn_cover,
            }
        )

    for english in SUPERSEDED_TRANSLATIONS:
        books.pop(fold(english), None)

    final = list(books.values())
    by_source: dict[str, int] = {}
    for r in report:
        if r.get("source"):
            by_source[r["source"]] = by_source.get(r["source"], 0) + 1
    vn = [b for b in final if b.get("language") == "vi"]
    print(f"\nCatalog: {len(final)} books; Vietnamese editions: {len(vn)} (merged {merged}, added {added})")
    print(f"Edition sources: {by_source}")
    print(
        f"Vietnamese covers: {sum(1 for b in vn if b.get('cover_url') and not b.get('cover_from_original'))}; "
        f"original-edition covers kept: {sum(1 for b in vn if b.get('cover_from_original'))}; "
        f"no cover: {sum(1 for b in final if not b.get('cover_url'))}"
    )
    REPORT.write_text(json.dumps(report, ensure_ascii=False, indent=1), encoding="utf-8")
    if dry_run:
        print(f"Dry run: per-title report in {REPORT.name}")
        return
    payload = {
        "attribution": "Metadata: NXB Kim Đồng, NXB Trẻ, Google Books, Open Library. Covers courtesy of the publishers and providers.",
        "categories": base["categories"],
        "books": final,
    }
    OUT.write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"Wrote {OUT}")


def base_title(base: dict, key: str) -> str:
    return next((b["title"] for b in base["books"] if fold(b["title"]) == key), "")


def upgrade_covers(dry_run: bool) -> None:
    """Give Vietnamese editions that still lack a Vietnamese cover one from a publisher
    store (no Google quota needed). The publisher edition is adopted as a whole — cover,
    publisher, pages, year, description — so cover and metadata describe the same book."""
    seed = json.loads(OUT.read_text(encoding="utf-8"))
    stores = [s for s in publisher_sources() if isinstance(s, SapoStore)]
    upgraded = 0
    for book in seed["books"]:
        if book.get("language") != "vi" or (book.get("cover_url") and not book.get("cover_from_original")):
            continue
        author = (book.get("authors") or [""])[0]
        for store in stores:
            edition = store.find(book["title"], author)
            if not edition or not edition["cover_url"] or cover_aspect(edition["cover_url"]) < 1.25:
                continue
            book.update(
                {
                    "cover_url": edition["cover_url"],
                    "cover_color": "" if dry_run else dominant_color(edition["cover_url"]),
                    "cover_from_original": False,
                    "publisher": edition["publisher"],
                    "page_count": edition["page_count"] or book.get("page_count"),
                    "published_date": edition["published_date"] or book.get("published_date", ""),
                    # The previous ISBN belonged to another edition; keep only one that is verified here.
                    "isbn_13": edition["isbn_13"],
                    "isbn_10": "",
                    "source_url": edition["source_url"],
                }
            )
            if len(edition["description"]) >= 80:
                book["description"] = edition["description"]
            upgraded += 1
            print(f"  + {book['title']}  <- {edition['publisher']}", flush=True)
            break
    vn = [b for b in seed["books"] if b.get("language") == "vi"]
    print(
        f"\nUpgraded {upgraded} covers. Vietnamese covers now: "
        f"{sum(1 for b in vn if b.get('cover_url') and not b.get('cover_from_original'))}/{len(vn)}; "
        f"original-edition covers: {sum(1 for b in vn if b.get('cover_from_original'))}; "
        f"no cover: {sum(1 for b in seed['books'] if not b.get('cover_url'))}"
    )
    if not dry_run:
        OUT.write_text(json.dumps(seed, ensure_ascii=False, indent=2), encoding="utf-8")
        print(f"Wrote {OUT}")


def recheck_covers(dry_run: bool) -> None:
    """Re-verify covers already taken from publisher stores with pick_cover()."""
    seed = json.loads(OUT.read_text(encoding="utf-8"))
    hosts = ("nhanam.vn", "alphabooks.vn", "nxbkimdong.com.vn")
    fixed = 0
    for book in seed["books"]:
        src = book.get("source_url") or ""
        if book.get("cover_from_original") or not any(h in src for h in hosts):
            continue
        product = fetch(src.rstrip("/") + ".json", as_json=True)
        if not product:
            continue
        cover = pick_cover(product, book["title"])
        if cover and cover != book.get("cover_url") and cover_aspect(cover) >= 1.25:
            print(f"  ~ {book['title']}: {book.get('cover_url', '')[-50:]} -> {cover[-50:]}", flush=True)
            book["cover_url"] = cover
            book["cover_color"] = "" if dry_run else dominant_color(cover)
            fixed += 1
    print(f"\nRe-checked publisher covers; corrected {fixed}.")
    if not dry_run and fixed:
        OUT.write_text(json.dumps(seed, ensure_ascii=False, indent=2), encoding="utf-8")
        print(f"Wrote {OUT}")


def tidy_text(dry_run: bool) -> None:
    """Re-apply text cleanup (Markdown in descriptions, volume subtitles) to the built seed."""
    seed = json.loads(OUT.read_text(encoding="utf-8"))
    changed = 0
    for book in seed["books"]:
        desc = gb.strip_markdown(book.get("description", ""))
        sub = (
            tidy_subtitle(book.get("subtitle", ""))
            if book.get("language") == "vi"
            else book.get("subtitle", "")
        )
        if desc != book.get("description", "") or sub != book.get("subtitle", ""):
            book["description"], book["subtitle"] = desc, sub
            changed += 1
            print(f"  ~ {book['title']}", flush=True)
    print(f"\nTidied text in {changed} books.")
    if changed and not dry_run:
        OUT.write_text(json.dumps(seed, ensure_ascii=False, indent=2), encoding="utf-8")
        print(f"Wrote {OUT}")


if __name__ == "__main__":
    if "--tidy-text" in sys.argv:
        tidy_text(dry_run="--dry-run" in sys.argv)
    elif "--recheck-covers" in sys.argv:
        recheck_covers(dry_run="--dry-run" in sys.argv)
    elif "--covers-only" in sys.argv:
        upgrade_covers(dry_run="--dry-run" in sys.argv)
    else:
        main(dry_run="--dry-run" in sys.argv)
