# 06 — System Architecture

## 1. Architecture decision

Use a **modular monolith**:
- One Django deployment.
- One PostgreSQL database.
- Separate Django apps by business domain.
- One React SPA consuming a versioned REST API.

This is simpler to build, test and deploy than microservices while preserving clear domain boundaries.

## 2. Technology choices

### Frontend
- React + TypeScript.
- Vite.
- React Router.
- Tailwind CSS.
- TanStack Query for server state.
- Zustand for limited client-side shared state.
- React Hook Form + Zod.
- Motion.
- Recharts.
- Lucide icons.
- Vitest + React Testing Library + Playwright.

### Backend
- Python 3.12+.
- Django 5.2 LTS or a newer supported LTS release if all dependencies are compatible.
- Django REST Framework.
- PostgreSQL 16+ (or a newer supported major).
- Simple JWT or equivalent maintained JWT package, with secure cookie handling.
- django-filter.
- drf-spectacular.
- Pillow if avatar/image upload is implemented.
- pytest + pytest-django.

Pin exact versions only after checking compatibility. Keep lockfiles and document runtime versions.

## 3. High-level architecture

```mermaid
flowchart TB
  U[User Browser]
  subgraph FE[React + TypeScript SPA]
    P[Pages and Layouts]
    F[Feature Modules]
    Q[TanStack Query]
    S[Zustand]
    C[API Client]
    P --> F
    F --> Q
    F --> S
    Q --> C
  end

  subgraph BE[Django REST Framework]
    R[API Router /api/v1]
    A[Accounts]
    CAT[Catalog]
    L[Library]
    READ[Reading]
    G[Goals]
    J[Journal]
    I[Insights]
    R --> A
    R --> CAT
    R --> L
    R --> READ
    R --> G
    R --> J
    R --> I
  end

  DB[(PostgreSQL)]
  EXT[Open Library API - optional]
  MEDIA[Media Storage - optional]

  U --> FE
  C -->|HTTPS JSON| R
  A --> DB
  CAT --> DB
  L --> DB
  READ --> DB
  G --> DB
  J --> DB
  I --> DB
  CAT -. optional enrichment .-> EXT
  BE -. optional uploads .-> MEDIA
```

## 4. Backend domain modules

Suggested Django apps:
- `accounts`: custom user, profile, authentication-related endpoints.
- `catalog`: Book, Author, Category and external catalog import.
- `library`: UserBook and personal library operations.
- `reading`: ReadingSession and session state transitions.
- `goals`: ReadingGoal.
- `journal`: JournalEntry and Quote.
- `insights`: read-only aggregation/query services.

Each app may contain:
- `models.py`
- `serializers.py`
- `views.py`
- `urls.py`
- `services.py` for multi-step business operations
- `selectors.py` for complex read queries, if useful
- `tests/`

Do not create empty abstractions merely to follow a pattern.

## 5. Frontend organization

Suggested structure:

```text
frontend/src/
  app/
    router.tsx
    providers/
  assets/
  components/
    ui/
    shared/
  features/
    auth/
    catalog/
    library/
    reading/
    goals/
    journal/
    insights/
  layouts/
  pages/
  services/
    api-client.ts
  hooks/
  stores/
  styles/
  types/
```

Each feature owns its relevant components, hooks, API functions, query keys and types. Shared UI components belong in `components/ui`; domain-specific components stay within their feature.

## 6. State management

- TanStack Query: catalog data, user library, goals, sessions, journal and insights from API.
- Zustand: small cross-page client state only, such as an ephemeral UI preference or client display state.
- Form state: React Hook Form.
- Do not duplicate API data in Zustand.
- Do not treat the browser timer as the source of truth.

## 7. Reading-session service

All transitions go through backend service functions:
- `start_session(user, user_book)`
- `pause_session(user, session)`
- `resume_session(user, session)`
- `finish_session(user, session, ending_page)`
- `cancel_session(user, session)`

Use database transactions and row locking where necessary. Enforce at most one active session per user in service logic while locking the user row to prevent concurrent starts.

Timing model:
- `accumulated_seconds`: completed running segments.
- `current_segment_started_at`: non-null only while running.
- `started_at`: initial session start.
- `ended_at`: final completion time.
- `duration_seconds`: persisted final active duration when completed.
- Paused time is excluded.
- Server clock is authoritative.

## 8. API conventions

- Prefix: `/api/v1/`.
- JSON request/response.
- ISO 8601 timestamps with timezone.
- Pagination for list endpoints.
- Stable error format.
- OpenAPI schema generated from DRF.
- Ownership derived from authenticated user, never trusted from request body.

## 9. External integration boundary

Open Library is an optional catalog enrichment provider.
- Backend calls provider; frontend does not call it directly.
- Normalize provider data before saving.
- Cache/import selected book metadata.
- Handle timeouts, rate limits and missing fields.
- Seed catalog remains usable without provider access.

## 10. Deployment topology

- Frontend static hosting.
- Django API hosting.
- Managed PostgreSQL.
- Optional object storage for avatars.
- HTTPS everywhere in production.
- Frontend and API should preferably share a registrable site using subdomains to simplify secure cookie behavior.

## 11. Observability

- Structured backend logs.
- Request IDs if practical.
- Log exceptions and operational failures.
- Never log credentials, access/refresh tokens, journal body text or quote content.
- Provide `/health/` or `/api/health/` endpoint that checks application availability; database check may be separate.
