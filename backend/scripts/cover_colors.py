"""Precompute each book's dominant cover color for the seed catalog.

Development-time tool (needs Pillow from the dev dependency group). The color
drives book spines and tinted backgrounds in the UI, so the browser never has
to read cover pixels (which cross-origin images often forbid).

Usage (from backend/):
    uv run python scripts/cover_colors.py                  # fills missing colors in seed_books.json
    uv run python scripts/cover_colors.py path/to/seed.json --all
"""

from __future__ import annotations

import colorsys
import io
import json
import sys
import time
import urllib.request
from pathlib import Path

from PIL import Image

USER_AGENT = "ReadSpace/0.1 (student course project; cover color extraction)"
DEFAULT_SEED = Path(__file__).resolve().parent.parent / "apps" / "catalog" / "data" / "seed_books.json"


def small_cover_url(url: str) -> str:
    # Smaller renditions are enough for a color and much faster to fetch.
    if "covers.openlibrary.org" in url:
        return url.replace("-L.jpg", "-S.jpg").split("?")[0] + "?default=false"
    return url


def dominant_color(url: str) -> str:
    """Return '#rrggbb' — the most prominent reasonably-saturated color, or ''."""
    req = urllib.request.Request(small_cover_url(url), headers={"User-Agent": USER_AGENT})
    try:
        with urllib.request.urlopen(req, timeout=20) as resp:
            data = resp.read()
        img = Image.open(io.BytesIO(data)).convert("RGB")
    except Exception as exc:  # noqa: BLE001 - dev tool; a missing color just falls back in the UI
        print(f"  ! {url}: {exc}", file=sys.stderr)
        return ""
    if img.width <= 2 or img.height <= 2:
        return ""
    img.thumbnail((48, 72))
    quant = img.quantize(colors=6, method=Image.Quantize.MEDIANCUT)
    palette = quant.getpalette() or []
    counts = sorted(quant.getcolors() or [], reverse=True)
    total = sum(c for c, _ in counts) or 1
    candidates = []
    for count, idx in counts:
        r, g, b = palette[idx * 3 : idx * 3 + 3]
        h, light, sat = colorsys.rgb_to_hls(r / 255, g / 255, b / 255)
        share = count / total
        # Prefer colors that read as "the cover's color", not paper white or ink black.
        usable = 0.12 < light < 0.88 and sat > 0.12
        candidates.append((usable and share >= 0.08, share, (r, g, b)))
    candidates.sort(key=lambda c: (c[0], c[1]), reverse=True)
    r, g, b = candidates[0][2]
    return f"#{r:02x}{g:02x}{b:02x}"


def cover_aspect(url: str) -> float:
    """Height/width of the image at `url` (0 if it can't be read)."""
    req = urllib.request.Request(url, headers={"User-Agent": USER_AGENT})
    try:
        with urllib.request.urlopen(req, timeout=20) as resp:
            img = Image.open(io.BytesIO(resp.read()))
        return img.height / img.width if img.width else 0.0
    except Exception:  # noqa: BLE001 - unreadable cover counts as unusable
        return 0.0


def main() -> None:
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    path = Path(args[0]) if args else DEFAULT_SEED
    redo = "--all" in sys.argv
    payload = json.loads(path.read_text(encoding="utf-8"))
    done = 0
    for book in payload["books"]:
        if not book.get("cover_url") or (book.get("cover_color") and not redo):
            continue
        book["cover_color"] = dominant_color(book["cover_url"])
        done += 1
        print(f"{book['cover_color'] or '-------'}  {book['title'][:60]}")
        time.sleep(0.2)
    path.write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"\nUpdated {done} cover colors in {path}")


if __name__ == "__main__":
    main()
