# 13 — Seed Data and External Book Catalog

## 1. Data strategy

ReadSpace must be useful without any external provider.

Use:
1. Curated seed data for a reliable initial catalog and demo.
2. Optional Open Library integration to search/enrich additional metadata.

Do not make every page render depend on a live third-party request.

## 2. Seed catalog

Recommended initial size: approximately 100–150 books across a varied set of categories.

Include:
- Title and subtitle where available.
- Author(s).
- Category/genre.
- Short description.
- Page count where known.
- Language.
- Publisher/publication date where known.
- ISBN where available.
- Cover URL where available.

Data rules:
- Do not fabricate bibliographic facts.
- Use reliable metadata sources.
- Keep seed import idempotent.
- Use a management command such as `python manage.py seed_catalog`.
- Re-running the command must not duplicate books/authors/categories.
- Include local placeholder cover handling.
- Keep the seed dataset in a documented machine-readable file or fixture.

## 3. Open Library integration

Backend-only integration:
- Search provider from Django, not directly from React.
- Normalize provider response into the local Book model.
- Import only when user selects a result or when explicitly needed.
- Cache results to avoid repeated requests.
- Set a descriptive User-Agent if required by provider policy.
- Handle timeout, rate limit, malformed response and missing cover.
- Do not scrape or download full book content.

External provider is optional. Seeded catalog must continue to work if provider is unavailable.

## 4. Metadata normalization

Normalize:
- ISBN: remove hyphens/spaces; preserve ISBN-10/13 separately.
- Language: ISO language code when known.
- Publication date: store a date or normalized year/date representation without inventing month/day.
- Authors: deduplicate carefully; avoid merging unrelated people based only on common names.
- Cover URL: validate scheme and host; provide placeholder on failure.

## 5. Cover images and copyright

- Display book covers only as catalog metadata imagery.
- Respect provider terms and attribution requirements.
- Do not bundle copyrighted book files.
- Do not use random image search URLs as permanent cover URLs.
- Ensure missing cover has a designed local fallback.
