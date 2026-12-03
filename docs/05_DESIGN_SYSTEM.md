# 05 — ReadSpace Design System

## 1. Art direction

**Keywords:** editorial, literary, tactile, warm, calm, contemporary, expressive, human.

ReadSpace should feel closer to a thoughtfully art-directed literary magazine than a generic productivity dashboard.

The interface should be visually rich because of typography, composition, book covers, image crops and whitespace—not because every component has a shadow, gradient or border.

## 2. Color tokens

Initial palette; validate contrast before finalizing.

| Token | Hex | Usage |
|---|---|---|
| `paper` | `#F4EFE6` | Main warm background |
| `surface` | `#FFFCF7` | Main cards and elevated surfaces |
| `surface-muted` | `#EAE2D6` | Secondary surface |
| `ink` | `#26231F` | Primary text |
| `ink-muted` | `#756E64` | Secondary text |
| `clay` | `#A85E45` | Primary accent/action |
| `clay-dark` | `#854632` | Hover/pressed accent |
| `olive` | `#70745B` | Secondary accent |
| `gold` | `#B28A4A` | Restrained highlight |
| `line` | `#DED6C9` | Borders/dividers |
| `success` | `#55745A` | Success state |
| `warning` | `#A87536` | Warning state |
| `danger` | `#A44E45` | Destructive/error state |

Rules:
- Do not use all accents in every component.
- Clay is the primary action color; olive is secondary.
- Keep body text contrast accessible.
- Do not communicate state by color alone.
- Dark surfaces may be used selectively for a reading-focus moment, not as a second unrelated theme.

## 3. Typography

Recommended font roles:
- Display/headings: `Fraunces` or `DM Serif Display`.
- Body/UI: `DM Sans`.
- Optional metadata: `DM Mono`.

Use a clear type scale:
- Display: 48–64px desktop, responsive down to 36px.
- H1: 36–44px.
- H2: 28–32px.
- H3: 20–24px.
- Body: 15–17px.
- Small/meta: 12–14px.

Rules:
- Use serif for expressive editorial headings, not every label.
- Body text must remain highly readable.
- Avoid excessive uppercase tracking.
- Use tabular numerals for timers and numeric metrics where possible.
- Provide sensible system fallbacks.

## 4. Layout and spacing

Spacing base: 4px.
Common spacing tokens: 4, 8, 12, 16, 20, 24, 32, 40, 48, 64, 80, 96px.

Suggested layout:
- Desktop workspace sidebar: 232–256px.
- Main content max width: 1200–1320px.
- Page horizontal padding: 24–40px desktop; 16–20px mobile.
- Reading content width: 640–760px.
- Book cover ratio: approximately 2:3; preserve source aspect ratio.

Use whitespace as a design element. Avoid packing all content into small cards.

## 5. Shape, borders and elevation

- Small controls: 8–12px radius.
- Cards: 12–18px radius where appropriate.
- Large feature panels: 20–28px radius or editorial square-corner treatment.
- Borders: thin, warm neutral.
- Shadows: soft and rare; prefer surface contrast and spacing.
- Do not wrap every section in a card.

## 6. Component inventory

Build a small reusable system:
- Button: primary, secondary, tertiary, destructive, icon.
- TextInput, SearchInput, Textarea, Select, Checkbox.
- Dialog/ConfirmDialog.
- Dropdown/Menu.
- Tabs/FilterChips.
- Tooltip.
- Toast/InlineAlert.
- ProgressBar/CircularProgress.
- BookCover/BookCard.
- EmptyState.
- Skeleton.
- PageHeader.
- WorkspaceSidebar.
- MobileNavigation.
- MetricDisplay.
- GoalProgress.
- SessionTimer.
- JournalEntryPreview.

Each component needs:
- Default, hover, focus-visible, active, disabled and loading states where relevant.
- Accessible name/label.
- Consistent spacing and typography.
- Responsive behavior.

## 7. Book imagery

- Book covers are primary visual assets.
- Use valid cover URLs from seeded catalog metadata or provider responses.
- Preserve cover ratio; use `object-fit: cover`.
- Provide a designed local placeholder for missing covers.
- Never show broken-image icons.
- Avoid arbitrary stock photos as substitutes for book covers.
- Do not hotlink random image-search results.

## 8. Motion

Use Motion for meaningful transitions:
- Page/section entrance: subtle opacity and small vertical movement.
- Dialog: restrained scale/fade.
- Book-card hover: slight lift or image treatment.
- Timer state: clear transition between running and paused.
- Progress: animate when a value changes, not continuously.

Guidelines:
- Most transitions: 160–280ms.
- Avoid spring effects on every element.
- Respect `prefers-reduced-motion`.
- Do not delay user actions for decorative animation.

## 9. Responsive behavior

Breakpoints may follow Tailwind defaults unless the implementation requires adjustment.

Mobile:
- Single-column content.
- Bottom navigation.
- Filters move into a drawer/sheet if necessary.
- Book cards adapt without tiny metadata.
- Reading Room prioritizes timer and controls.
- Avoid horizontal overflow.

Tablet:
- Sidebar may collapse.
- Grid uses fewer columns.
- Keep touch targets comfortable.

Desktop:
- Editorial multi-column compositions.
- Persistent sidebar for workspace.
- Use available width intentionally, not edge-to-edge stretching.

## 10. Accessibility

- Target WCAG 2.2 AA where practical.
- Semantic landmarks and heading order.
- Keyboard access for all controls.
- Visible focus ring.
- Form labels and understandable errors.
- Dialog focus management.
- Text alternatives for meaningful images.
- Sufficient contrast.
- Reduced-motion support.
- Charts must have a textual summary or accessible data alternative.

## 11. Anti-patterns

Do not:
- Use generic gradient blobs as the main visual identity.
- Put every item in an identical rounded white card.
- Use random icons or emojis in place of a consistent icon set.
- Use oversized empty hero sections without meaningful content.
- Use fake analytics data.
- Add animation that slows down navigation.
- Use low-contrast beige text on beige backgrounds.
- create a desktop-only layout.
