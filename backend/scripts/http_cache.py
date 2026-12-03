"""Tiny on-disk cache for development-time metadata fetches.

Keeps repeated seed builds from spending API quota or re-hitting publisher
sites. Keys never include API keys. The cache directory is git-ignored.
"""

from __future__ import annotations

import hashlib
import json
import re
from pathlib import Path

CACHE_DIR = Path(__file__).resolve().parent / ".cache"


def _path(url: str) -> Path:
    clean = re.sub(r"([?&])key=[^&]+", r"\1", url)
    return CACHE_DIR / (hashlib.sha256(clean.encode()).hexdigest()[:32] + ".json")


def get(url: str):
    p = _path(url)
    if p.exists():
        return json.loads(p.read_text(encoding="utf-8"))["body"]
    return None


def put(url: str, body) -> None:
    CACHE_DIR.mkdir(exist_ok=True)
    clean = re.sub(r"([?&])key=[^&]+", r"\1", url)
    _path(url).write_text(json.dumps({"url": clean, "body": body}, ensure_ascii=False), encoding="utf-8")
