# 10 — Test Strategy

## 1. Testing goals

- Verify the core reading loop end-to-end.
- Prevent cross-user data leakage.
- Protect reading-session timing/state invariants.
- Keep API contracts and UI behavior aligned.
- Catch responsive and accessibility regressions.

## 2. Frontend tests

Tools:
- Vitest.
- React Testing Library.
- Playwright for E2E.

Unit/component tests:
- Form validation.
- BookCard rendering and actions.
- Status filter behavior.
- Progress display.
- Timer display from session state.
- Empty/loading/error states.
- Navigation and protected-route behavior.

Do not test implementation details that users cannot observe.

## 3. Backend tests

Tools:
- pytest.
- pytest-django.
- DRF APIClient.

Model tests:
- Unique email.
- Unique UserBook per user/book.
- Rating range.
- Non-negative progress.
- Goal target/date validation.
- Session state constraints.

Service tests:
- Start session.
- Reject second active session.
- Pause excludes paused time.
- Resume starts a new segment.
- Finish computes server-side duration.
- Cancelled session excluded from insights.
- Finish updates progress.
- Concurrent starts do not create two active sessions.

API tests:
- Authentication required.
- User A cannot access User B's library/session/goal/journal/quote.
- Linked UserBook must belong to same user.
- Invalid page number rejected.
- Duplicate add handled.
- Pagination/filtering work.
- Error shape is consistent.

## 4. Critical E2E scenarios

### E2E-01 New user core loop
1. Register.
2. Discover a book.
3. Add it to library.
4. Set status to Reading.
5. Start a session.
6. Pause.
7. Refresh page.
8. Resume.
9. Finish with ending page.
10. Verify progress and session summary.

### E2E-02 Journal privacy
1. User A creates journal entry linked to a book.
2. User B attempts to access the entry ID.
3. API returns safe 404/denied response.
4. User A can still read and edit the entry.

### E2E-03 Goal progress
1. User creates monthly pages goal.
2. User completes a reading session with pages read.
3. Goal progress reflects the session.
4. Cancelled session does not count.

### E2E-04 Empty and failure states
- New user sees useful empty states.
- Catalog provider failure does not break seeded catalog.
- Network failure provides retry.
- No broken cover image.

## 5. Quality gates

Before a phase is considered complete:
- Relevant unit/component tests pass.
- Relevant backend tests pass.
- Type check passes.
- Lint passes.
- Migrations are checked.
- Critical E2E tests are updated when user-facing behavior changes.

Suggested commands should be documented in each app's package/config files. Do not invent command results.
