"""Add Vietnamese light novel editions to the seed catalog (owner request, D-68).

Development-time tool. For each curated series it finds the Vietnamese edition of
volume 1 on the publisher's own store and merges it into `seed_books.json` under a
"Light novel" category. Series whose Vietnamese edition cannot be found on an
official store are skipped (never invented).

Sources (all robots.txt-allowed paths: product sitemaps and product JSON; the
/search pages are disallowed and never used):
    IPM            https://ipm.vn            (Haravan: /products/<handle>.json)
    Thái Hà Books  https://thaihabooks.com   (Haravan)
    NXB Kim Đồng   https://nxbkimdong.com.vn (Sapo: /<handle>.json)

Kurano (kurano.moe) was used only as a human reference for which series are licensed
in Vietnam; nothing is fetched from it.

Crawling etiquette: identified User-Agent, ≤1 request/second per host, responses cached
on disk, metadata only.

Usage (from backend/):
    uv run python scripts/import_light_novels.py --dry-run
    uv run python scripts/import_light_novels.py
"""

from __future__ import annotations

import html
import json
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import build_seed_catalog_vi as gb  # noqa: E402
from cover_colors import dominant_color  # noqa: E402
from enrich_vi_editions import OUT, fetch, vn_isbn13  # noqa: E402

CATEGORY = {"slug": "light-novel", "name": "Light novel"}
REPORT = Path(__file__).with_name("light_novels_report.json")

STORES = {
    "IPM": {"base": "https://ipm.vn", "kind": "haravan", "publisher": "IPM"},
    "THAI_HA": {"base": "https://thaihabooks.com", "kind": "haravan", "publisher": "Thái Hà Books"},
    "KIM_DONG": {"base": "https://nxbkimdong.com.vn", "kind": "sapo", "publisher": "NXB Kim Đồng"},
}

# (store, handle prefix, Vietnamese series title, original title, authors, extra categories, standalone)
SERIES = [
    (
        "IPM",
        "sword-art-online",
        "Sword Art Online",
        "ソードアート・オンライン",
        ["Kawahara Reki"],
        ["science-fiction"],
        False,
    ),
    (
        "IPM",
        "re-zero-bat-dau-lai-o-the-gioi-khac",
        "Re:Zero – Bắt đầu lại ở thế giới khác",
        "Re:ゼロから始める異世界生活",
        ["Nagatsuki Tappei"],
        ["fantasy"],
        False,
    ),
    ("IPM", "overlord", "Overlord", "オーバーロード", ["Maruyama Kugane"], ["fantasy"], False),
    (
        "IPM",
        "chao-mung-den-lop-hoc-de-cao-thuc-luc",
        "Chào mừng đến lớp học đề cao thực lực",
        "ようこそ実力至上主義の教室へ",
        ["Kinugasa Shougo"],
        [],
        False,
    ),
    ("IPM", "your-name", "Your Name.", "君の名は。", ["Shinkai Makoto"], [], True),
    (
        "IPM",
        "5-centimet-tren-giay",
        "5 centimet trên giây",
        "秒速5センチメートル",
        ["Shinkai Makoto"],
        [],
        True,
    ),
    ("IPM", "dua-con-cua-thoi-tiet", "Đứa con của thời tiết", "天気の子", ["Shinkai Makoto"], [], True),
    ("IPM", "khu-vuon-ngon-tu", "Khu vườn ngôn từ", "言の葉の庭", ["Shinkai Makoto"], [], True),
    (
        "IPM",
        "khoa-chat-cua-nao-suzume",
        "Khóa chặt cửa nào Suzume",
        "すずめの戸締まり",
        ["Shinkai Makoto"],
        [],
        True,
    ),
    ("THAI_HA", "soi-va-gia-vi", "Sói và gia vị", "狼と香辛料", ["Hasekura Isuna"], ["fantasy"], False),
    (
        "THAI_HA",
        "chuyen-tinh-thanh-xuan-bi-hai-cua-toi-qua-nhien-la-sai-lam",
        "Chuyện tình thanh xuân bi hài của tôi quả nhiên là sai lầm",
        "やはり俺の青春ラブコメはまちがっている。",
        ["Watari Wataru"],
        [],
        False,
    ),
    (
        "KIM_DONG",
        "grimgar-ao-anh-va-tro-tan",
        "Grimgar – Ảo ảnh và tro tàn",
        "灰と幻想のグリムガル",
        ["Jumonji Ao"],
        ["fantasy"],
        False,
    ),
    (
        "KIM_DONG",
        "duoc-su-tu-su",
        "Dược sư tự sự",
        "薬屋のひとりごと",
        ["Hyuuga Natsu"],
        ["mystery-thriller"],
        False,
    ),
    (
        "KIM_DONG",
        "hoi-chung-tuoi-thanh-xuan",
        "Hội chứng tuổi thanh xuân",
        "青春ブタ野郎シリーズ",
        ["Kamoshida Hajime"],
        [],
        False,
    ),
    (
        "KIM_DONG",
        "thien-su-nha-ben",
        "Thiên sứ nhà bên",
        "お隣の天使様にいつの間にか駄目人間にされていた件",
        ["Saekisan"],
        [],
        False,
    ),
    (
        "KIM_DONG",
        "tro-ve-chuong-mo-dau-voi-co-nhan-tai-truong-hoc-phep-thuat",
        "Trở về chương mở đầu với cố nhân tại trường học phép thuật",
        "",
        ["Mutsuhana Eiko"],
        ["fantasy"],
        False,
    ),
]

SKIP = re.compile(
    r"combo|boxset|box-set|manga|artbook|dong-gia|another-side|visual-guide|one-more-side|postcard|standee|bia-cung|limited"
)
ROMAN = {"i": 1, "ii": 2, "iii": 3, "iv": 4, "v": 5, "vi": 6, "vii": 7, "viii": 8, "ix": 9, "x": 10}


def handles(base: str) -> list[str]:
    index = fetch(base + "/sitemap.xml") or ""
    maps = [m.replace("&amp;", "&") for m in re.findall(r"<loc>([^<]*sitemap_products[^<]*)</loc>", index)]
    out: list[str] = []
    for m in maps:
        out += re.findall(r"<loc>([^<]+)</loc>", fetch(m) or "")
    return out


def volume_of(handle: str, prefix: str) -> int | None:
    rest = handle[len(prefix) :].strip("-")
    rest = re.sub(r"^(light-novel-)?", "", rest)
    m = re.match(r"^(?:tap-)?0*(\d+)\b", rest) or re.match(r"^light-novel-tap-0*(\d+)\b", rest)
    if m:
        return int(m.group(1))
    m = re.match(r"^([ivx]+)$", rest)
    if m and m.group(1) in ROMAN:
        return ROMAN[m.group(1)]
    m = re.search(r"tap-0*(\d+)", rest)
    return int(m.group(1)) if m else None


def text(raw: str) -> str:
    return re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", " ", raw or ""))).strip()


def description(raw_html: str) -> str:
    """Store bodies repeat the blurb after '####' headings and carry shop banners; keep one clean blurb."""
    parts = [p for p in re.split(r"#{2,}", raw_html or "") if text(p)]
    body = max(parts, key=lambda p: len(text(p))) if parts else ""
    body = re.sub(r"\[ThaiHaBooks\]", "", body, flags=re.I)
    clean = gb.clean_description(body)
    clean = re.sub(r"^(Giới thiệu sách|Nội dung)\s*:\s*", "", clean, flags=re.I)
    return clean.strip()


def drop_title_line(desc: str, *titles: str) -> str:
    """Store blurbs often open with the book title on its own line; drop it."""
    first, _, rest = desc.partition("\n")

    def norm(t: str) -> str:
        return re.sub(r"\W+", "", t).lower()

    if rest and any(t and norm(first).startswith(norm(t)[:20]) for t in titles):
        return rest.strip()
    return desc


def haravan_record(store: str, handle: str) -> dict | None:
    cfg = STORES[store]
    data = fetch(f"{cfg['base']}/products/{handle}.json", as_json=True) or {}
    p = data.get("product")
    if not p:
        return None
    tags = [t.strip() for t in (p.get("tags") or "").split(",")]

    def tag(prefix: str) -> str:
        return next((t[len(prefix) :] for t in tags if t.lower().startswith(prefix)), "")

    body = p.get("body_html") or ""
    images = [i.get("src", "") for i in p.get("images") or []]
    year = tag("namxb_")[:4]
    pages = re.search(r"Số trang\s*:?\s*(\d+)", text(body))
    imprint = tag("nhaxb_")
    return {
        "external_id": str(p.get("id")),
        "store_title": p.get("title") or "",
        "store_author": tag("tacgia_")
        or (p.get("vendor") if p.get("vendor") not in (None, "", "Khác") else ""),
        "publisher": f"{cfg['publisher']} · NXB {imprint}" if imprint else cfg["publisher"],
        "isbn_13": vn_isbn13(body),
        "page_count": int(pages.group(1)) if pages else None,
        "published_date": year if year.isdigit() else "",
        "description": drop_title_line(description(body), p.get("title") or ""),
        "cover_url": (images[0] if images else "").replace("http://", "https://"),
        "source_url": f"{cfg['base']}/products/{handle}",
    }


def sapo_record(handle: str, want_volume: int | None) -> dict | None:
    cfg = STORES["KIM_DONG"]
    d = fetch(f"{cfg['base']}/{handle}.json", as_json=True)
    if not d:
        return None
    content = d.get("content") or ""
    flat = text(content)
    images = [i if isinstance(i, str) else (i or {}).get("src", "") for i in d.get("images") or []]
    cover = images[0] if images else ""
    external = str(d.get("id"))
    year = ""
    variants = d.get("variants") or []
    if handle.startswith("tap-le-") and want_volume:
        # A "single volumes" listing: pick the variant for the wanted volume and only a cover
        # whose file name names that volume (the featured image is usually the newest volume).
        v = next((v for v in variants if re.search(rf"\b0*{want_volume}\b", v.get("title") or "")), None)
        if not v:
            return None
        external = f"{d.get('id')}-{v.get('id')}"
        year = (re.search(r"\((\d{4})\)", v.get("title") or "") or [None, ""])[1]
        vol_img = v.get("image") or {}
        vol_src = vol_img.get("src") if isinstance(vol_img, dict) else ""
        named = [u for u in images if re.search(rf"tap-0*{want_volume}(?!\d)|-{want_volume}-bia", u)]
        cover = vol_src or (named[0] if named else "")
    authors = re.search(r"Tác giả:\s*(.+?)\s+(?:Đối tượng|Khuôn Khổ|Số trang|Định dạng)", flat)
    pages = re.search(r"Số trang:\s*(\d+)", flat)
    blurb = re.split(r"Bộ sách:\s*[^\n]+?(?=\s[A-ZÀ-Ỹ“\"])", flat, maxsplit=1)
    return {
        "external_id": external,
        "store_title": d.get("name") or "",
        "store_author": authors.group(1).strip() if authors else "",
        "publisher": cfg["publisher"],
        "isbn_13": vn_isbn13(content),
        "page_count": int(pages.group(1)) if pages else None,
        "published_date": year,
        "description": gb.clean_description(blurb[-1] if len(blurb) > 1 else ""),
        "cover_url": (cover or "").replace("http://", "https://"),
        "source_url": f"{cfg['base']}/{handle}",
    }


def find_volume_one(
    store: str, prefix: str, standalone: bool, all_handles: list[str]
) -> tuple[dict | None, int | None, str]:
    slugs = [u.rsplit("/", 1)[-1] for u in all_handles]
    mine = [s for s in slugs if s.startswith(prefix) and not SKIP.search(s)]
    if standalone:
        ordered = sorted(mine, key=lambda s: (s != prefix, len(s)))
        for s in ordered[:2]:
            rec = haravan_record(store, s)
            if rec:
                return rec, None, s
        return None, None, ""
    numbered = sorted(
        ((volume_of(s, prefix), s) for s in mine), key=lambda t: (t[0] is None, t[0] or 0, len(t[1]))
    )
    # an unnumbered base handle is usually volume 1 (e.g. Thái Hà's first Oregairu listing)
    if prefix in mine and not any(v == 1 for v, _ in numbered):
        numbered.insert(0, (1, prefix))
    if STORES[store]["kind"] == "sapo":
        single = next(
            (s for s in slugs if s.startswith("tap-le-" + prefix) and "light-novel" in s), None
        ) or next((s for s in slugs if s.startswith("tap-le-" + prefix)), None)
        has_one = any(v == 1 for v, _ in numbered)
        if single and not has_one:
            rec = sapo_record(single, 1)
            if rec:
                return rec, 1, single
    for vol, s in numbered:
        if vol is None or re.search(r"-phan-\d", s):
            continue  # spin-off arcs ("Phần 2 …") are separate series
        rec = sapo_record(s, vol) if STORES[store]["kind"] == "sapo" else haravan_record(store, s)
        if rec and not re.search(r"\bmanga\b|truyện tranh", rec["store_title"], flags=re.I):
            return rec, vol, s
    return None, None, ""


def main(dry_run: bool) -> None:
    payload = json.loads(OUT.read_text(encoding="utf-8"))
    cache = {store: handles(cfg["base"]) for store, cfg in STORES.items()}
    for store, urls in cache.items():
        print(f"{store}: {len(urls)} products in sitemap", flush=True)

    added, report = [], []
    for store, prefix, title, original, authors, extra, standalone in SERIES:
        rec, vol, handle = find_volume_one(store, prefix, standalone, cache[store])
        if not rec:
            print(f"  - {title}: no Vietnamese edition found on {store}", flush=True)
            report.append({"title": title, "store": store, "found": False})
            continue
        subtitle = "" if standalone else f"Tập {vol}"
        color = dominant_color(rec["cover_url"]) if rec["cover_url"] else ""
        book = {
            "source": store,
            "external_id": rec["external_id"],
            "title": title,
            "subtitle": subtitle,
            "original_title": original,
            "authors": authors,
            "categories": [CATEGORY["slug"], *extra],
            "description": rec["description"],
            "page_count": rec["page_count"],
            "language": "vi",
            "publisher": rec["publisher"],
            "published_date": rec["published_date"],
            "isbn_10": "",
            "isbn_13": rec["isbn_13"],
            "cover_url": rec["cover_url"],
            "cover_color": color,
            "cover_from_original": False,
            "source_url": rec["source_url"],
        }
        added.append(book)
        report.append(
            {
                "title": title,
                "store": store,
                "found": True,
                "volume": vol,
                "handle": handle,
                "store_title": rec["store_title"],
                "store_author": rec["store_author"],
                "cover": bool(rec["cover_url"]),
                "isbn": rec["isbn_13"],
            }
        )
        flag = "" if standalone or vol == 1 else f"  (earliest volume on store: {vol})"
        print(f"  + {title} {subtitle} <- {handle}{flag}", flush=True)

    REPORT.write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"{len(added)}/{len(SERIES)} series found. Report: {REPORT.name}")
    if dry_run:
        return
    keep = [b for b in payload["books"] if CATEGORY["slug"] not in b.get("categories", [])]
    payload["books"] = keep + added
    if not any(c["slug"] == CATEGORY["slug"] for c in payload["categories"]):
        payload["categories"].append(CATEGORY)
    payload["attribution"] = (
        "Metadata: NXB Kim Đồng, NXB Trẻ, Nhã Nam, Alpha Books, IPM, Thái Hà Books, Google Books, Open Library. Covers courtesy of the publishers and providers."
    )
    OUT.write_text(json.dumps(payload, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    print(f"Wrote {OUT} ({len(payload['books'])} books).")


if __name__ == "__main__":
    main(dry_run="--dry-run" in sys.argv)
