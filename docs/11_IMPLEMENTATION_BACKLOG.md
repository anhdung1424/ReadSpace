# 11 — Implementation Backlog

> **Status (2026-12-02):** Phases 0–7 implemented. Evidence: backend `uv run pytest` → 72 passed; frontend `npm test` → 29 passed; `npm run e2e` → 4 passed (E2E-01…04); `tsc` clean; ruff clean; oxlint 0 errors; OpenAPI schema validates with 0 warnings; `check --deploy` → only the optional HSTS-preload warning. Remaining open item: actual hosting deployment. Deviations are logged in doc 15 §4.

Use this as the implementation order. Work in small tasks and finish each vertical slice before moving on.

## Phase 0 — Repository inspection and planning

- [x] Inspect existing repository, branches, Git status and tooling.
- [x] Confirm runtime/package versions and dependency compatibility.
- [x] Identify existing code that should be preserved.
- [x] Create implementation plan and report conflicts.
- [x] Agree on folder structure and environment strategy.

Exit criteria: owner approves plan; no implementation changes required yet.

## Phase 1 — Foundation

### Backend
- [x] Create Django project and configuration.
- [x] Configure PostgreSQL and environment variables.
- [x] Create custom User model before initial migration.
- [x] Configure DRF, JWT strategy, CORS and OpenAPI.
- [x] Add health endpoint.
- [x] Add pytest configuration and base tests.

### Frontend
- [x] Create React + TypeScript + Vite app.
- [x] Configure routing and providers.
- [x] Configure Tailwind and design tokens.
- [x] Add API client and error handling.
- [x] Add TanStack Query.
- [x] Add app shell and responsive navigation.
- [x] Add base UI components.

Exit criteria:
- Both apps run locally.
- Frontend can call backend health endpoint.
- Database migrations work.
- Lint/type/test commands are documented.

## Phase 2 — Authentication and catalog

- [x] Implement register/login/refresh/logout.
- [x] Implement `/users/me/`.
- [x] Implement public Book/Author/Category models.
- [x] Add idempotent seed command.
- [x] Implement catalog list/search/filter/detail APIs.
- [x] Build login/register screens.
- [x] Build landing and Discover screens.
- [x] Build Book Detail screen.
- [x] Add auth and catalog tests.

Exit criteria: guest can discover books; user can authenticate and restore session.

## Phase 3 — Personal library

- [x] Implement UserBook model and constraints.
- [x] Implement add/update/archive APIs.
- [x] Enforce ownership.
- [x] Build My Library screen and filters.
- [x] Build library book detail view.
- [x] Add progress and rating controls.
- [x] Add cross-user authorization tests.

Exit criteria: user can manage a private library without data leakage.

## Phase 4 — Reading Room

- [x] Implement ReadingSession model and state machine.
- [x] Implement transactional session services.
- [x] Implement active session endpoint.
- [x] Implement start/pause/resume/finish/cancel endpoints.
- [x] Add concurrency and duration tests.
- [x] Build Reading Room UI.
- [x] Restore active session after refresh.
- [x] Update UserBook progress on finish.

Exit criteria: full reading-session loop works and survives refresh.

## Phase 5 — Goals, journal and quotes

- [x] Implement ReadingGoal model and APIs.
- [x] Implement goal progress selectors.
- [x] Build Goals screen and form.
- [x] Implement JournalEntry model and APIs.
- [x] Implement Quote model and APIs.
- [x] Build Journal timeline and editor.
- [x] Build quote management UI.
- [x] Add privacy/ownership tests.

Exit criteria: user can manage goals, notes and quotes privately.

## Phase 6 — Dashboard and insights

- [x] Define and test metric calculations.
- [x] Implement dashboard summary endpoint.
- [x] Implement insights overview/activity endpoints.
- [x] Build Dashboard.
- [x] Build Insights charts and empty states.
- [x] Add timezone and streak tests.

Exit criteria: displayed numbers derive from real records and documented definitions.

## Phase 7 — Polish, QA and release

- [x] Responsive QA at mobile/tablet/desktop.
- [x] Accessibility pass.
- [x] Visual consistency pass against Design System.
- [x] API and E2E regression tests.
- [x] Performance review and query optimization.
- [ ] Production deployment to a hosting provider (production settings, env vars and `check --deploy` are done; provider not chosen — see D-07 in doc 15).
- [x] README and setup documentation.
- [x] Demo account/seed instructions.
- [x] Final known-limitations report.

Exit criteria: all critical acceptance criteria pass; deployment is reproducible.

## Phase 8 — "Literary Editorial" UI redesign (docs/UI_REDESIGN_AUDIT.md, D-53–D-60)

- [x] Phase 0 audit: architecture, screen → component → API map, baseline screenshots (7 screens × 5 widths), conflicts and plan.
- [x] Foundations: palette, Literata, named type scale, shadow scale, `.paper` surface.
- [x] Shell & primitives: grouped sidebar with accent marker, shared workspace column, editorial PageHeader/SectionHeading, index-tab filters.
- [x] Dashboard, Explore, Library (cover grid default), Reading Room.
- [x] Journal, Goals, Statistics.
- [x] Regression: tsc, oxlint (0 errors), vitest 29/29, Playwright E2E 4/4, production build.
- [x] Section chapters per workspace tab (D-61).
- [x] Landing recomposed in the editorial style (D-62).

## Task execution rule

For every task:
1. State the task and acceptance criteria.
2. Inspect relevant files.
3. Implement the smallest cohesive change.
4. Add/update tests.
5. Run relevant validation.
6. Report files changed and results.
7. Mark task complete only with evidence.
