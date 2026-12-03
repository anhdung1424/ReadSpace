# 00 — Product Overview

## 1. Product identity

**Name:** ReadSpace  
**Tagline:** A little space for every story.  
**Product type:** Personal reading and book-discovery web application.  
**Design direction:** Editorial, warm, calm, expressive and content-led.

ReadSpace gives readers one considered place to discover books, organize a personal library, track reading, set goals and preserve thoughts through a private reading journal.

## 2. Product problem

Readers often spread their reading activity across book-shopping sites, notes apps, spreadsheets and memory. They may save books they intend to read but lose track of them, forget where they stopped, or fail to preserve useful reflections and quotations.

ReadSpace brings these activities into one coherent personal workspace.

## 3. Product promise

ReadSpace should help a reader answer:
- What should I read next?
- What am I reading now?
- Where did I stop?
- What have I finished?
- What did I think or learn from a book?
- Am I making progress toward my reading goals?

## 4. Target users

### Primary persona — The intentional reader
- Reads regularly or wants to build a consistent habit.
- Saves books from multiple sources.
- Wants a visually pleasant library.
- Likes tracking progress without turning reading into a competition.
- Wants private notes and quotations.

### Secondary persona — The returning reader
- Wants to restart a reading habit.
- Needs simple goals and gentle progress feedback.
- Benefits from a clear current-reading state and low-friction journaling.

MVP is designed for individual readers, not publishers, book sellers or social communities.

## 5. Core product loop

1. Discover a book.
2. Open its detail page.
3. Add it to the personal library.
4. Set its status to Want to Read or Reading.
5. Start a reading session.
6. Pause/resume/finish the session.
7. Update page progress.
8. Save a quote or write a journal entry.
9. Review progress in Dashboard and Insights.
10. Return to the next reading session.

## 6. Product principles

1. **Reading first:** tracking supports reading; it must not become more work than reading.
2. **Personal and private:** reading notes and activity are private by default.
3. **Editorial, not generic:** composition, typography, cover art and whitespace create the experience.
4. **Calm motivation:** goals encourage without guilt, streak pressure or manipulative notifications.
5. **Reliable data:** insights must derive from actual user records, never hardcoded demo numbers.
6. **Progressive complexity:** make the common actions obvious; keep advanced controls secondary.
7. **Resilient catalog:** users can use the seeded catalog even when an external provider is unavailable.

## 7. Main navigation

Public:
- Home
- Discover
- Book detail
- Login
- Register

Authenticated workspace:
- Dashboard
- Discover
- My Library
- Reading Room
- Journal
- Goals
- Insights
- Profile / Settings

## 8. Product language

Default product language for the first implementation: Vietnamese UI, with book titles and bibliographic metadata retained in their original language. Keep user-facing strings centralized so English localization can be added later. The brand name and short editorial headings may remain in English where it improves the visual identity.

If the product owner later chooses English-first, change the localization decision centrally rather than hardcoding strings throughout components.

## 9. MVP success criteria

A new user can:
- Register and log in.
- Discover or search books.
- Add a book to their library.
- Change its reading status.
- Start, pause, resume and finish a reading session.
- Preserve progress after a page refresh.
- Create a reading goal.
- Write a private journal entry and save a quote.
- See dashboard and insights that reflect their actual activity.

The product is considered successful when this complete loop works reliably and the interface is visually coherent across desktop and mobile.
