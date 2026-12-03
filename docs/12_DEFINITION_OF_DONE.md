# 12 — Definition of Done

A feature is done only when all applicable criteria are satisfied.

## Product behavior
- Meets the relevant PRD requirement.
- Has a clear user-facing success path.
- Handles invalid input.
- Handles loading, empty and error states.
- Does not expose controls that do nothing.
- Preserves user data correctly.

## UX and visual quality
- Follows Design System tokens.
- Has responsive desktop/tablet/mobile layouts.
- Has clear hierarchy and readable typography.
- Has hover, focus, active, disabled and loading states where relevant.
- Keyboard accessible.
- Reduced-motion preference respected.
- No broken images or placeholder text in final user-facing UI.

## Frontend engineering
- TypeScript types are accurate.
- No avoidable `any`.
- API state uses TanStack Query.
- Forms validate and display understandable errors.
- No duplicate sources of truth for API data.
- Components have appropriate tests.

## Backend engineering
- Input validation is server-side.
- Ownership and authorization enforced.
- Business logic resides in service/query layer where appropriate.
- Transactions and constraints protect invariants.
- No secrets or private content in logs.
- API schema is updated.
- Migrations are committed.

## Testing
- Relevant tests added/updated.
- Targeted tests pass.
- Lint/type checks pass.
- Critical E2E flows pass when applicable.
- Any unrun checks are explicitly reported.

## Documentation
- Setup/API behavior updated where changed.
- Environment variables documented.
- Known limitations recorded.
- Backlog status updated.

## Release readiness
- Production configuration is secure.
- Database migrations are reproducible.
- Seed data is safe/idempotent.
- Error states are understandable.
- No known critical data-loss or cross-user privacy issue.
