import re

from django.core.exceptions import ValidationError
from django.core.validators import MinValueValidator
from django.db import models
from django.db.models import Q


def normalize_isbn(value: str) -> str:
    return re.sub(r"[^0-9Xx]", "", value or "").upper()


def isbn10_is_valid(isbn: str) -> bool:
    if not re.fullmatch(r"\d{9}[\dX]", isbn):
        return False
    total = sum((10 - i) * (10 if ch == "X" else int(ch)) for i, ch in enumerate(isbn))
    return total % 11 == 0


def isbn13_is_valid(isbn: str) -> bool:
    if not re.fullmatch(r"\d{13}", isbn):
        return False
    total = sum(int(ch) * (1 if i % 2 == 0 else 3) for i, ch in enumerate(isbn))
    return total % 10 == 0


class Author(models.Model):
    name = models.CharField(max_length=200)
    biography = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["name"]
        indexes = [models.Index(fields=["name"])]

    def __str__(self) -> str:
        return self.name


class Category(models.Model):
    name = models.CharField(max_length=100)
    slug = models.SlugField(max_length=100, unique=True)

    class Meta:
        ordering = ["name"]
        verbose_name_plural = "categories"

    def __str__(self) -> str:
        return self.name


class Book(models.Model):
    class Source(models.TextChoices):
        MANUAL = "MANUAL", "Manual"
        OPEN_LIBRARY = "OPEN_LIBRARY", "Open Library"
        GOOGLE_BOOKS = "GOOGLE_BOOKS", "Google Books"
        KIM_DONG = "KIM_DONG", "NXB Kim Đồng"
        NXB_TRE = "NXB_TRE", "NXB Trẻ"
        NHA_NAM = "NHA_NAM", "Nhã Nam"
        ALPHA_BOOKS = "ALPHA_BOOKS", "Alpha Books"
        IPM = "IPM", "IPM"
        THAI_HA = "THAI_HA", "Thái Hà Books"

    title = models.CharField(max_length=300)
    original_title = models.CharField(
        max_length=300, blank=True, help_text="Title of the original work, for translated editions"
    )
    subtitle = models.CharField(max_length=300, blank=True)
    description = models.TextField(blank=True)
    isbn_10 = models.CharField(max_length=10, blank=True)
    isbn_13 = models.CharField(max_length=13, blank=True)
    page_count = models.PositiveIntegerField(null=True, blank=True, validators=[MinValueValidator(1)])
    language = models.CharField(max_length=8, blank=True, help_text="ISO 639-1 code, e.g. 'en', 'vi'")
    publisher = models.CharField(max_length=200, blank=True)
    # Normalized "YYYY", "YYYY-MM" or "YYYY-MM-DD" — never invents missing parts.
    published_date = models.CharField(max_length=10, blank=True)
    cover_url = models.URLField(max_length=500, blank=True)
    # Dominant cover color ("#RRGGBB"), precomputed at seed time for spines and tinted backgrounds.
    cover_color = models.CharField(max_length=7, blank=True)
    # True when the shown cover belongs to the original-language edition (no
    # Vietnamese cover was available); the UI labels it so nothing is misattributed.
    cover_from_original = models.BooleanField(default=False)
    source_url = models.URLField(max_length=500, blank=True, help_text="Where the edition metadata came from")
    source = models.CharField(max_length=20, choices=Source.choices, default=Source.MANUAL)
    external_id = models.CharField(max_length=64, blank=True)
    authors = models.ManyToManyField(Author, related_name="books", blank=True)
    categories = models.ManyToManyField(Category, related_name="books", blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["title"]
        constraints = [
            models.UniqueConstraint(
                fields=["source", "external_id"],
                condition=~Q(external_id=""),
                name="catalog_book_unique_provider_identity",
            ),
            models.CheckConstraint(
                condition=Q(page_count__isnull=True) | Q(page_count__gt=0),
                name="catalog_book_page_count_positive",
            ),
        ]
        indexes = [
            models.Index(fields=["isbn_13"]),
            models.Index(fields=["isbn_10"]),
            models.Index(fields=["-created_at"]),
        ]

    def __str__(self) -> str:
        return self.title

    def save(self, *args, **kwargs):
        self.isbn_10 = normalize_isbn(self.isbn_10)
        self.isbn_13 = normalize_isbn(self.isbn_13)
        super().save(*args, **kwargs)

    def clean(self):
        self.isbn_10 = normalize_isbn(self.isbn_10)
        self.isbn_13 = normalize_isbn(self.isbn_13)
        errors = {}
        if self.isbn_10 and not isbn10_is_valid(self.isbn_10):
            errors["isbn_10"] = "ISBN-10 không hợp lệ."
        if self.isbn_13 and not isbn13_is_valid(self.isbn_13):
            errors["isbn_13"] = "ISBN-13 không hợp lệ."
        if self.cover_url and not self.cover_url.startswith("https://"):
            errors["cover_url"] = "Ảnh bìa phải dùng HTTPS."
        if errors:
            raise ValidationError(errors)
