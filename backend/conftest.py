import itertools

import pytest
from django.core.cache import cache
from rest_framework.test import APIClient
from rest_framework_simplejwt.tokens import RefreshToken

from apps.accounts.models import User
from apps.catalog.models import Author, Book, Category

_counter = itertools.count(1)


@pytest.fixture(autouse=True)
def _reset_throttle_cache():
    # Throttle counters live in the cache; start every test from zero.
    cache.clear()


@pytest.fixture
def make_user(db):
    def _make(email=None, password="Reading-is-fun-42", **extra):
        n = next(_counter)
        extra.setdefault("display_name", f"Reader {n}")
        return User.objects.create_user(email=email or f"reader{n}@example.com", password=password, **extra)

    return _make


@pytest.fixture
def user(make_user):
    return make_user()


@pytest.fixture
def other_user(make_user):
    return make_user()


@pytest.fixture
def make_book(db):
    def _make(title=None, page_count=300, categories=(), authors=("Test Author",), **extra):
        n = next(_counter)
        book = Book.objects.create(title=title or f"Book {n}", page_count=page_count, **extra)
        book.authors.set([Author.objects.get_or_create(name=a)[0] for a in authors])
        book.categories.set(
            [
                Category.objects.get_or_create(slug=slug, defaults={"name": slug.title()})[0]
                for slug in categories
            ]
        )
        return book

    return _make


@pytest.fixture
def book(make_book):
    return make_book(title="The Quiet Reader", page_count=200)


def auth_client(user) -> APIClient:
    client = APIClient()
    client.credentials(HTTP_AUTHORIZATION=f"Bearer {RefreshToken.for_user(user).access_token}")
    return client


@pytest.fixture
def client_for():
    return auth_client


@pytest.fixture
def api(user):
    return auth_client(user)


@pytest.fixture
def other_api(other_user):
    return auth_client(other_user)


@pytest.fixture
def anon():
    return APIClient()
