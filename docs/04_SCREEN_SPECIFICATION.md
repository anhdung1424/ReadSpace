# 04 — Screen-by-Screen UX Specification

This document defines the minimum content and behavior for each screen. The designer/agent may improve composition but must preserve the required information and interactions.

## Shared application states

Every data-driven screen must handle:
- Initial loading/skeleton.
- Loaded with data.
- Empty state.
- Error state with retry where appropriate.
- Permission/unauthenticated state.
- Responsive layout.
- Keyboard and focus behavior.

## 1. Landing page `/`

**Purpose:** communicate the product and invite discovery.

Sections:
- Editorial hero with clear headline, short supporting copy and primary CTA.
- Featured book/collection composition.
- Short explanation of Discover, Library, Reading Room and Journal.
- Product preview or selected workspace snapshot.
- Closing CTA and footer.

Interactions:
- Discover CTA opens `/discover`.
- Get started opens register.
- Login opens login.
- Public book cards open book detail.

Design:
- Strong editorial typography.
- Asymmetric composition is encouraged.
- Avoid generic SaaS hero with gradient blob and floating dashboard cards.
- Keep the page lightweight and readable.

## 2. Discover `/discover`

**Purpose:** help users find books.

Required:
- Page title and concise editorial introduction.
- Search input.
- Category filter.
- Optional language filter.
- Sort control.
- Featured/curated region using seeded content.
- Responsive book grid/list with consistent book-cover proportions.
- Pagination or load-more behavior.

Book card:
- Cover.
- Title.
- Author(s).
- Optional category or page count.
- Add-to-library action for authenticated user.
- Clear hover/focus behavior.

States:
- No search results.
- No books in selected category.
- Loading.
- Catalog API failure with retry.

## 3. Book detail `/books/:bookId`

**Purpose:** present bibliographic information and convert interest into a library action.

Required:
- Large cover.
- Title, subtitle, authors.
- Description.
- Categories/tags.
- Page count, language, publisher, publication date, ISBN when known.
- Add to library / current library status.
- Related books only if data exists; do not fabricate recommendations.

Interactions:
- Add to library.
- Choose initial status.
- If already saved, link to its library record.
- Guest save action redirects through auth and returns here.

## 4. Login `/login` and Register `/register`

Required:
- Clear form hierarchy.
- Email and password fields; register also asks display name.
- Inline validation.
- Password visibility toggle.
- Pending/loading state.
- Safe error feedback.
- Link between login and register.
- Accessible labels and error announcements.

Do not add social login buttons unless they work.

## 5. Dashboard `/app`

**Purpose:** help the reader continue their reading journey.

Information hierarchy:
1. Greeting and contextual date.
2. Active reading session or current-reading feature.
3. Reading goal progress.
4. Recent books/activity.
5. Quick actions: discover, add note, view library.
6. Small summary metrics.

Possible metrics:
- Books completed.
- Pages read.
- Reading time.
- Current streak.

All metrics must be derived from API data. Hide or gracefully explain metrics with insufficient history.

## 6. My Library `/app/library`

Required:
- Page heading and total count.
- Status tabs/filters: All, Want to Read, Reading, Completed, Paused, Dropped.
- Search within user's library.
- Sort by recently added, title or progress.
- Book cover and title.
- Status, progress and optional rating.
- Actions: update status, update progress, open book record, remove/archive.

States:
- First-use empty state with Discover CTA.
- Empty filtered state.
- Loading and error.

## 7. Library book view `/app/library/:userBookId`

Required:
- Book metadata.
- Current status and progress.
- Update current page.
- Personal rating.
- Start/continue reading.
- Related journal entries and quotes.
- Recent sessions for this book, if available.
- Remove/archive action with confirmation.

## 8. Reading Room `/app/reading`

**Purpose:** focused session interface.

When no active session:
- Choose a book from user's `READING` library items.
- Show current progress.
- Start reading action.
- Explain that time is tracked while session is active.

When active:
- Book title and cover.
- Large timer.
- Start/pause/resume state.
- Current page / ending page input.
- Finish and cancel actions.
- Small focus-oriented supporting copy.
- Do not clutter the page with charts or unrelated navigation.

When paused:
- Show paused state clearly.
- Timer remains stable.
- Resume and Finish actions are available.

When finished:
- Show duration and pages read.
- Confirm updated progress.
- CTA to add a note or return to dashboard.

Reliability:
- Read active session from API on mount.
- Timer display derives from server timestamps and session state.
- Client may animate display between server syncs, but server calculates persisted duration.

## 9. Journal `/app/journal`

Required:
- Editorial page heading.
- New entry CTA.
- Chronological list/timeline.
- Entry title or first-line preview.
- Date.
- Associated book if any.
- Search/filter only if implemented fully.
- Empty state with a helpful prompt.

## 10. Journal editor `/app/journal/new` and edit

Required:
- Title (optional).
- Content editor.
- Optional book selector restricted to user's library.
- Save and cancel.
- Unsaved-change warning.
- Clear saved/error feedback.

MVP editor can be a well-designed textarea with Markdown support. Do not introduce a complex rich-text editor without approval.

## 11. Quotes

Quotes may be managed within a book view or a dedicated section in Journal.

Required:
- Quote text.
- Optional page number.
- Optional personal note.
- Associated book.
- Edit/delete.
- Private by default.

## 12. Goals `/app/goals`

Required:
- Active goals with progress.
- Create goal form.
- Metric selector: books/pages/minutes.
- Period selector: weekly/monthly.
- Target input.
- Start/end date handling.
- Edit/archive.
- Empty state.

Use clear progress indicators and restrained celebration. Avoid guilt-based language.

## 13. Insights `/app/insights`

Required:
- Date range or period selector if supported.
- Summary metrics.
- Reading activity over time.
- Category distribution where enough data exists.
- Completed books.
- Reading streak with definition/tooltips.

Charts:
- Accessible labels and text summaries.
- Responsive.
- Empty state for insufficient data.
- No invented sample values in real user accounts.

## 14. Profile and settings `/app/settings`

Required:
- Display name.
- Email (read-only if email change is not implemented).
- Avatar (optional).
- Timezone.
- Save feedback.
- Logout.

Do not show controls that have no backend support.

## 15. Global error and system screens

- 404 not found.
- 403/permission denied.
- General API error.
- Session expired.
- Offline/network unavailable.
- Skeleton loading patterns.
- Empty-state patterns.

All screens must use shared shell, typography, spacing and interaction conventions.
