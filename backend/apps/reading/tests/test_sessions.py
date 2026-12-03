import threading
from datetime import timedelta

import pytest
from django.db import IntegrityError, connection, transaction
from django.utils import timezone

from apps.core.exceptions import ConflictError
from apps.library.models import UserBook
from apps.reading import services
from apps.reading.models import ReadingSession

pytestmark = pytest.mark.django_db


class Clock:
    def __init__(self):
        self.now = timezone.now().replace(microsecond=0)

    def advance(self, seconds):
        self.now += timedelta(seconds=seconds)

    def __call__(self):
        return self.now


@pytest.fixture
def clock(monkeypatch):
    c = Clock()
    monkeypatch.setattr("django.utils.timezone.now", c)
    return c


@pytest.fixture
def reading_book(user, book):
    return UserBook.objects.create(user=user, book=book, status="READING", current_page=20)


def start(api, ub, **extra):
    return api.post("/api/v1/reading-sessions/", {"user_book_id": ub.id, **extra}, format="json")


def test_full_lifecycle_excludes_paused_time(api, reading_book, clock):
    s = start(api, reading_book).data
    assert s["status"] == "ACTIVE"
    assert s["pages_start"] == 20

    clock.advance(600)  # read 10 min
    paused = api.post(f"/api/v1/reading-sessions/{s['id']}/pause/").data
    assert paused["status"] == "PAUSED"
    assert paused["accumulated_seconds"] == 600
    assert paused["current_segment_started_at"] is None

    clock.advance(3600)  # paused 1h — must not count
    assert api.get("/api/v1/reading-sessions/active/").data["elapsed_seconds"] == 600

    resumed = api.post(f"/api/v1/reading-sessions/{s['id']}/resume/").data
    assert resumed["status"] == "ACTIVE"
    clock.advance(300)
    assert api.get("/api/v1/reading-sessions/active/").data["elapsed_seconds"] == 900

    done = api.post(f"/api/v1/reading-sessions/{s['id']}/finish/", {"pages_end": 45}, format="json").data
    assert done["status"] == "COMPLETED"
    assert done["duration_seconds"] == 900
    assert done["pages_read"] == 25
    assert done["ended_at"] is not None
    reading_book.refresh_from_db()
    assert reading_book.current_page == 45

    assert api.get("/api/v1/reading-sessions/active/").status_code == 204


def test_finish_from_paused_and_client_duration_is_ignored(api, reading_book, clock):
    s = start(api, reading_book).data
    clock.advance(120)
    api.post(f"/api/v1/reading-sessions/{s['id']}/pause/")
    clock.advance(999)
    done = api.post(
        f"/api/v1/reading-sessions/{s['id']}/finish/", {"duration_seconds": 99999}, format="json"
    ).data
    assert done["duration_seconds"] == 120
    assert done["pages_end"] is None
    assert done["pages_read"] == 0


def test_second_open_session_rejected(api, user, reading_book, make_book):
    other = UserBook.objects.create(user=user, book=make_book(), status="READING")
    assert start(api, reading_book).status_code == 201
    res = start(api, other)
    assert res.status_code == 409
    assert res.data["error"]["code"] == "session_already_open"


def test_paused_session_also_blocks_new_start(api, user, reading_book, make_book):
    s = start(api, reading_book).data
    api.post(f"/api/v1/reading-sessions/{s['id']}/pause/")
    other = UserBook.objects.create(user=user, book=make_book(), status="READING")
    assert start(api, other).status_code == 409


def test_start_moves_want_to_read_to_reading(api, user, book):
    ub = UserBook.objects.create(user=user, book=book, status="WANT_TO_READ")
    assert start(api, ub).status_code == 201
    ub.refresh_from_db()
    assert ub.status == "READING"
    assert ub.started_at is not None


def test_cannot_start_completed_or_dropped(api, user, make_book):
    for status in ("COMPLETED", "DROPPED"):
        ub = UserBook.objects.create(
            user=user,
            book=make_book(),
            status=status,
            completed_at=timezone.now() if status == "COMPLETED" else None,
        )
        res = start(api, ub)
        assert res.status_code == 400
        assert res.data["error"]["code"] == "book_not_startable"


def test_invalid_transitions(api, reading_book):
    s = start(api, reading_book).data
    assert api.post(f"/api/v1/reading-sessions/{s['id']}/resume/").status_code == 409
    api.post(f"/api/v1/reading-sessions/{s['id']}/finish/", {}, format="json")
    for action in ("pause", "resume", "finish", "cancel"):
        res = api.post(f"/api/v1/reading-sessions/{s['id']}/{action}/", {}, format="json")
        assert res.status_code == 409, action
        assert res.data["error"]["code"] == "invalid_transition"


def test_cancelled_cannot_resume_and_keeps_audit_time(api, reading_book, clock):
    s = start(api, reading_book).data
    clock.advance(200)
    cancelled = api.post(f"/api/v1/reading-sessions/{s['id']}/cancel/").data
    assert cancelled["status"] == "CANCELLED"
    assert cancelled["accumulated_seconds"] == 200
    assert cancelled["duration_seconds"] is None
    assert api.post(f"/api/v1/reading-sessions/{s['id']}/resume/").status_code == 409


def test_page_validation(api, reading_book):
    assert start(api, reading_book, pages_start=999).status_code == 400
    s = start(api, reading_book, pages_start=30).data
    below = api.post(f"/api/v1/reading-sessions/{s['id']}/finish/", {"pages_end": 10}, format="json")
    assert below.status_code == 400
    assert "pages_end" in below.data["error"]["details"]
    over = api.post(f"/api/v1/reading-sessions/{s['id']}/finish/", {"pages_end": 201}, format="json")
    assert over.status_code == 400
    assert ReadingSession.objects.get(pk=s["id"]).status == "ACTIVE"


def test_db_constraints_protect_invariants(reading_book):
    now = timezone.now()
    with pytest.raises(IntegrityError), transaction.atomic():
        ReadingSession.objects.create(user_book=reading_book, status="ACTIVE", started_at=now)
    with pytest.raises(IntegrityError), transaction.atomic():
        ReadingSession.objects.create(
            user_book=reading_book, status="COMPLETED", started_at=now, current_segment_started_at=None
        )


def test_other_user_cannot_see_or_control_session(api, other_api, reading_book):
    s = start(api, reading_book).data
    assert other_api.get("/api/v1/reading-sessions/active/").status_code == 204
    assert other_api.get(f"/api/v1/reading-sessions/{s['id']}/").status_code == 404
    for action in ("pause", "finish", "cancel"):
        res = other_api.post(f"/api/v1/reading-sessions/{s['id']}/{action}/", {}, format="json")
        assert res.status_code == 404
    # cannot start a session on someone else's library record
    assert (
        other_api.post(
            "/api/v1/reading-sessions/", {"user_book_id": reading_book.id}, format="json"
        ).status_code
        == 404
    )
    assert ReadingSession.objects.get(pk=s["id"]).status == "ACTIVE"


def test_history_filter_by_user_book(api, reading_book):
    s = start(api, reading_book).data
    api.post(f"/api/v1/reading-sessions/{s['id']}/finish/", {}, format="json")
    res = api.get("/api/v1/reading-sessions/", {"user_book": reading_book.id})
    assert res.data["count"] == 1


@pytest.mark.django_db(transaction=True)
def test_concurrent_starts_create_only_one_open_session(make_user, make_book):
    user = make_user()
    books = [UserBook.objects.create(user=user, book=make_book(), status="READING") for _ in range(2)]
    barrier = threading.Barrier(2)
    results = []

    def worker(ub):
        try:
            barrier.wait()
            services.start_session(user, ub)
            results.append("ok")
        except ConflictError:
            results.append("conflict")
        finally:
            connection.close()

    threads = [threading.Thread(target=worker, args=(ub,)) for ub in books]
    for t in threads:
        t.start()
    for t in threads:
        t.join()

    assert sorted(results) == ["conflict", "ok"]
    assert ReadingSession.objects.filter(user_book__user=user, status__in=["ACTIVE", "PAUSED"]).count() == 1
