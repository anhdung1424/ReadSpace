# UI Redesign Audit — "Literary Editorial" (Phase 0)

Status: **audit approved (owner delegated the open choices, 2026-12-02); phases 1–5 implemented — see D-53–D-60 in doc 15.**
Date: 2026-12-02. Scope: the seven workspace screens named in the Master Art Direction spec
(Dashboard, Explore, Library, Reading Room, Journal, Goals, Statistics) plus the shell.
Backend, API contracts, schema and business logic are **out of scope** and will not change.

Evidence: 35 baseline screenshots (7 screens × 1440 / 1366 / 1024 / 768 / 390 px, demo
account) in `.playwright-mcp/baseline/` (git-ignored, local only).

---

## 1. Current architecture

```
Browser
 └─ React 19 + Vite 8 (TS strict)                          frontend/src
     ├─ app/router.tsx         React Router data router, lazy pages, viewTransition
     ├─ app/providers.tsx      TanStack Query client, auth bootstrap
     ├─ layouts/
     │   ├─ PublicLayout       landing / public catalog
     │   ├─ AuthLayout         login / register
     │   └─ WorkspaceLayout    sidebar (lg+), top bar + bottom nav (<lg), session pill
     ├─ pages/*                one file per route; compose features + shared UI
     ├─ features/<domain>/     api.ts (query/mutation hooks) + domain components
     │     auth · catalog · library · reading · journal · goals · insights
     ├─ components/ui/         Button, Dialog, Display, Feedback, Field (primitives)
     ├─ components/shared/     BookCover, BookCard/ShelfRow, Tactile (Book3D, spines…), Brand
     ├─ services/api-client.ts fetch wrapper, in-memory access token, single-flight refresh
     ├─ stores/                Zustand: auth-store, toast-store
     ├─ i18n/vi.ts             every user-facing string
     └─ styles/index.css       Tailwind 4 @theme tokens + tactile component classes
            │  REST /api/v1/  (JWT access in memory, refresh in HttpOnly cookie)
            ▼
Django 5.2 + DRF  (modular monolith: accounts, catalog, library, reading, goals,
                   journal, insights, core)  ──►  PostgreSQL 17
```

The redesign touches only `styles/`, `components/`, `layouts/`, `pages/`, the
presentational parts of `features/*`, and `i18n/vi.ts`. Every `features/*/api.ts`
stays as it is.

## 2. Screen → component → API map

| Screen (route) | Page file (lines) | Main components | Query hooks → endpoints |
|---|---|---|---|
| **Dashboard** `/app` | `DashboardPage.tsx` (346) | LampHero, ReadingStand (Book3D, ProgressRibbon), Keepsakes (latest quote + entry slip), Ledger (activity log), goals index-card (GoalProgressItem), month stats (MetricDisplay, NumberStamp), Shelf/SpineLink, shortcuts | `useDashboard` → `/dashboard/summary/`; `useActiveSession` → `/reading-sessions/active/`; `useMe` → `/users/me/` |
| **Explore** `/app/discover` | `DiscoverPage.tsx` (274) | search + SelectField ×2, FilterChips (categories), FeaturedCollection (Book3D fan), 14 × ShelfRow/ShelfRowItem/BookCard (QuickAdd), results grid | `useCategoryShelves` → `/categories/shelves/`; `useCategories` → `/categories/`; `useBooksInfinite` → `/books/` |
| Book detail `/app/discover/:id` | `BookDetailPage.tsx` (218) | tinted hero, Book3D (view transition), catalog card, AddToLibrary, related ShelfRow | `useBook` → `/books/:id/`; library mutations |
| **Library** `/app/library` | `LibraryPage.tsx` (192) | PageHeader, SegmentedControl (shelf/list), FilterChips (status counts), SearchInput, SelectField, LibraryShelves (spines + BookSheet drawer) or list (BookCover, ProgressBar, StatusSelect, ProgressDialog, ArchiveDialog) | `useLibrary` → `/library/`; `useLibrarySummary` → `/library/summary/`; mutations → `/library/:id/` |
| **Reading Room** `/app/reading` | `ReadingRoomPage.tsx` (506) | StartPanel (Shelf of SpineLinks + index-card start slip), ActivePanel (lamp-room, SessionTimer, page-edge meter, focus mode), FinishedPanel (slip), QuoteFormDialog | `useLibrary`; reading hooks → `/reading-sessions/`, `/active/`, `/:id/pause|resume|finish|cancel/` |
| **Journal** `/app/journal` | `JournalPage.tsx` (191) + Entry / Editor | PageHeader, SegmentedControl (entries/quotes), book SelectField, month groups → JournalEntryPreview (notebook slip timeline), QuoteBlock grid, QuoteFormDialog | `useJournalEntries` → `/journal/entries/`; `useQuotes` → `/journal/quotes/` |
| **Goals** `/app/goals` | `GoalsPage.tsx` (345) | PageHeader, GoalsOverview (ruled card, 4 figures), GoalProgressItem (segmented bar, 25/50/75 milestone pills), goal Dialog form, ConfirmDialog | `useGoals` → `/goals/` (+ create/update/delete) |
| **Statistics** `/app/insights` | `InsightsPage.tsx` (180) | PageHeader + period SegmentedControl, 5 × MetricDisplay, Highlights (3 index cards), ReadingCalendar (12-month heatmap), ActivityChart (Recharts bars), CategoryBars, completed-book covers | `useInsightsOverview` → `/insights/overview/`; `useActivity` → `/insights/activity/`; `useHighlights` → `/insights/highlights/`; `useReadingCalendar` → `/insights/calendar/` |

Every value on these screens comes from these endpoints. No metric, quote or
activity row is computed or invented on the client. That must stay true after the redesign.

## 3. Reusable components inventory

| Layer | Component | Reuse today | Verdict for redesign |
|---|---|---|---|
| ui | `Button`, `ButtonLink`, `IconButton` | everywhere | **Keep API**, restyle (radius, terracotta token) |
| ui | `Dialog` (modal / sheet), `ConfirmDialog` | 6 screens | Keep |
| ui | `PageHeader` | Library, Reading, Journal, Goals, Insights (not Dashboard/Explore) | **Rework into the single editorial header** used by all 7 screens |
| ui | `SegmentedControl`, `FilterChips` | Library, Journal, Goals, Insights, Explore | Keep API, restyle as an underline/tab style (fewer pills) |
| ui | `MetricDisplay`, `InfoTip`, `ProgressBar`, `RatingStars`, `Avatar` | Dashboard, Insights, Library | Keep; unify number typography |
| ui | `EmptyState`, `ErrorState`, `Skeleton`, `InlineAlert`, toasts | all | Keep; restyle EmptyState to editorial (text-led, no big icon disc) |
| ui | `SearchInput`, `SelectField`, `TextField` | Explore, Library, Journal, Goals, Reading | Keep |
| shared | `BookCover` (flat, designed fallback) | Library list, Insights, BookCard | **Primary cover primitive going forward** |
| shared | `Book3D` | Dashboard, Explore (featured), Book detail, Reading | Restrict (see conflict C-1) |
| shared | `BookSpine` / `SpineLink` / `Shelf` / `Bookend` | Dashboard, Library, Reading | Keep for *one* place each (see C-1) |
| shared | `StatusStamp`, `NumberStamp`, `ProgressRibbon` | Dashboard, Library | Reduce: stamps become typographic labels |
| shared | `BookCard`, `ShelfRow`, `ShelfRowItem` | Explore, Book detail | Keep, plus new collection layouts (C-6) |
| feature | `GoalProgressItem`, `ReadingCalendar`, `Highlights`, `ActivityChart`, `JournalEntryPreview`, `QuoteBlock` | 1–2 screens | Restyle in place |
| css | `index-card`, `notebook`, `library-card`, `stamp`, `desk-plank`, `lamp-room`, `shelf-plank` | 5 screens | Consolidate into a smaller set of editorial "paper" surfaces |

## 4. Current styling conventions

- **Tokens:** Tailwind 4 `@theme` in `styles/index.css`, 548 lines.
  - Colours: paper `#f4efe6`, surface `#fffcf7`, ink `#26231f`, ink-muted `#6b645a`, clay `#a85e45` / clay-dark `#854632`, olive, gold, line / line-strong, shelf woods, card `#fffaf0`.
  - Radii: 10 / 16 / 24.
  - Easing: one `ease-out-soft`.
- **Type:**
  - Display: Fraunces Variable, used for every H1/H2 and many numbers.
  - Body: Be Vietnam Pro.
  - Size scale: written ad hoc as arbitrary values (`text-[22px]`, `text-[15px]`, `text-[13px]`, `text-[34px]`…). There is no named scale.
- **Layout:**
  - `page-container` with per-page `max-w-*` overrides (Journal 1080, Goals ≈ 880, Editor 820, others full width).
  - Sidebar 244 px at lg+; bottom nav below lg.
- **Surfaces:** at least six different "paper object" treatments (index-card with tab, notebook ruling, library-card, slip, stamp, lamp-room). Each carries its own shadow recipe.
- **Motion:** Motion 14 is used for the session transitions, stamp-in, dialog / sheet keyframes and view transitions. `prefers-reduced-motion` is respected.
- **Copy:** all strings live in `i18n/vi.ts`. Labels and headings are in Vietnamese.

## 5. Known visual problems (from baseline screenshots)

### Shell / global
1. **Inconsistent content width and alignment.**
   - Journal and Goals are centred narrow columns; Dashboard, Library and Statistics run full width from the sidebar edge.
   - The page "left edge" jumps between screens (x ≈ 285 vs 342 vs 402 at 1440).
2. **The sidebar shell does not span full page height** on long pages. Its border ends mid-page in full-page captures.
3. **Active nav state is a filled pill.** It is generic and competes with the filter chips, which are pills too.
4. **No named type scale.** H2s range from 18 to 24 px between screens. Small labels at 12–13 px in `ink-muted` sit at the edge of readable.
5. **Colour contrast:** the accent `clay #a85e45` on paper is **4.21 : 1**, which fails WCAG AA for small text. It is used for links and eyebrow labels.
6. **Too many paper metaphors at once.** Index cards with tabs, notebook ruling, stamps, slips, shelves and lamp light all appear on the Dashboard. The result reads as a theme rather than editorial restraint.
7. **Book spines carry cryptic three-letter author codes** ("FRA", "MCC", "GUI") and truncated titles at low contrast. They are decorative but read as broken text.

### Dashboard
8. **At 1024 the three-column layout is cramped.**
   - "Mục tiêu kỳ này / Xem tất cả" wraps onto four lines.
   - The "Ghi chép mới nhất" tab collides with the slip title.
   - The quote column is ~170 px wide, about four words per line.
9. **Hierarchy is flat.** Hero, quote, slip, goals, month stats, a shelf of only two spines, the ledger and shortcuts all carry similar visual weight. Nothing says "what to do next" besides the CTA.
10. **"Trên kệ đang đọc"** repeats the current book on a mostly empty shelf, which wastes space.

### Explore
11. **14 identical shelf rows** produce one very long page (≈ 8 200 px at 768) with no compositional variety.
12. **Category chips wrap to four lines** at 768. Filters push content down.
13. Rows mixing photographic covers with plain designed covers look uneven side by side.

### Library
14. **Shelf mode is mostly empty space.**
    - Each status gets a half-width shelf containing 3 thin spines and a large blank wall.
    - The same hint sentence repeats under every shelf.
15. **There is no cover grid.** The spec's "Mode B" grid of real covers does not exist; the list mode is the only cover view.

### Reading Room
16. **The start state feels sparse.** A half-empty shelf of spines sits on the left, an index card on the right and the lower half is blank. The index-card ruling does not align with its content baselines.
17. The active / focus state is strong; it needs only token alignment.

### Journal
18. **Notebook ruling does not align with text baselines.** Body lines straddle the ruled lines, so the slips look misprinted.
19. The date column ("02 / THỨ 4") repeats per entry; there are no entry/quote counts and no book cover context.

### Goals
20. **Milestone markers (25 / 50 / 75 %) look like clickable pills.** "Gần đạt nhất" truncates the goal name ("180 phút mỗi t…").
21. The page is a narrow centred column with a large empty right side at 1440.

### Statistics
22. **The 12-month heatmap does not use the available width** at 1440 (it ends around x ≈ 1100). The legend floats far right.
23. **With sparse data the daily bar chart is mostly empty axis** (two bars out of 31). The data is honest; the composition is poor.
24. Highlight cards carry index-card tabs and rotations: a third visual metaphor on the same page.

## 6. Conflicts between the new spec and current decisions (need owner decision)

| # | Topic | Current (approved earlier) | New spec | Recommendation |
|---|---|---|---|---|
| C-1 | 3D books / tactile shelf | "Kệ sách xúc giác": Book3D and spines used on Dashboard, Explore, Detail, Reading, Library (D-4x) | Avoid "artificial 3D book renders everywhere", "arbitrary tilt" | Keep **Book3D only on Book detail hero + Reading Room active**. Use flat `BookCover` with a real shadow everywhere else. Keep the spine shelf only as a Library view option. |
| C-2 | Accent colour | clay `#a85e45` (4.21 : 1, fails AA small text) | terracotta `#A04E37` | **Adopt `#A04E37`.** Measured: 5.04 : 1 on paper, white text on it 5.77 : 1. |
| C-3 | Muted text | `#6b645a` (5.10 : 1) | Ink Muted `#777267` | **Keep `#6b645a`.** `#777267` measures 4.18 : 1 on paper and fails AA. |
| C-4 | Dark ink | `#26231f` | Ink Olive `#292F27` (11.98 : 1) | Adopt for headings / sidebar if owner wants the olive cast; harmless either way. |
| C-5 | Display font | Fraunces Variable | Literata / Source Serif 4 | Both families publish a Vietnamese subset. Switch to **Literata Variable** for display and long-form text after verifying diacritic rendering (ơ, ư, ặ, ễ) in a test page. Keep Be Vietnam Pro for UI. |
| C-6 | Explore layout | Identical shelf rows per category | Varied collection layouts | Mix three layouts: a featured spread, a cover row and a numbered list. Fed by the same `/categories/shelves/`, so **no API change**. |
| C-7 | Library | Shelf / list | Mode A list + Mode B cover grid | Add the cover grid as the default. Keep the shelf as a third, optional view, or drop it. |
| C-8 | Sidebar active state | Filled pill | Accent marker | Adopt: a 2 px terracotta rule, ink text and weight change. |

None of these conflicts touch the backend. The decision log (`docs/15`) will record whichever options the owner picks as D-53+.

## 7. Risks

- **E2E selectors:**
  - `e2e/core-loop.spec.ts` depends on headings and labels such as "Sổ hoạt động", "Mở trong thư viện" and `?view=list`.
  - Renaming copy or removing views breaks E2E-01…04.
  - Mitigation: update the specs in the same phase and run them each phase.
- **Font swap:**
  - Literata metrics differ from Fraunces, so line heights and truncation shift everywhere.
  - Do it first (Phase 1), so later phases are tuned against the final font.
  - Bundle size: subset to latin + vietnamese only.
- **View transitions:** `bookCoverTransitionName` links Explore → Detail covers. Changing cover components must preserve the shared name.
- **Library view change:** users with `?view=shelf` bookmarked. Keep the param accepted (fall back to grid).
- **Accessibility regressions:** the new tab/underline controls must remain real radio groups or tabs with keyboard support. Focus rings must stay visible on the new colours.
- **Data honesty:** redesigned empty / sparse states must never pad with sample numbers. Demo content stays labelled "(demo)".
- **Scope creep:** the spec's ideas beyond the seven screens are excluded unless the owner approves them. These are reading streak celebrations, public profiles and AI copy, all of which are out of MVP scope per `docs/02_SCOPE_AND_RELEASES.md`.

## 8. Implementation plan (proposed)

Each phase is a vertical slice ending with `tsc`, `oxlint`, `vitest`, Playwright E2E and screenshots at the five breakpoints compared against the baseline.

| Phase | Work | Files (main) | Exit check |
|---|---|---|---|
| **1. Foundations** | Final tokens (C-2…C-4); named type scale (`display-xl…caption`) and spacing rhythm; font swap (C-5); one "paper" surface recipe + one shadow scale; retire unused tactile classes | `styles/index.css`, `main.tsx`, `package.json` (font pkg) | Contrast table for every text/background pair ≥ 4.5 : 1; no visual breakage |
| **2. Shell & primitives** | Sidebar with accent-marker active state, full-height; unified content grid (one max-width + left edge for all 7 screens); editorial `PageHeader` (eyebrow, title, lead, actions, optional meta line); tab-style SegmentedControl / FilterChips; editorial EmptyState | `layouts/WorkspaceLayout.tsx`, `components/ui/Display.tsx`, `Feedback.tsx`, `Button.tsx` | All 7 screens share header + edge; keyboard nav verified |
| **3a. Dashboard** | One clear "continue reading" lead (flat cover + progress + CTA); secondary column: goals + this month; quote and latest note as editorial pull-quote / margin note; ledger as a dated list; remove duplicate shelf; fix 1024 layout | `DashboardPage.tsx` | 1024/768/390 no wrapping collisions |
| **3b. Explore** | Header + compact filter bar (horizontal-scroll chips); varied collections (C-6); flat covers, Book3D only on detail | `DiscoverPage.tsx`, `BookCard.tsx` | Page length at 768 roughly halved; view transition intact |
| **3c. Library** | Cover grid default + list; optional shelf (C-7); status tabs with counts; single hint | `LibraryPage.tsx`, `LibraryShelves.tsx` | E2E library steps pass |
| **3d. Reading Room** | Start: chosen-book spread (cover + slip) with compact picker list; keep active lamp/focus mode, re-tokened; finished slip aligned | `ReadingRoomPage.tsx` | Session flow E2E passes; refresh keeps session |
| **4a. Journal** | Baseline-aligned ruling (line-height = rule pitch); entry list with book cover thumbnail, counts per month; quotes as typographic pull-quotes | `JournalPage.tsx`, `journal/components.tsx`, editor | Text sits on rules at all breakpoints |
| **4b. Goals** | Two-column at lg (goals list + overview); milestones as tick marks on the bar, not pills; no truncated names | `GoalsPage.tsx`, `GoalProgressItem.tsx` | No truncation at 1024 |
| **4c. Statistics** | Full-width heatmap (cell size from container); sparse-data composition (chart switches to week bins or a sentence when < 3 active days, using the same data); highlights as editorial sentences without tabs; categories + completed shelf | `InsightsPage.tsx`, `ReadingCalendar.tsx`, `ActivityChart.tsx`, `Highlights.tsx` | Chart palette validated (dataviz validator); table view kept |
| **5. Polish** | Motion pass (enter / route / hover limited set), reduced-motion check, empty / error / loading states for all 7 screens, Landing + Book detail aligned to the new tokens, decision log + backlog update | various, `docs/15`, `docs/16` | Full test suite + 35 new screenshots vs baseline |

Estimated order of review checkpoints: after Phase 2 (look and feel locked), after 3a–3d, after 4a–4c.

## 9. Decisions needed before Phase 1

1. Approve C-1 (Book3D restricted to detail + reading room)?
2. Approve the colour set C-2 / C-3 / C-4?
3. Approve the Literata font switch (C-5)?
4. Library: cover grid default, and keep or drop the shelf view (C-7)?
