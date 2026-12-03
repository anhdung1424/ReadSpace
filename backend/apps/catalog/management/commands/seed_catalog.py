"""Load the curated seed catalog idempotently.

Re-running never duplicates books, authors or categories:
- categories are keyed by slug,
- books by (source, external_id),
- authors by exact name (only within the seed file; we avoid merging unrelated
  people beyond an exact name match from the same curated dataset).

--prune removes catalog books that are no longer in the seed file *and* that no
reader has in their library (personal data is never touched).
"""

import json
import re
from pathlib import Path

from django.core.management.base import BaseCommand
from django.db import transaction
from django.db.models import Count

from apps.catalog.models import Author, Book, Category

DEFAULT_PATH = Path(__file__).resolve().parents[2] / "data" / "seed_books.json"
HEX_COLOR = re.compile(r"^#[0-9a-fA-F]{6}$")


class Command(BaseCommand):
    help = "Load (or update) the curated seed book catalog. Safe to run repeatedly."

    def add_arguments(self, parser):
        parser.add_argument("--file", default=str(DEFAULT_PATH), help="Path to seed JSON")
        parser.add_argument(
            "--prune",
            action="store_true",
            help="Remove books missing from the seed file that are in nobody's library",
        )

    @transaction.atomic
    def handle(self, *args, **options):
        path = Path(options["file"])
        payload = json.loads(path.read_text(encoding="utf-8"))

        categories = {}
        for item in payload["categories"]:
            category, _ = Category.objects.update_or_create(
                slug=item["slug"], defaults={"name": item["name"]}
            )
            categories[item["slug"]] = category

        created = updated = 0
        seen_ids: set[int] = set()
        for item in payload["books"]:
            color = item.get("cover_color") or ""
            defaults = {
                "title": item["title"][:300],
                "subtitle": (item.get("subtitle") or "")[:300],
                "original_title": (item.get("original_title") or "")[:300],
                "description": item.get("description") or "",
                "page_count": item.get("page_count") or None,
                "language": item.get("language") or "",
                "publisher": (item.get("publisher") or "")[:200],
                "published_date": item.get("published_date") or "",
                "isbn_10": item.get("isbn_10") or "",
                "isbn_13": item.get("isbn_13") or "",
                "cover_url": item.get("cover_url") or "",
                "cover_color": color if HEX_COLOR.match(color) else "",
                "cover_from_original": bool(item.get("cover_from_original")),
                "source_url": (item.get("source_url") or "")[:500],
            }
            book, was_created = Book.objects.update_or_create(
                source=item["source"], external_id=item["external_id"], defaults=defaults
            )
            seen_ids.add(book.id)
            created += was_created
            updated += not was_created

            authors = []
            for name in item.get("authors", []):
                author = Author.objects.filter(name=name).order_by("id").first() or Author.objects.create(
                    name=name
                )
                authors.append(author)
            book.authors.set(authors)
            book.categories.set(
                [categories[slug] for slug in item.get("categories", []) if slug in categories]
            )

        pruned = kept = 0
        if options["prune"]:
            stale = Book.objects.exclude(id__in=seen_ids).annotate(readers=Count("user_books"))
            kept = stale.filter(readers__gt=0).count()
            removable = Book.objects.filter(id__in=stale.filter(readers=0).values("id"))
            pruned = removable.count()
            removable.delete()
            Author.objects.filter(books__isnull=True).delete()

        msg = f"Seed catalog loaded: {created} created, {updated} updated, {len(categories)} categories."
        if options["prune"]:
            msg += f" Pruned {pruned} stale books; kept {kept} stale books still in readers' libraries."
        self.stdout.write(self.style.SUCCESS(msg))
