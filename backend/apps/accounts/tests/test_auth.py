import pytest
from django.conf import settings
from django.core.cache import cache
from django.db import IntegrityError

from apps.accounts.models import User

pytestmark = pytest.mark.django_db

CSRF = {"HTTP_X_REQUESTED_WITH": "ReadSpace"}


def register(anon, **overrides):
    payload = {"email": "New.Reader@Example.com", "password": "Reading-is-fun-42", "display_name": "Lan"}
    payload.update(overrides)
    return anon.post("/api/v1/auth/register/", payload, format="json")


def test_register_normalizes_email_and_sets_refresh_cookie(anon):
    res = register(anon)
    assert res.status_code == 201
    assert res.data["user"]["email"] == "new.reader@example.com"
    assert res.data["user"]["timezone"] == "Asia/Ho_Chi_Minh"
    assert "access" in res.data
    assert "refresh" not in res.data  # refresh token never in JSON
    cookie = res.cookies[settings.REFRESH_COOKIE_NAME]
    assert cookie["httponly"]
    assert cookie["path"] == "/api/v1/auth/"


def test_register_rejects_duplicate_email_case_insensitively(anon, make_user):
    make_user(email="taken@example.com")
    res = register(anon, email="TAKEN@example.com")
    assert res.status_code == 400
    assert res.data["error"]["code"] == "validation_error"
    assert "email" in res.data["error"]["details"]


def test_register_rejects_weak_password(anon):
    res = register(anon, password="12345678")
    assert res.status_code == 400
    assert "password" in res.data["error"]["details"]


def test_email_unique_at_database_level(make_user):
    make_user(email="dup@example.com")
    with pytest.raises(IntegrityError):
        User.objects.create(email="dup@example.com", display_name="x")


def test_login_success_and_safe_failure(anon, make_user):
    make_user(email="reader@example.com", password="Reading-is-fun-42")
    ok = anon.post("/api/v1/auth/login/", {"email": "Reader@Example.com", "password": "Reading-is-fun-42"})
    assert ok.status_code == 200
    assert ok.data["user"]["email"] == "reader@example.com"

    wrong_pw = anon.post("/api/v1/auth/login/", {"email": "reader@example.com", "password": "nope-nope-1"})
    unknown = anon.post("/api/v1/auth/login/", {"email": "ghost@example.com", "password": "nope-nope-1"})
    assert wrong_pw.status_code == unknown.status_code == 401
    # Same message: does not reveal whether the account exists.
    assert wrong_pw.data["error"]["message"] == unknown.data["error"]["message"]


def test_refresh_rotates_and_old_token_is_rejected(anon):
    res = register(anon)
    old_cookie = res.cookies[settings.REFRESH_COOKIE_NAME].value

    refreshed = anon.post("/api/v1/auth/refresh/", **CSRF)
    assert refreshed.status_code == 200
    assert "access" in refreshed.data
    new_cookie = refreshed.cookies[settings.REFRESH_COOKIE_NAME].value
    assert new_cookie != old_cookie

    cache.clear()  # past the rotation grace window
    anon.cookies[settings.REFRESH_COOKIE_NAME] = old_cookie
    replay = anon.post("/api/v1/auth/refresh/", **CSRF)
    assert replay.status_code == 401
    assert replay.data["error"]["code"] == "session_expired"


def test_rotated_token_has_short_grace_window_then_expires(anon, monkeypatch):
    """A lost response (page reload mid-refresh) must not log the reader out."""
    res = register(anon)
    old_cookie = res.cookies[settings.REFRESH_COOKIE_NAME].value
    assert anon.post("/api/v1/auth/refresh/", **CSRF).status_code == 200

    # Browser never stored the new cookie and retries with the old one: still OK.
    anon.cookies[settings.REFRESH_COOKIE_NAME] = old_cookie
    assert anon.post("/api/v1/auth/refresh/", **CSRF).status_code == 200

    # After the grace window the rotated token is dead.
    from apps.accounts import views

    jti = views.token_backend.decode(old_cookie, verify=True)["jti"]
    cache.delete(views._grace_key(jti))
    anon.cookies[settings.REFRESH_COOKIE_NAME] = old_cookie
    assert anon.post("/api/v1/auth/refresh/", **CSRF).status_code == 401


def test_logout_closes_grace_window(anon):
    res = register(anon)
    old_cookie = res.cookies[settings.REFRESH_COOKIE_NAME].value
    anon.post("/api/v1/auth/refresh/", **CSRF)  # rotate: old cookie enters grace window
    assert anon.post("/api/v1/auth/logout/", **CSRF).status_code == 204
    anon.cookies[settings.REFRESH_COOKIE_NAME] = old_cookie
    assert anon.post("/api/v1/auth/refresh/", **CSRF).status_code == 401


def test_tampered_refresh_token_rejected(anon):
    res = register(anon)
    cookie = res.cookies[settings.REFRESH_COOKIE_NAME].value
    anon.cookies[settings.REFRESH_COOKIE_NAME] = cookie[:-4] + "AAAA"
    assert anon.post("/api/v1/auth/refresh/", **CSRF).status_code == 401


def test_refresh_requires_csrf_header(anon):
    register(anon)
    res = anon.post("/api/v1/auth/refresh/")
    assert res.status_code == 403


def test_refresh_without_cookie_is_204_no_session(anon):
    res = anon.post("/api/v1/auth/refresh/", **CSRF)
    assert res.status_code == 204
    assert "access" not in (res.data or {})


def test_logout_blacklists_refresh_token(anon):
    register(anon)
    cookie = anon.cookies[settings.REFRESH_COOKIE_NAME].value
    out = anon.post("/api/v1/auth/logout/", **CSRF)
    assert out.status_code == 204
    anon.cookies[settings.REFRESH_COOKIE_NAME] = cookie
    assert anon.post("/api/v1/auth/refresh/", **CSRF).status_code == 401


def test_me_requires_auth(anon):
    res = anon.get("/api/v1/users/me/")
    assert res.status_code == 401
    assert res.data["error"]["code"] == "not_authenticated"


def test_me_update_profile(api, user):
    res = api.patch(
        "/api/v1/users/me/", {"display_name": "  Minh  ", "timezone": "Europe/Paris"}, format="json"
    )
    assert res.status_code == 200
    assert res.data["display_name"] == "Minh"
    assert res.data["timezone"] == "Europe/Paris"

    bad = api.patch("/api/v1/users/me/", {"timezone": "Mars/Olympus"}, format="json")
    assert bad.status_code == 400

    # email is read-only
    api.patch("/api/v1/users/me/", {"email": "hijack@example.com"}, format="json")
    user.refresh_from_db()
    assert user.email != "hijack@example.com"


def test_health_endpoints(anon):
    assert anon.get("/api/v1/health/").data == {"status": "ok"}
    assert anon.get("/api/v1/health/db/").data["database"] == "ok"
