# 02 — Scope and Release Plan

## 1. MVP (must ship)

| Area | Included |
|---|---|
| Auth | Register, login, logout, refresh, profile basics |
| Catalog | Seed catalog, browse, search, category filter, book detail |
| Library | Add/remove/archive, status, current page, private rating |
| Reading | Start, pause, resume, finish, cancel, active-session restore |
| Goals | Weekly/monthly goals for books, pages or minutes |
| Journal | Private entries, optional book association, CRUD |
| Quotes | Save/edit/delete quote with optional page and note |
| Dashboard | Current reading, goal progress, recent activity, summary |
| Insights | Basic totals, time series, category distribution, streak |
| Admin | Django Admin for books/authors/categories |
| Quality | Responsive design, loading/empty/error states, tests, deployment |

## 2. Should-have after core MVP is stable

- Reading calendar heatmap.
- Export journal to PDF or Markdown.
- Advanced library collections.
- More advanced filters and sorting.
- Book recommendations based on user-selected categories and reading history.
- Import/export personal library.
- Email verification and password reset.
- Multiple themes, including dark mode.

## 3. Explicitly out of scope

- EPUB/PDF reader.
- Uploading or distributing copyrighted book files.
- Social feed, followers, public reviews, comments or messaging.
- AI chatbot or LLM-powered recommendation.
- E-commerce, payment or subscriptions.
- Realtime collaboration.
- Native mobile app.
- Microservices or event-driven infrastructure.

## 4. Release gates

### Gate A — Foundation
- Repository structure and environments work.
- Design tokens and base layouts exist.
- Django connects to PostgreSQL.
- Custom User model is created before first migration.
- Health check and API schema are available.

### Gate B — Catalog and library
- Catalog seed data loads idempotently.
- Search/detail endpoints work.
- Authenticated user can manage only their own library.
- Frontend can browse and save books.

### Gate C — Reading loop
- Session state machine is implemented and tested.
- Server owns timing calculations.
- Active session restores after refresh.
- Progress updates correctly.

### Gate D — Reflection and goals
- Goals calculate from real data.
- Journal and quote ownership is enforced.
- Dashboard/insights use actual records.

### Gate E — Release
- Responsive and accessibility pass.
- Critical E2E flows pass.
- Production environment variables and migrations documented.
- No known critical security or data-integrity issues.

## 5. Scope change rule

Any new feature must answer:
1. Which user problem does it solve?
2. Is it required for the core loop?
3. What is its implementation and testing cost?
4. Which existing task will be delayed or removed?

Do not expand MVP without explicit product-owner approval.
