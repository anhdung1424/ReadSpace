# 09 — Security and Privacy Requirements

## 1. Authentication

- Use Django's password hashing; never store plaintext passwords.
- Use short-lived access JWTs.
- Store refresh JWT in an HttpOnly, Secure, appropriately SameSite cookie in production.
- Prefer frontend and API on same-site subdomains.
- Do not store refresh tokens in localStorage/sessionStorage.
- Keep access token in memory where practical.
- Implement refresh rotation/revocation if supported by the chosen JWT package.
- Logout clears the cookie and revokes/blacklists the refresh token where supported.

## 2. Authorization and ownership

Private data:
- UserBook
- ReadingSession
- ReadingGoal
- JournalEntry
- Quote
- Profile fields

Rules:
- Derive owner from `request.user`.
- Never accept `user_id` as the authority for a private write.
- Scope querysets to current user.
- For JournalEntry linked to UserBook, verify both belong to the same user.
- For ReadingSession, verify ownership through UserBook.
- Inaccessible private IDs should return a safe 404 response.

## 3. Input validation

- Validate email normalization and uniqueness.
- Validate enum values server-side.
- Validate page numbers and goal targets.
- Limit text field sizes.
- Sanitize Markdown/HTML before rendering.
- Validate image type and size if avatar upload is enabled.
- Reject unexpected fields where appropriate.

## 4. Browser and API protections

- HTTPS in production.
- Explicit CORS allowlist.
- CSRF protection for cookie-authenticated flows where applicable.
- Secure cookie settings.
- Rate-limit login/register and sensitive endpoints where practical.
- Configure allowed hosts.
- Use secure Django settings in production.
- Avoid permissive wildcard CORS with credentials.

## 5. Secrets and configuration

- Keep secrets in environment variables or hosting secret manager.
- `.env` is ignored by Git.
- `.env.example` contains names and safe placeholders only.
- Rotate compromised secrets.
- Never include database passwords or API keys in screenshots, logs or docs.

## 6. Privacy

- Journal entries and quotes are private by default.
- Do not expose private data in public book endpoints.
- Do not log journal/quote body content.
- Do not use personal reading data for external recommendation APIs in MVP.
- Provide clear confirmation before destructive removal.
- Avoid analytics scripts that collect personal reading content.

## 7. Operational safety

- Back up production database.
- Apply migrations deliberately.
- Never run destructive data commands against production without explicit approval.
- Keep development seed data separate from production user data.
- Use least-privilege database credentials.
