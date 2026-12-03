# 14 — Local Development and Deployment Runbook

## 1. Local development goals

A developer should be able to clone the repository, configure environment variables, start PostgreSQL, migrate, seed catalog data and run both applications.

## 2. Suggested repository structure

```text
readspace/
  README.md
  .gitignore
  .env.example
  docker-compose.yml
  frontend/
    package.json
    src/
  backend/
    manage.py
    config/
    apps/
    requirements/
  docs/
```

Adapt to an existing repository rather than blindly replacing it.

## 3. Environment variables

Create `.env.example` with variable names and safe placeholders. Suggested variables:

```dotenv
# Backend
DJANGO_SECRET_KEY=replace-me
DJANGO_DEBUG=true
DJANGO_ALLOWED_HOSTS=localhost,127.0.0.1
DATABASE_URL=postgres://readspace:readspace@localhost:5432/readspace
CORS_ALLOWED_ORIGINS=http://localhost:5173
ACCESS_TOKEN_MINUTES=10
REFRESH_TOKEN_DAYS=7
COOKIE_SECURE=false
COOKIE_SAMESITE=Lax
OPEN_LIBRARY_USER_AGENT=ReadSpace/0.1 (contact: developer@example.com)

# Frontend
VITE_API_BASE_URL=http://localhost:8000/api/v1
```

Never commit a real `.env`.

## 4. Local startup sequence

1. Install supported Python and Node.js versions.
2. Start PostgreSQL using Docker Compose or a local service.
3. Create backend virtual environment.
4. Install pinned backend dependencies.
5. Copy `.env.example` to `.env` and set local values.
6. Run migrations.
7. Create admin account.
8. Run seed catalog command.
9. Start Django development server.
10. Install frontend dependencies.
11. Start Vite development server.
12. Verify frontend can call API.

Exact commands must come from the actual generated manifests; do not assume commands before inspecting them.

## 5. Production deployment

Suggested topology:
- React static build on Vercel/Netlify or equivalent.
- Django API on Render/Railway/VPS or equivalent.
- Managed PostgreSQL.
- Optional object storage for uploaded avatars.
- HTTPS for all public endpoints.

## 6. Production checklist

- `DEBUG=False`.
- Strong secret key from secret manager.
- Allowed hosts explicit.
- CORS origins explicit.
- Secure cookies enabled.
- Database credentials least-privilege.
- HTTPS enforced.
- Static/media handling configured.
- Migrations applied through controlled release process.
- Database backups enabled.
- Health check available.
- Error logging configured without sensitive payloads.
- Admin protected with strong credentials.
- Seed command not run blindly against production.

## 7. Rollback and recovery

- Back up database before risky migrations.
- Prefer additive migrations.
- Do not delete or rename production columns without a migration plan.
- Document how to roll back application deployment.
- Database rollback may require restore from backup; do not assume reverse migration is always safe.
