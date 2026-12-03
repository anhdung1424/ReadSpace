"""Create (or reset) a clearly-labelled demo account for presentations and the demo video.

Demo data is isolated in its own account (demo@readspace.local) and never
touches other users. The command refuses to run with DEBUG=False unless
--force is given, so it cannot be run blindly against production.

The library is curated (fixed titles, falling back to random catalogue books when a
title is missing) and the reading history spans ~4 months so the dashboard, goals,
calendar and highlights all have something real to show. Notes and quotes are
labelled as demo content; quotes are placeholders, never invented lines attributed
to real authors.

Usage:
    uv run python manage.py seed_demo
"""

import random
from datetime import datetime, time, timedelta

from django.conf import settings
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction
from django.utils import timezone

from apps.accounts.models import User
from apps.catalog.models import Book
from apps.core.timeutils import local_today, month_bounds, user_tz, week_bounds
from apps.goals.models import ReadingGoal
from apps.journal.models import JournalEntry, Quote
from apps.library.models import UserBook
from apps.reading.models import ReadingSession

DEMO_EMAIL = "demo@readspace.local"
DEMO_PASSWORD = "ReadSpace-demo-2026"

# (title, status, reading window in days-ago (start, end), progress for open books, rating)
PLAN = [
    ("Hoàng tử bé", "COMPLETED", (112, 104), None, 5),
    ("Nhà giả kim", "COMPLETED", (100, 86), None, 4),
    ("Rừng Na Uy", "COMPLETED", (84, 58), None, 4),
    ("Frankenstein", "COMPLETED", (56, 38), None, 5),
    ("Trăm năm cô đơn", "PAUSED", (50, 42), 0.22, None),
    ("Tôi thấy hoa vàng trên cỏ xanh", "READING", (36, 0), 0.62, None),
    ("Circe", "READING", (24, 0), 0.46, None),
    ("Dược sư tự sự", "READING", (12, 0), 0.31, None),
    ("Thư viện nửa đêm", "WANT_TO_READ", None, None, None),
    ("Tam thể", "WANT_TO_READ", None, None, None),
    ("Mắt biếc", "WANT_TO_READ", None, None, None),
    ("Hội chứng tuổi thanh xuân", "WANT_TO_READ", None, None, None),
]

NOTES = [
    (
        "Tôi thấy hoa vàng trên cỏ xanh",
        "Ghi chép demo: tuổi thơ trong trang sách",
        "Ghi chép mẫu của tài khoản demo.\n\nĐọc chậm lại ở những đoạn tả làng quê — "
        "mỗi chương giống một bức ảnh cũ. Muốn đọc tiếp vào cuối tuần.",
        3,
    ),
    (
        "Circe",
        "Ghi chép demo: giọng kể ngôi thứ nhất",
        "Ghi chép mẫu (demo): thích cách câu chuyện được kể từ góc nhìn của Circe, "
        "chậm rãi và rất riêng. Đánh dấu vài đoạn để đọc lại.",
        9,
    ),
    (
        None,
        "Nhịp đọc buổi tối",
        "Ghi chép mẫu (demo): 30 phút đọc trước khi ngủ, tắt điện thoại — dễ vào nhịp hơn hẳn.",
        15,
    ),
    (
        "Frankenstein",
        "Ghi chép demo: đọc xong một cuốn kinh điển",
        "Ghi chép mẫu (demo): cuốn sách khác hẳn hình dung ban đầu.",
        38,
    ),
]


class Command(BaseCommand):
    help = "Create or reset the demo account with sample reading history (development only)."

    def add_arguments(self, parser):
        parser.add_argument("--force", action="store_true", help="Allow running with DEBUG=False")
        parser.add_argument("--seed", type=int, default=7)

    @transaction.atomic
    def handle(self, *args, **options):
        if not settings.DEBUG and not options["force"]:
            raise CommandError("Refusing to create demo data with DEBUG=False (use --force deliberately).")
        pool = list(Book.objects.exclude(cover_url="").exclude(page_count=None).order_by("id"))
        if len(pool) < 15:
            raise CommandError("Seed the catalog first: python manage.py seed_catalog")

        rng = random.Random(options["seed"])
        User.objects.filter(email=DEMO_EMAIL).delete()  # only the demo account is reset
        user = User.objects.create_user(email=DEMO_EMAIL, password=DEMO_PASSWORD, display_name="Bạn Đọc Demo")
        tz = user_tz(user)
        today = local_today(user)
        now = timezone.now()

        def at(day, hour, minute=0):
            return datetime.combine(day, time(hour, minute), tzinfo=tz)

        used: set[int] = set()

        def book_titled(title: str) -> Book:
            found = next((b for b in pool if b.title == title and b.id not in used), None)
            found = found or rng.choice([b for b in pool if b.id not in used])
            used.add(found.id)
            return found

        entries: dict[str, UserBook] = {}
        sessions = 0
        for title, status, window, progress, rating in PLAN:
            book = book_titled(title)
            # created as "want to read" and moved to its final status together with its dates
            # (status/date check constraints are satisfied in one update)
            ub = UserBook.objects.create(user=user, book=book, status="WANT_TO_READ")
            entries[title] = ub
            if not window:
                UserBook.objects.filter(pk=ub.pk).update(added_at=now - timedelta(days=rng.randint(3, 60)))
                continue
            start, end = window
            target = book.page_count if status == "COMPLETED" else int(book.page_count * progress)
            days = [today - timedelta(days=d) for d in range(start, end - 1, -1)]
            # rest days keep it human, but the last few days stay active so the streak is real
            days = [d for d in days if (today - d).days <= 4 or rng.random() > 0.28]
            per_day = max(3, round(target / max(1, len(days))))
            page = 0
            for i, day in enumerate(days):
                end_page = target if i == len(days) - 1 else min(target, page + per_day + rng.randint(-3, 4))
                if end_page <= page:
                    continue
                minutes = max(10, round((end_page - page) * rng.uniform(1.3, 1.9)))
                hour = rng.choice([21, 21, 22, 20, 7, 12]) if rng.random() < 0.9 else 15
                ended = at(day, hour, rng.randint(5, 55))
                if ended > now:
                    ended = now - timedelta(minutes=rng.randint(30, 90))
                ReadingSession.objects.create(
                    user_book=ub,
                    status="COMPLETED",
                    started_at=ended - timedelta(minutes=minutes),
                    ended_at=ended,
                    accumulated_seconds=minutes * 60,
                    duration_seconds=minutes * 60,
                    pages_start=page,
                    pages_end=end_page,
                )
                sessions += 1
                page = end_page
            fields = {
                "status": status,
                "current_page": page,
                "added_at": at(days[0], 19) - timedelta(days=2),
                "started_at": at(days[0], 19),
            }
            if status == "COMPLETED":
                fields.update(rating=rating, completed_at=at(days[-1], 22))
            UserBook.objects.filter(pk=ub.pk).update(**fields)

        ws, we = week_bounds(today)
        ms, me = month_bounds(today)
        ReadingGoal.objects.create(
            user=user, metric="MINUTES", period="WEEKLY", target_value=210, start_date=ws, end_date=we
        )
        ReadingGoal.objects.create(
            user=user, metric="PAGES", period="MONTHLY", target_value=600, start_date=ms, end_date=me
        )
        ReadingGoal.objects.create(
            user=user, metric="BOOKS", period="MONTHLY", target_value=2, start_date=ms, end_date=me
        )

        for title, heading, content, days_ago in NOTES:
            entry = JournalEntry.objects.create(
                user=user, user_book=entries.get(title) if title else None, title=heading, content=content
            )
            JournalEntry.objects.filter(pk=entry.pk).update(
                created_at=now - timedelta(days=days_ago, hours=2)
            )

        for title, page_share, note in [("Circe", 0.4, "Câu muốn đọc lại (demo)."), ("Hoàng tử bé", 0.5, "")]:
            ub = entries[title]
            ub.refresh_from_db()
            Quote.objects.create(
                user_book=ub,
                content="Trích dẫn mẫu của tài khoản demo — hãy thay bằng câu bạn yêu thích trong sách.",
                page_number=max(1, int(ub.book.page_count * page_share)),
                personal_note=note,
            )

        self.stdout.write(
            self.style.SUCCESS(
                f"Demo account ready: {DEMO_EMAIL} / {DEMO_PASSWORD} ({sessions} reading sessions)"
            )
        )
