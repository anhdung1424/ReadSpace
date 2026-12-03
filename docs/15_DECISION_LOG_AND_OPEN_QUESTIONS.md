# 15 — Decision Log and Open Questions

## 1. Accepted decisions

| ID | Decision | Rationale |
|---|---|---|
| D-01 | React + TypeScript + Vite frontend | Strong interactive UI, simple SPA deployment |
| D-02 | Django + DRF backend | Clear REST API and relational business logic |
| D-03 | PostgreSQL | Relational data and constraints fit the domain |
| D-04 | Modular monolith | Enough separation without distributed-system overhead |
| D-05 | REST API under `/api/v1/` | Simple, documented integration |
| D-06 | Feature-oriented frontend | Keeps UI/API logic organized by domain |
| D-07 | TanStack Query for server state | Avoid duplicating server data in local stores |
| D-08 | Zustand only for limited client state | Keep global state simple |
| D-09 | Seed catalog plus optional Open Library | Core experience remains resilient |
| D-10 | Private journal and quotes | Personal reading reflection is private by default |
| D-11 | No ebook reader/social/payment/AI in MVP | Protect delivery scope |
| D-12 | Vietnamese-first UI | Fits initial project context; centralize strings for future localization |
| D-13 | Server-authoritative reading timer | Prevent client clock manipulation and refresh loss |

## 2. Decisions to confirm before implementation

These are the only product-level assumptions that may materially change implementation:

1. **Product language:** Vietnamese-first is the default. Confirm if the intended final demo should be English-first or bilingual.
2. **Account email verification:** excluded from MVP. Confirm if course requirements mandate it.
3. **Book catalog scope:** start with 100–150 curated seeded books; external search is optional enrichment.
4. **Book removal:** recommended archive/unlink behavior preserves personal writing and reading history.
5. **Avatar upload:** optional; can use initials/placeholder in MVP if storage adds unnecessary complexity.
6. **Reading goal calendar:** weekly/monthly only in MVP; no custom date range unless required.
7. **Deployment target:** choose after local Docker setup; provider is not an architectural dependency.

These assumptions must be surfaced in the initial report. It may proceed using the defaults only after the owner approves the plan.

## 3. Technical choices that must be verified

- Exact compatible versions of Django, DRF, Python and PostgreSQL.
- Current supported Node.js version and frontend package compatibility.
- Secure cookie behavior for the selected deployment domains.
- Open Library API usage limits and attribution requirements.
- Hosting provider limits and persistent storage needs.

Do not guess compatibility or claim a version is latest without checking official documentation.

## 4. Implementation decisions and deviations (2026-12-02)

Defaults from §2 were adopted: Vietnamese-first UI, no email verification, archive-on-remove, initials avatar (no upload), weekly/monthly goals only, deployment provider deferred.

| ID | Decision | Rationale |
|---|---|---|
| D-14 | Django **5.2 LTS** (not 6.x) | Spec asks for the current LTS; all dependencies list 5.2 support. |
| D-15 | Body font **Be Vietnam Pro** instead of DM Sans; DM Mono dropped | DM Sans/DM Mono ship no Vietnamese subset, so diacritics would fall back to another font. Fraunces (display) supports Vietnamese and is kept. Tabular numerals replace the mono font for numbers. |
| D-16 | `ink-muted` darkened to `#6B645A`; links on paper use `clay-dark`; `gold` decorative/on-ink only | Contrast validation: `#756E64` on paper was 4.40:1 (fails AA); clay text on paper 4.21:1; gold 2.77:1. |
| D-17 | Removal = archive (`UserBook.archived_at`); re-adding restores the record; archive blocked while a session is open | Preserves journal, quotes and history (LIB-05, doc 07 §4). |
| D-18 | "One active session" means one **open** session (ACTIVE or PAUSED) | `/reading-sessions/active/` returns the current active/paused session; allowing a second start while paused would make that ambiguous. |
| D-19 | Starting a session on a WANT_TO_READ/PAUSED book moves it to READING (UI states this before starting); COMPLETED/DROPPED books cannot start | READ-01 allows a clearly communicated move. |
| D-20 | Pages read counts only completed sessions with an ending page; manual progress edits are not counted | Doc 07 §6 default; avoids double counting. Explained in the UI via an info tip. |
| D-21 | Refresh-token rotation with a 30 s grace window for the just-rotated token; logout closes it | Without it, reloading the page while a refresh response is in flight blacklists the only cookie the browser holds and logs the reader out (observed during testing). |
| D-22 | CSRF for cookie endpoints via required `X-Requested-With: ReadSpace` header | Custom header forces a CORS preflight; CORS is an explicit allowlist. |
| D-23 | Accent-insensitive search with PostgreSQL `unaccent` | Vietnamese readers often type without diacritics ("so do" → "Số đỏ"). |
| D-24 | Journal content rendered as plain text (`white-space: pre-wrap`), no Markdown renderer | Spec allows plain text; avoids a dependency and any HTML injection surface. |
| D-25 | Frontend linting with **oxlint** (create-vite default) instead of ESLint | typescript-eslint does not yet support TypeScript 7, which the current Vite template pins. |
| D-26 | Optional Open Library *runtime* search/import **not implemented** | Optional enrichment (doc 13 §3); the 160-book curated seed (built from Open Library data offline) covers the MVP. Candidate for a later release. |
| D-27 | Dev-only `seed_demo` command creates an isolated demo account | Presentations need realistic insights; demo data stays in one clearly named account and the command refuses to run with DEBUG=false. |
| D-28 | Extra endpoint `GET /library/summary/` (counts per status) and `/app/books/:id` route | Status tabs show counts; book detail inside the workspace keeps the sidebar context. |

## 5. Iteration 2 (2026-12-02): Vietnamese editions and tactile UI

| ID | Decision | Rationale |
|---|---|---|
| D-29 | Visual direction **"Kệ sách xúc giác"** (owner's choice): 3D face-out books, spines on shelves, ruled catalogue cards, rubber stamps, index cards, paper grain | Owner found v1 not memorable enough. Kept inside docs/05: warm palette, editorial type, covers as the main imagery, no gradients-as-identity, motion only on interaction, all static under reduced motion. |
| D-30 | `Book.cover_color` precomputed at seed time (Pillow, dev-only) | Drives spines, tinted detail backgrounds and image placeholders without reading cross-origin pixels in the browser. |
| D-31 | Vietnamese editions sourced from **Google Books** with a key (owner's choice), validated by `language=vi` + ISBN prefix 978-604 + title/author match | Open Library has Vietnamese editions for only 33/160 works (14 with covers) and many corrupted titles (measured 2026-12-02). |
| D-32 | `Book.original_title` added for translated editions | Shows "Nguyên tác: …" on the detail page. Values come from the curated list, aligned with the previously seeded Open Library work titles. |
| D-33 | `seed_catalog --prune` deletes only catalog books absent from the seed **and** in nobody's library | Switching catalogs must never break readers' libraries (UserBook.book is PROTECT). |
| D-34 | New public endpoint `GET /categories/shelves/?per=N` | Renders the whole Discover bookcase in one request instead of one per category. |
| D-35 | Library defaults to the shelf view; list view stays available (`?view=list`) | Shelf view is the signature interaction; the list keeps fast status/progress edits. |
| D-36 | Cover morphs from card to detail page via the View Transitions API (`<Link viewTransition>`), naming only the clicked cover | Supported in Chromium/Edge/Safari; other browsers simply navigate. |

| D-37 | Catalog = original works **plus verified Vietnamese editions** (owner's choice "giữ bìa gốc + thêm ấn bản VN"), built by `scripts/enrich_vi_editions.py`; sources in priority order NXB Kim Đồng → NXB Trẻ → Google Books | Google Books alone: ~100 verified VN editions but only 12 covers, empty publishers, reversed author names, broken diacritics. Publisher data is authoritative and has covers. |
| D-38 | Publisher crawling etiquette: identified UA, robots.txt respected (Kim Đồng `/search` disallowed → sitemap + product JSON only; NXB Trẻ postback search not automated → author pages only), ≤1 req/s/site, metadata only, on-disk cache | Polite, reproducible, no load on publishers beyond a few dozen page views. |
| D-39 | Data cleanup rules: combining-mark reordering (Vietnamese diacritics), curated spelling when the folded title matches, author-order restoration, rejection of adaptations ("bằng tranh", "rút gọn", "song ngữ"…), combined volumes ("A & B"), titles equal to an author name, and square/padded product shots (aspect < 1.25) | Each rule fixes a defect observed in the source data (see tests in `test_seed_tools.py`). |
| D-40 | When a Vietnamese edition has no usable cover, the original edition's cover is shown with `cover_from_original=true`, labelled on the detail page | Avoids presenting an English cover as the Vietnamese edition. |

**Result (2026-12-02):** 196 books; 99 verified Vietnamese editions (Kim Đồng 6, NXB Trẻ 8, Google Books 85); 20 Vietnamese covers, 47 labelled original-edition covers, 37 designed typographic covers. The Google daily quota ran out during the final rebuild; the two cover rules added last were applied to the built seed directly. A clean rebuild (`uv run python scripts/enrich_vi_editions.py`) reproduces the same result once the quota resets, using the on-disk cache.

## 6. Iteration 3 (2026-12-02): publisher covers and UI/UX Pro Max audit

| ID | Decision | Rationale |
|---|---|---|
| D-41 | Added **Nhã Nam** and **Alpha Books** (both Sapo stores: sitemap + product JSON, `/search` never used) after Kim Đồng and NXB Trẻ; `enrich_vi_editions.py --covers-only` upgrades existing Vietnamese editions without Google | Owner request. These stores expose only a company EAN, not an ISBN, so a record is accepted on the publisher's own store when the title matches exactly after removing reprint/price suffixes **and** the author matches — or, if the listing names no author at all, the title has 3+ words. When a publisher cover is adopted, its edition data is adopted with it and any ISBN from another edition is cleared. |
| D-42 | Installed the MIT-licensed **ui-ux-pro-max** skill (nextlevelbuilder/ui-ux-pro-max-skill, pinned commit, kept locally outside the repo) as dev tooling; scripts audited (stdlib only, no network/exec) | Owner request. Used as a checklist/reference; its generic recommendations do not override docs/05 (e.g. its "Hero + Testimonials" pattern was rejected: no fake social proof; its font pairing was rejected: Vietnamese coverage and docs/05 fonts). |
| D-43 | Fixes adopted from that audit: pointer cursor on interactive elements (Tailwind v4 dropped it), `scroll-padding-top` and a non-sticky Discover filter panel (WCAG 2.4.11 focus not obscured), previous/next buttons on shelf rows, minimum 24px spines (WCAG 2.5.8 target size) | Each maps to a concrete guideline the skill surfaced. |

**Result:** Vietnamese covers 51/99 (Nhã Nam 22, Kim Đồng 14, NXB Trẻ 8, Google Books 6, Alpha Books 1 — counts by final cover source), 30 labelled original-edition covers, 23 designed covers.


## 7. Iteration 4 (2026-12-02): Dashboard and Reading Room

| ID | Decision | Rationale |
|---|---|---|
| D-44 | Dashboard and Reading Room moved to the tactile direction: current book on a display ledge with a progress bookmark; open session as a "lamp room" (dark reading-focus surface, docs/05 §2) whose lamp dims while paused; currently-reading spines on a fitted shelf; goals on an index card; recent activity as a ruled ledger; streak as a stamp; Reading Room book choice by pulling a spine from the shelf; finished session as a stamped reading slip | Owner request. Timing logic, labels and test contracts unchanged (E2E 4/4). The floating session pill is hidden on the Dashboard because its lamp hero already shows the session. |
| D-45 | Publisher covers are chosen by `pick_cover()`: an image whose file name carries the book title wins over the store's featured image; `--recheck-covers` re-verifies existing publisher covers; all 51 Vietnamese covers were then checked visually. Provider Markdown is stripped from descriptions and split-volume subtitles are normalised ("Tập 1A: …") via `--tidy-text` | Nhã Nam's "Anh chàng Hobbit" listing uses another book's cover (*Án mạng mười một chữ*) as its featured image (reported by the owner). 11 descriptions showed raw `**`/`*` markup. |

## 8. Iteration 5 (2026-12-02): owner-shared UI review (ChatGPT "Nhận xét cải tiến UI")

Adopted where it fits the spec and uses real data; rejected "Popular This Week"/"Curated for You" (no real popularity or recommendation data; spec forbids fake data, AI recommendations are out of MVP) and the font switch to DM Sans/Manrope (no Vietnamese subset in DM Sans; D-15).

| ID | Decision | Rationale |
|---|---|---|
| D-46 | Reading Room: fullscreen **focus mode** (Fullscreen API on the lamp room, Esc exits, exits automatically when the panel unmounts), signature transition between states (shelf blurs/fades out, lamp room rises in), page-edge meter of where the session starts | "Immersive Focus Mode" and "interaction signature" suggestions; timing remains server-side. |
| D-47 | Discover: editorial **featured collection** (Vietnamese literature shelf, copy built from real titles), larger shelf cells, hidden scrollbars (arrows remain), hover/focus **quick add** ("+ Muốn đọc"; always visible on touch screens; button kept outside the card link) | Review items for Explore. |
| D-48 | Library: clicking a spine opens a right-side **sheet** with status/progress/rating (modified clicks keep normal link behaviour); a shelf label under each shelf shows the hovered/focused book (tooltips would be clipped by the scrolling shelf). Collection-grid mode not added: the list view already provides quick actions | Review items for Library. |
| D-49 | Dashboard shows the reader's latest quote and latest journal entry (`dashboard/summary` gains `latest_quote`, `latest_entry`, owner-scoped) | "Thiếu cảm xúc — bổ sung trích dẫn hoặc ghi chú". |
| D-50 | Insights: 12-month **reading calendar** (`GET /insights/calendar/`, sequential single-hue scale, text summary) and **highlights** (`GET /insights/highlights/`): time of day (≥3 sessions), 7-day vs previous 7-day minutes (needs both windows), top category by minutes (≥2 sessions). Category chart stays a bar list (bars read more accurately than a donut) | "Reading Insights… phải tính từ dữ liệu thực tế". Thresholds documented in `metrics.py` and tested. |
| D-51 | Goals: period overview (active, achieved, nearest goal, soonest end) and 25/50/75% milestones on each goal — no streak pressure or badges | Review item, within docs/00 "calm motivation". |
| D-52 | Journal: timeline with date stamps; entries as ruled paper slips; ruled notebook page in the editor (32px rhythm); oversized quotation marks on quotes | "Cuốn sổ ghi chép cá nhân". |

## 9. Iteration 6 (2026-12-02): "Literary Editorial" redesign (docs/UI_REDESIGN_AUDIT.md)

Owner-pasted Master Art Direction spec. Phase 0 audit written first; the owner then delegated the open choices ("bạn tùy chọn"), so the audit's recommendations were adopted. Backend, API contracts and schema unchanged.

| ID | Decision | Rationale |
|---|---|---|
| D-53 | Palette: terracotta `#A04E37` (accent, 5.04:1 on paper; white on it 5.77:1), clay-dark `#7F3C29` for links, ink olive `#292F27`, olive `#5F6349`; **kept** ink-muted `#6B645A` | Old clay `#A85E45` failed AA for small text (4.21:1). The spec's ink-muted `#777267` measures 4.18:1 on paper, so it was rejected. Supersedes the colour part of D-15. |
| D-54 | Display font **Literata Variable** (opsz + italic, Vietnamese subset, OFL) replaces Fraunces; Be Vietnam Pro stays for UI. Named type scale (`text-display/title/section/item/lead/body/small/caption`), one shadow scale (`shadow-paper/lift/cover`), one `.paper` surface | Spec typography; Vietnamese diacritics verified visually. |
| D-55 | 3D book renders restricted to Book detail hero and the active Reading Room session. Everywhere else books are flat printed covers with a cover shadow (`Cover`, `BookCard`). Supersedes the "3D everywhere" part of D-29/D-44/D-47 | Spec: avoid "artificial 3D book renders everywhere". |
| D-56 | Shell: grouped sidebar (Đọc / Ghi lại) with a 3px terracotta accent marker instead of a filled pill; one `workspace-page` column (same left edge and max width on all workspace screens); editorial `PageHeader` (eyebrow, title, lead, actions, meta, hairline rule) and `SectionHeading`; filters as underline index tabs (`FilterChips`) | Audit findings 1, 3, 4. |
| D-57 | Dashboard: one lead "continue reading" panel (cover on a tint of its own colour, progress, CTA + "Viết ghi chép", other current books below); "Từ sổ tay của bạn" (italic pull quote + latest note); dated activity log; goals / this month / shortcuts column. Header meta line uses real counts only | Audit findings 8–10. |
| D-58 | Explore: featured collection plus collections rotating through three layouts — cover row, numbered list, spotlight (one lead book + four) — fed by the same `/categories/shelves/` response | Spec C-6; page shorter and less repetitive. |
| D-59 | Library: **cover grid** is the default view (grouped by status when unfiltered); list and shelf remain as views (`?view=list`, `?view=shelf`). Grid covers carry the same accessible name as spines and open the quick sheet | Spec "Mode B"; resolves D-48's deferred grid. |
| D-60 | Reading Room start: selected book panel (cover on tint, progress, starting page, start) + picker list with progress; finished session as a paper slip without the rubber stamp. Journal: editorial index (date column, title, excerpt, book cover) replacing ruled slips whose lines did not align with text; plain paper editor; serif reading view. Goals: overview card in a side column, milestones as tick marks on the bar. Insights: highlights as numbered editorial observations, heatmap cells stretch to the column width | Audit findings 16–24. Supersedes the visual parts of D-44, D-51, D-52. |
| D-61 | **Section chapters**: each workspace tab has its own tint, accent, masthead pattern and italic chapter numeral (01 Tổng quan · 02 Khám phá (dot grid, sage) · 03 Thư viện (spine stripes, slate) · 04 Phòng đọc (lamp glow, amber) · 05 Nhật ký (ruled lines, parchment) · 06 Mục tiêu (rings, plum) · 07 Thống kê (graph paper, blue)). The wash fades into paper; sidebar/mobile bar, active nav marker, eyebrows and tab underlines follow the chapter accent; content fades in on section change. ink-muted darkened to #5F5950 so it stays >= 4.9:1 on every tint (accents >= 5:1, ink >= 9.7:1) | Owner feedback: background too monotonous and no visible difference between tabs. Primary buttons stay terracotta for brand consistency. |
| D-62 | Landing recomposed in the editorial style: hero as a magazine cover (headline + a "front table" of six real covers on the Tổng quan wash, caption from real titles); a **Mục lục** listing the seven chapters with their in-app accent, tint and pattern; Reading Room preview as the lamp-room screen (labelled illustration) on the Phòng đọc wash; a collection row; three product principles (privacy, no illustrative numbers, no streak pressure — all from docs/00 and docs/09); dark closing band. Public /discover now sits in the centred public column with the Khám phá chapter wash | Owner request; removes the remaining tactile objects (index cards, open book, borrowing slip, stamp) from the public site. |
| D-63 | Book detail as an editorial spread: breadcrumb (Khám phá › category › title); paper panel with the 3D book on a tint of its cover beside the title page (category links, title, author, original title, quick facts strip, library action). When the book is already in the library the action shows a status badge plus "Tiếp tục đọc"/"Bắt đầu đọc" and "Mở trong thư viện" (rubber stamp removed). Serif description with drop cap; "Thông tin xuất bản" table replaces the ruled catalogue card; related books under a section rule linking to the category. Unused tactile code removed (StatusStamp, NumberStamp, .stamp, .index-card, .library-card, .open-book) | Owner request; completes D-55 (3D only on book detail and active reading). |
| D-64 | Owner asked for more "wow": **3D bookcase** (`Bookcase3D`: walnut cabinet, lit bays, standing spines + face-out covers; the hovered/focused book pulls out in 3D) on the Discover showcase and the landing; **cover backdrop** (`CoverBackdrop`, layout-level via `useCoverBackdrop`): the current book's cover enlarged, blurred and lightened by a paper scrim behind the top of Book detail, Dashboard and Discover (changes with the pointed book). Supersedes the "3D only on detail/reading" part of D-55. Spines no longer print the cryptic 3-letter author code (gold ornament instead) | Owner feedback: still not "wow"; wants 3D shelves and a background that follows the cover. Text contrast kept by the scrim and glass panels. |
| D-65 | Landing rebuilt as a **guided library tour** in six stops with a fixed route rail: 1 doors (sticky scroll scene; arched doors swing open onto a bookcase), 2 aisle (large bookcase; the room takes the pointed book's blurred cover), 3 the chosen book turning with scroll, 4 reading room (room goes dark; illustrative clock, labelled), 5 notebook spread (illustrative note and calendar, labelled), 6 flip-able library card with the sign-up CTA. Respects reduced motion (doors open, no scroll transforms). Replaces D-62's static sections | Owner: "dẫn dắt tuần tự như một cuộc phiêu lưu khám phá một thư viện". All books shown are real catalogue records; illustrations are labelled. |
| D-66 | Backgrounds follow the scroll: the chapter tint and the blurred-cover backdrop are fixed layers behind the content (masthead pattern/numeral stay at the top). Desktop sidebar is a 72px icon rail that expands on hover/focus and pushes the page (spacer grows with it) instead of covering it. Hover "float": panels, cards, buttons and list rows lift with a deeper shadow (off under reduced motion) | Owner feedback: colour should persist when scrolling; sidebar should hide when not pointed at but not cover content; wants a float effect on hover. |
| D-67 | Book detail 3D book follows the pointer (tilt towards it, lift, moving glare, shifting shadow); every sub-page has a history-aware "Quay lại" button (`BackButton`: previous page, else the parent: book detail, library record, journal entry/editor, settings, login/register); category tabs are a one-line "priority+" bar: the tabs that fit are shown, the rest live in a "Thêm" menu; an active hidden category renames that button (owner preferred this over wrapping) | Owner requests. |
| D-68 | **Light novels**: new "Light novel" category with 16 series, volume 1 (or the earliest volume the official store still lists, labelled with its real volume number: SAO 2, Re:Zero 5, Grimgar 7, Hội chứng tuổi thanh xuân 2) from the publishers' own stores — IPM, Thái Hà Books, NXB Kim Đồng (`scripts/import_light_novels.py`, sitemap + product JSON, robots-respected, ≤1 req/s, cached). New sources IPM and THAI_HA (migration 0006). Kurano was used only as a human reference: its data sits behind an undocumented internal API with no reuse terms, which we do not call. Not found on official stores and therefore not added: Kino du ký, No Game No Life, KonoSuba, Tôi là nhện đấy, Toradora!, Tháng tư là lời nói dối của em, Violet Evergarden; Tớ muốn ăn tụy của cậu only as a boxset | Owner request ("bổ sung một số đầu sách light novel"); D-37 data-honesty rules. |
| D-69 | Demo content: `seed_demo` now builds a curated, clearly-labelled demo library (fixed titles incl. a light novel, ~4 months of sessions with rest days and a live streak, 3 goals, 4 demo notes, 2 placeholder quotes; never invented lines attributed to real authors). Demo video in `demo-video/` (Remotion, separate from the app): VieNeu-TTS voice "Hải Đăng" ×0.9 run locally, Playwright scene recordings with a drawn cursor, chapter tags in each tab's accent, sentence captions, push-ins, cross-fades, title and closing cards. Generated media is git-ignored and reproducible (see `demo-video/README.md`) | Owner request: seed + demo video with the "Hải Đăng" voice from the owner's other project, edited to be engaging and easy to follow. |
| D-70 | Demo video revision: narration rewritten as a course-project presentation (greeting, core loop, one feature per chapter, tech stack, thanks); English names written in English, not Vietnamese respellings ("Rít-xpết" was read as "rít" + letter "x" + "pết"); each sentence verified by a local Whisper model with best-of-N takes and a phoneme override for "light novel"; slower pacing (voice ×0.88, 0.75 s between sentences, 1 s lead / 1.8 s tail per scene, 0.8 s cross-fades, clips no longer sped up); screen actions cued to their sentences | Owner feedback: mispronounced "ReadSpace" / "light novel", pace too fast, script needed more care for a project demo. |
| D-71 | Visual pass on Goals, Journal and Statistics (owner request; frontend only plus two additive API fields). **Goals**: concentric progress rings (one per active goal, the chapter's ring motif) with a legend; each goal shows its figure large, a bar in its ring colour, an even-pace tick (window days elapsed before today ÷ window days, from the server's `days_remaining`) and one non-judgemental sentence ("Còn 524 trang trong 29 ngày, khoảng 19 trang mỗi ngày"; books are not split per day); row actions moved into an accessible "…" menu (`components/ui/Menu.tsx`); the 25/50/75 % milestone pills are gone. **Journal**: latest quote as a pull-quote on a blurred wash of its own cover; two columns (entries with larger covers · side rail with other quotes and the books written about, each filtering the list). **Statistics**: reading time as the headline figure with pages / completed / streak / average-per-active-day beside it; highlights without index-card tabs; when a daily range has < 5 reading days the bar chart is replaced by a day-by-day list on a common scale (same data); finished books stand as spines on a shelf with the category bars beside them, and an empty period gets one sentence + "Xem mọi thời điểm" instead of two identical empty states. `insights` book payloads now include `cover_color` and `page_count` (spine colour/width). Page scrollbar hidden app-wide (scrolling unchanged). | Owner feedback: the three screens were not visually impressive; owner asked to hide the right-hand scrollbar |
