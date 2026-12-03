# 08 — REST API Contract

## 1. Conventions

- Base prefix: `/api/v1/`.
- JSON over HTTPS.
- Use trailing slashes consistently.
- Timestamps: ISO 8601 with timezone.
- IDs: opaque database IDs are acceptable for MVP.
- Pagination: DRF page-number pagination.
- Authentication: access JWT in `Authorization: Bearer <token>`; refresh token in secure HttpOnly cookie.
- Private endpoints require authentication.
- All object queries must be scoped to the authenticated user.

## 2. Standard response shapes

### Detail/success
```json
{
  "id": 42,
  "title": "Example"
}
```

### Paginated list
```json
{
  "count": 120,
  "next": "https://api.example.com/api/v1/books/?page=2",
  "previous": null,
  "results": []
}
```

### Error
Use a consistent custom exception response:
```json
{
  "error": {
    "code": "validation_error",
    "message": "Please correct the highlighted fields.",
    "details": {
      "current_page": ["This value is invalid."]
    }
  }
}
```

Do not leak stack traces, SQL details or whether another user's private object exists.

## 3. Authentication

| Method | Endpoint | Auth | Purpose |
|---|---|---|---|
| POST | `/auth/register/` | Public | Create account |
| POST | `/auth/login/` | Public | Login; return access token and set refresh cookie |
| POST | `/auth/refresh/` | Refresh cookie | Issue new access token |
| POST | `/auth/logout/` | Auth/cookie | Clear/revoke refresh token |
| GET | `/users/me/` | Required | Current profile |
| PATCH | `/users/me/` | Required | Update profile |

Example register:
```json
{
  "email": "reader@example.com",
  "password": "strong-password",
  "display_name": "Reader"
}
```

Example login response:
```json
{
  "access": "<short-lived-access-token>",
  "user": {
    "id": 1,
    "email": "reader@example.com",
    "display_name": "Reader",
    "timezone": "Asia/Ho_Chi_Minh"
  }
}
```

Refresh token must not be returned in JSON.

## 4. Catalog

| Method | Endpoint | Auth | Purpose |
|---|---|---|---|
| GET | `/books/` | Public | Browse/search/filter books |
| GET | `/books/{book_id}/` | Public | Book detail |
| GET | `/categories/` | Public | List categories |
| GET | `/authors/` | Public | List/search authors |

`GET /books/` query parameters:
- `search`: title, author or ISBN.
- `category`: category slug or ID.
- `language`: language code.
- `ordering`: `title` or `-created_at`.
- `page`: page number.
- `page_size`: bounded page size.

## 5. Personal library

| Method | Endpoint | Auth | Purpose |
|---|---|---|---|
| GET | `/library/` | Required | Current user's library |
| POST | `/library/` | Required | Add a catalog book |
| GET | `/library/{user_book_id}/` | Required | Detail of own library record |
| PATCH | `/library/{user_book_id}/` | Required | Update status/progress/rating |
| DELETE | `/library/{user_book_id}/` | Required | Archive/remove according to deletion policy |

Add request:
```json
{
  "book_id": 42,
  "status": "WANT_TO_READ"
}
```

Update request:
```json
{
  "status": "READING",
  "current_page": 65,
  "rating": 4
}
```

List filters:
- `status`
- `search`
- `ordering`: `-added_at`, `title`, `-updated_at`

## 6. Reading sessions

| Method | Endpoint | Auth | Purpose |
|---|---|---|---|
| GET | `/reading-sessions/` | Required | Own session history |
| GET | `/reading-sessions/active/` | Required | Current active/paused session |
| POST | `/reading-sessions/` | Required | Start session |
| POST | `/reading-sessions/{id}/pause/` | Required | Pause |
| POST | `/reading-sessions/{id}/resume/` | Required | Resume |
| POST | `/reading-sessions/{id}/finish/` | Required | Finish |
| POST | `/reading-sessions/{id}/cancel/` | Required | Cancel |

Start request:
```json
{
  "user_book_id": 17,
  "pages_start": 65
}
```

Finish request:
```json
{
  "pages_end": 82
}
```

The client must not submit `duration_seconds` as authoritative input. Backend returns:
- status
- started_at
- ended_at
- duration_seconds
- pages_start
- pages_end
- pages_read

## 7. Goals

| Method | Endpoint | Auth | Purpose |
|---|---|---|---|
| GET | `/goals/` | Required | Own goals |
| POST | `/goals/` | Required | Create goal |
| GET | `/goals/{goal_id}/` | Required | Goal detail |
| PATCH | `/goals/{goal_id}/` | Required | Update goal |
| DELETE | `/goals/{goal_id}/` | Required | Delete/archive goal |

Create request:
```json
{
  "metric": "PAGES",
  "period": "MONTHLY",
  "target_value": 500,
  "start_date": "2026-12-01",
  "end_date": "2026-12-31"
}
```

## 8. Journal and quotes

| Method | Endpoint | Auth | Purpose |
|---|---|---|---|
| GET | `/journal/entries/` | Required | Own entries |
| POST | `/journal/entries/` | Required | Create entry |
| GET | `/journal/entries/{id}/` | Required | Entry detail |
| PATCH | `/journal/entries/{id}/` | Required | Update entry |
| DELETE | `/journal/entries/{id}/` | Required | Delete entry |
| GET | `/journal/quotes/` | Required | Own quotes |
| POST | `/journal/quotes/` | Required | Create quote |
| PATCH | `/journal/quotes/{id}/` | Required | Update quote |
| DELETE | `/journal/quotes/{id}/` | Required | Delete quote |

Entry request:
```json
{
  "title": "A thought about attention",
  "content": "The passage made me think about...",
  "user_book_id": 17
}
```

Quote request:
```json
{
  "user_book_id": 17,
  "content": "A short quotation saved by the reader.",
  "page_number": 82,
  "personal_note": "Why this mattered to me."
}
```

## 9. Dashboard and insights

| Method | Endpoint | Auth | Purpose |
|---|---|---|---|
| GET | `/dashboard/summary/` | Required | Dashboard data |
| GET | `/insights/overview/` | Required | Aggregate insights |
| GET | `/insights/activity/` | Required | Activity time series |

Optional query parameters:
- `from`
- `to`
- `period` (`week`, `month`, `year`)

All date aggregation uses the user's timezone.

## 10. OpenAPI

- Generate schema with drf-spectacular.
- Expose Swagger UI in development.
- Keep schema synchronized with actual serializers and behavior.
- Do not document endpoints that do not exist.
- Add examples for session transitions and common validation errors.

## 11. API implementation rules

- Validate ownership in querysets and service layer.
- Return 404 for inaccessible private objects to avoid confirming their existence.
- Use transactions for session transitions and multi-record updates.
- Use `select_related`/`prefetch_related` to avoid N+1 queries.
- Paginate catalog, library, journal and session history.
- Add filtering only where it has a clear UI use case.
