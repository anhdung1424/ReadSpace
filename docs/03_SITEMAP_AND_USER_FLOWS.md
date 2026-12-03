# 03 — Sitemap and User Flows

## 1. Sitemap

```text
ReadSpace
├── Public
│   ├── Landing (/)
│   ├── Discover (/discover)
│   ├── Book detail (/books/:bookId)
│   ├── Login (/login)
│   └── Register (/register)
│
└── Authenticated workspace
    ├── Dashboard (/app)
    ├── Discover (/app/discover) [same catalog, authenticated actions]
    ├── My Library (/app/library)
    │   └── Book in library (/app/library/:userBookId)
    ├── Reading Room (/app/reading)
    ├── Journal (/app/journal)
    │   ├── Entry detail (/app/journal/:entryId)
    │   └── New/edit entry (/app/journal/new, /app/journal/:entryId/edit)
    ├── Goals (/app/goals)
    ├── Insights (/app/insights)
    └── Profile & Settings (/app/settings)
```

## 2. Navigation model

Desktop:
- Public top navigation for guest pages.
- Authenticated workspace uses a persistent left navigation rail/sidebar.
- Main content has a consistent max-width and responsive grid.
- User profile/actions are accessible from the workspace shell.

Mobile:
- Compact top bar.
- Bottom navigation for the most-used destinations: Home, Discover, Library, Journal, Profile/More.
- Reading Room can be reached from the persistent active-session indicator and Library.
- Avoid forcing desktop sidebar behavior onto mobile.

## 3. Flow A — Discover and add a book

```mermaid
flowchart TD
  A[Open Discover] --> B[Search or browse]
  B --> C[Open Book Detail]
  C --> D{Authenticated?}
  D -->|No| E[Login or Register]
  E --> F[Return to Book Detail]
  D -->|Yes| G[Add to Library]
  F --> G
  G --> H[Choose status]
  H --> I[Book appears in My Library]
```

Acceptance:
- Guest can browse.
- Guest action to save prompts authentication and returns to intended destination.
- Duplicate add is handled gracefully and does not create duplicate records.

## 4. Flow B — Start and finish reading

```mermaid
stateDiagram-v2
  [*] --> NoSession
  NoSession --> Active: Start
  Active --> Paused: Pause
  Paused --> Active: Resume
  Active --> Completed: Finish
  Paused --> Completed: Finish
  Active --> Cancelled: Cancel
  Paused --> Cancelled: Cancel
  Completed --> [*]
  Cancelled --> [*]
```

Acceptance:
- Only one active session per user.
- Session transitions are validated by backend.
- Refresh does not reset the timer.
- Completed/cancelled sessions cannot resume.
- Duration excludes paused intervals.

## 5. Flow C — Write a journal entry

```mermaid
flowchart TD
  A[Open Journal] --> B[New Entry]
  B --> C[Write title and content]
  C --> D{Link to a book?}
  D -->|Yes| E[Choose a book from own library]
  D -->|No| F[Keep entry independent]
  E --> G[Save]
  F --> G
  G --> H[Entry appears in timeline]
```

Acceptance:
- Entry is private.
- Optional book association must belong to the same user.
- Unsaved changes are not silently discarded.

## 6. Flow D — Create and track a goal

1. Open Goals.
2. Choose metric: books, pages or minutes.
3. Choose weekly or monthly period.
4. Enter positive target.
5. Save.
6. Progress is calculated from actual records in the user's timezone.
7. User can edit/archive the goal.

## 7. Flow E — Dashboard to next action

Dashboard should prioritize:
1. Active session or current book.
2. Next best action: continue reading or start reading.
3. Goal progress.
4. Recent activity.
5. A gentle discovery prompt.

Do not let charts dominate the dashboard. The dashboard is an action-oriented home, not a reporting page.
