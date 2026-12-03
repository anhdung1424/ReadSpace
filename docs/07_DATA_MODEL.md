# 07 — Data Model and ERD

## 1. Modeling principles

- `Book` is shared catalog metadata.
- `UserBook` represents one user's relationship with a catalog book.
- Reading progress, personal rating and status belong to `UserBook`, not `Book`.
- Journal entries and quotes are private.
- Insights are derived from normalized records; do not store redundant aggregates in MVP unless performance evidence requires it.
- Use a custom Django User model from the first migration.

## 2. ERD

```mermaid
erDiagram
  USER ||--o{ USER_BOOK : owns
  BOOK ||--o{ USER_BOOK : saved_as
  BOOK }o--o{ AUTHOR : written_by
  BOOK }o--o{ CATEGORY : categorized_as
  USER_BOOK ||--o{ READING_SESSION : has
  USER ||--o{ READING_GOAL : sets
  USER ||--o{ JOURNAL_ENTRY : writes
  USER_BOOK o|--o{ JOURNAL_ENTRY : optionally_links
  USER_BOOK ||--o{ QUOTE : contains

  USER {
    bigint id PK
    string email UK
    string display_name
    string timezone
    datetime date_joined
  }
  BOOK {
    bigint id PK
    string title
    string isbn_10
    string isbn_13
    int page_count
    string language
    string cover_url
    string source
    string external_id
  }
  AUTHOR {
    bigint id PK
    string name
  }
  CATEGORY {
    bigint id PK
    string name
    string slug UK
  }
  USER_BOOK {
    bigint id PK
    bigint user_id FK
    bigint book_id FK
    string status
    int current_page
    int rating
    datetime added_at
    datetime completed_at
  }
  READING_SESSION {
    bigint id PK
    bigint user_book_id FK
    datetime started_at
    datetime current_segment_started_at
    datetime ended_at
    int accumulated_seconds
    int duration_seconds
    int pages_start
    int pages_end
    string status
  }
  READING_GOAL {
    bigint id PK
    bigint user_id FK
    string metric
    string period
    int target_value
    date start_date
    date end_date
    boolean is_archived
  }
  JOURNAL_ENTRY {
    bigint id PK
    bigint user_id FK
    bigint user_book_id FK
    string title
    text content
    datetime created_at
    datetime updated_at
  }
  QUOTE {
    bigint id PK
    bigint user_book_id FK
    text content
    int page_number
    text personal_note
    datetime created_at
  }
```

## 3. Entity definitions

### User
Use Django custom user with email as login identifier.
- `id`
- `email` unique and normalized
- `display_name`
- `timezone` default `Asia/Ho_Chi_Minh`
- `avatar` optional
- Django auth fields and timestamps

### Book
- `id`
- `title` required
- `subtitle` optional
- `description` optional
- `isbn_10`, `isbn_13` optional
- `page_count` optional positive integer
- `language` optional ISO language code
- `publisher` optional
- `published_date` optional
- `cover_url` optional
- `source` optional (`MANUAL`, `OPEN_LIBRARY`, etc.)
- `external_id` optional
- `authors` many-to-many
- `categories` many-to-many
- `created_at`, `updated_at`

Constraints:
- ISBN values normalized.
- Unique provider identity for (`source`, `external_id`) when both exist.
- Do not make title globally unique; different editions may share titles.
- Use indexes for title search and ISBN lookup where useful.

### Author
- `id`, `name`, optional biography.
- Many-to-many with Book.

### Category
- `id`, `name`, unique `slug`.
- Many-to-many with Book.

### UserBook
- `id`
- `user` FK
- `book` FK
- `status`: `WANT_TO_READ`, `READING`, `COMPLETED`, `PAUSED`, `DROPPED`
- `current_page` non-negative integer default 0
- `rating` nullable integer 1–5
- `added_at`
- `started_at` optional
- `completed_at` optional
- `updated_at`

Constraints:
- Unique (`user`, `book`).
- `current_page >= 0`.
- If page count exists, current page must not exceed it (validate in service/serializer; database cross-table check is not straightforward).
- Rating null or between 1 and 5.

### ReadingSession
- `id`
- `user_book` FK
- `status`: `ACTIVE`, `PAUSED`, `COMPLETED`, `CANCELLED`
- `started_at`
- `current_segment_started_at` nullable
- `ended_at` nullable
- `accumulated_seconds` non-negative integer default 0
- `duration_seconds` nullable until completion
- `pages_start` non-negative integer
- `pages_end` nullable non-negative integer
- `created_at`, `updated_at`

Invariants:
- `ACTIVE` requires `current_segment_started_at` not null.
- `PAUSED` requires `current_segment_started_at` null.
- `COMPLETED` requires `ended_at` and `duration_seconds`.
- `CANCELLED` cannot be resumed.
- `pages_end >= pages_start` when pages_end exists.
- Session owner is derived through `user_book.user`.
- At most one active session per user, enforced in a transactional service using a lock on the User row.
- Only completed sessions count toward reading-time insights.

### ReadingGoal
- `id`
- `user` FK
- `metric`: `BOOKS`, `PAGES`, `MINUTES`
- `period`: `WEEKLY`, `MONTHLY`
- `target_value` positive integer
- `start_date`, `end_date`
- `is_archived`
- `created_at`, `updated_at`

Constraints:
- `end_date >= start_date`.
- Prevent duplicate active goals for same user/metric/period/date window.
- Progress is calculated, not stored as authoritative state.

### JournalEntry
- `id`
- `user` FK
- `user_book` nullable FK
- `title` optional
- `content` required
- `created_at`, `updated_at`

Rules:
- If `user_book` is supplied, it must belong to the same user.
- Content is private.
- Store plain text or safe Markdown; never render arbitrary HTML.

### Quote
- `id`
- `user_book` FK
- `content` required
- `page_number` optional positive integer
- `personal_note` optional
- `created_at`, `updated_at`

Rules:
- Ownership derived through `user_book.user`.
- Validate page number against known page count when available.

## 4. Deletion and archival

Do not cascade-delete personal writing accidentally.
- Removing a UserBook should preferably archive/unlink it, or require explicit confirmation of what happens to associated sessions, journal entries and quotes.
- Recommended MVP behavior: allow archive/remove from active library while preserving journal entries and quotes; keep historical references readable.
- If hard deletion is implemented, define and test exact cascade behavior before shipping.

## 5. Time and timezone

- Store timestamps in UTC.
- Use timezone-aware Django datetimes.
- Convert to the user's timezone for daily/weekly/monthly summaries.
- Use `ZoneInfo`/Django timezone utilities.
- Never calculate streaks by comparing naive timestamps.

## 6. Insights definitions

- Books completed: UserBook records with completed status and valid completion date.
- Pages read: sum of `pages_read` for completed sessions, unless the product explicitly decides to use progress deltas. Prevent double counting.
- Reading minutes: sum of completed session `duration_seconds`.
- Active day: local calendar date with at least one qualifying completed reading session.
- Streak: consecutive local dates ending today or yesterday with qualifying activity; define the exact rule in API tests.
- Category distribution: derive from completed UserBook → Book categories; explain that a book may belong to multiple categories and totals may exceed 100% if counted non-exclusively.
