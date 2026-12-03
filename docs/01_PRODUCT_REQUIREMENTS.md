# 01 — Product Requirements Document (PRD)

## 1. Goals

- Deliver a polished personal reading web application.
- Make book discovery and library management pleasant and intuitive.
- Provide reliable reading-session tracking and progress persistence.
- Help users reflect through private journal entries and quotations.
- Present useful, accurate reading summaries.
- Demonstrate sound frontend engineering, backend domain design, relational data modeling, testing and deployment.

## 2. Non-goals

The MVP is not:
- An ebook reader or file-hosting platform.
- A bookstore or payment platform.
- A public social network.
- A publisher/catalog management SaaS.
- An AI chatbot or complex recommendation engine.
- A real-time collaborative application.

## 3. Actors and permissions

| Actor | Permissions |
|---|---|
| Guest | View public landing page, browse/search public catalog and book details, register/login |
| Authenticated user | Manage own profile, library, sessions, goals, journal and quotes |
| Admin | Manage catalog and moderate operational data through Django Admin; must not casually inspect private journal content |

There is no separate editor/moderator role in MVP.

## 4. Functional requirements

### AUTH — Authentication and profile

**AUTH-01 Register**
- User can register with email, password and display name.
- Email is normalized and unique, case-insensitively.
- Password must meet configured minimum strength.
- On success, user is authenticated or redirected to login according to the implemented flow.
- Email verification is not required in MVP.

**AUTH-02 Login/logout**
- User can log in with email and password.
- Invalid credentials produce a safe, non-revealing error.
- Logout invalidates the refresh-token session/cookie.
- Protected routes redirect unauthenticated users to login.

**AUTH-03 Session restoration**
- A page refresh must restore the authenticated state through the refresh-token flow.
- Access tokens must not be persisted in localStorage.

**AUTH-04 Profile**
- User can view/update display name, avatar and timezone.
- Default timezone: `Asia/Ho_Chi_Minh`.
- Email changes and password reset can be deferred if time is limited; do not show nonfunctional controls.

### CAT — Book catalog and discovery

**CAT-01 Browse**
- Guest and authenticated users can browse catalog books.
- Results are paginated.
- Book cards show cover, title, author and selected metadata.
- Missing covers use a consistent local placeholder.

**CAT-02 Search**
- Search supports title, author and ISBN where available.
- Search is debounced on the client.
- Empty query does not trigger unnecessary requests.

**CAT-03 Filter and sort**
- Filter by category/genre and language.
- Sort by title and recently added.
- Additional sort modes require explicit product approval.

**CAT-04 Book detail**
- Show title, subtitle, authors, description, categories, page count, language, publisher, publication date, ISBN and cover when available.
- Missing metadata is omitted gracefully.
- Authenticated users can add the book to their library.

**CAT-05 Catalog resilience**
- Seeded books remain available without external API access.
- External provider errors do not break the discovery experience.

### LIB — Personal library

**LIB-01 Add book**
- Authenticated user can add a catalog book to their library.
- Duplicate user-book entries are prevented.
- Default status is `WANT_TO_READ` unless the user chooses another status.

**LIB-02 Status**
- Supported statuses: `WANT_TO_READ`, `READING`, `COMPLETED`, `PAUSED`, `DROPPED`.
- User can change status.
- Completing a book records `completed_at`.
- Reopening a completed book clears or revises completion state according to explicit user action; do not silently erase history.

**LIB-03 Progress**
- User can update current page.
- Current page must be between 0 and the known page count.
- Progress percentage is derived, not stored as the source of truth.
- If page count is unknown, show page progress without percentage.

**LIB-04 Rating**
- User may add a personal rating from 1 to 5.
- Rating is private and belongs to UserBook.
- Do not present it as a public community rating.

**LIB-05 Remove**
- User can remove a book from their library after a clear confirmation.
- Define deletion behavior for related sessions, journal entries and quotes carefully. Prefer soft removal/archive or a transaction that preserves journal content; do not cascade-delete personal writing without explicit confirmation.

### READ — Reading sessions

**READ-01 Start**
- User can start a session for a book with status `READING`.
- If the book is `WANT_TO_READ`, the product may move it to `READING` after confirmation or as a clearly communicated action.
- At most one active session per user.
- Server records the start timestamp.

**READ-02 Pause**
- User can pause an active session.
- Backend accumulates elapsed time for the current segment.
- Paused time is not counted.

**READ-03 Resume**
- User can resume a paused session.
- Backend starts a new timing segment.
- A completed/cancelled session cannot be resumed.

**READ-04 Finish**
- User can finish a session and optionally enter ending page.
- Backend calculates duration using server timestamps.
- Ending page must not be less than starting page and must not exceed known page count.
- Backend updates UserBook progress.
- Session becomes immutable for timing transitions after completion.

**READ-05 Cancel**
- User can cancel an active or paused session.
- Cancelled session is excluded from reading-time insights.
- Define whether cancelled elapsed time is retained for audit; it must not count toward metrics.

**READ-06 Restore**
- Active session is retrieved from API on app load.
- Refreshing the page must not reset elapsed time.

### GOAL — Reading goals

**GOAL-01 Create**
- User can create a goal with metric, target, period and date range.
- Metrics: `BOOKS`, `PAGES`, `MINUTES`.
- Periods: `WEEKLY`, `MONTHLY`.
- Target must be a positive integer.
- Start/end dates must be valid and aligned with the chosen period.

**GOAL-02 Manage**
- User can view, edit and archive/delete their own goals.
- Prevent accidental duplicate active goals for the same metric and period window.

**GOAL-03 Progress**
- Progress is derived from completed books, pages read or completed reading-session minutes within the goal window.
- Cancelled sessions do not count.
- Goal progress must be calculated in the user's timezone.

### JOURNAL — Journal and quotes

**JOURNAL-01 Create/edit**
- User can create, edit and delete private journal entries.
- An entry may optionally link to one of the user's UserBook records.
- Fields: title (optional), content, optional associated book.
- Content is plain text or safe Markdown; do not render unsanitized HTML.

**JOURNAL-02 Browse**
- User can browse their entries in reverse chronological order.
- Filter by associated book and date range if implemented.
- Empty state provides a useful call to action.

**JOURNAL-03 Quotes**
- User can save a quote linked to a book in their library.
- Optional page number and personal note.
- Quote content is private.
- User can edit/delete their own quotes.

### DASH — Dashboard

**DASH-01 Summary**
- Show current reading book/session state.
- Show relevant reading goal progress.
- Show recent library activity.
- Show summary metrics derived from real data.

**DASH-02 Actions**
- Provide obvious routes to continue reading, discover books, add notes and review goals.

### INSIGHT — Reading insights

**INSIGHT-01 Overview**
- Show books completed, pages read, reading time and activity by day/week/month.
- Show genre/category distribution where data is sufficient.
- Show reading streak only when derived from actual local calendar dates.

**INSIGHT-02 Accuracy**
- Use completed sessions and library records according to documented metric definitions.
- Avoid double counting.
- Show empty states rather than invented values.
- Use the user's timezone for day boundaries.

### ADMIN — Catalog administration

**ADMIN-01**
- Admin can create/update books, authors and categories through Django Admin.
- Admin forms validate ISBN and relationships where practical.
- Catalog management is separate from personal library records.

## 5. User stories

- As a guest, I want to explore books before creating an account.
- As a reader, I want to save a book so I can find it later.
- As a reader, I want to distinguish books I want to read, am reading and have completed.
- As a reader, I want to time a reading session without losing it after refresh.
- As a reader, I want to update the page where I stopped.
- As a reader, I want to set a realistic reading goal.
- As a reader, I want to keep private reflections and memorable quotes.
- As a reader, I want to see a truthful summary of my reading activity.

## 6. Non-functional requirements

**NFR-01 Responsive:** usable at 360px mobile width, tablet and desktop.  
**NFR-02 Accessibility:** semantic HTML, keyboard navigation, visible focus, labels, adequate contrast and reduced-motion support.  
**NFR-03 Performance:** avoid unnecessary re-renders and requests; paginate catalog; lazy-load noncritical imagery.  
**NFR-04 Security:** enforce ownership on every private endpoint; secure password and token handling.  
**NFR-05 Reliability:** reading-session transitions are transactional and server-timed.  
**NFR-06 Maintainability:** typed frontend, modular Django apps, documented API and automated tests.  
**NFR-07 Observability:** useful structured logs for backend errors without logging passwords, tokens or private journal content.  
**NFR-08 Localization:** UI strings centralized; timezone-aware date/time handling.  
**NFR-09 Data integrity:** database constraints for uniqueness and valid ranges where possible.  
**NFR-10 Graceful degradation:** external catalog failure does not prevent use of seeded catalog.

## 7. Acceptance criteria for MVP

MVP is acceptable only when the complete core loop in `00_PRODUCT_OVERVIEW.md` works for a newly registered user and all private data is isolated between two test accounts.
