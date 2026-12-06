# Launch Runbook — Exam Document Toolkit

Operational steps for the first public deployment (frontend on Vercel,
backend from `backend/Dockerfile`, hosted MySQL). This is a runbook only;
project status lives in `PROJECT_STATUS.md`. Nothing in this document is
authorized until the owner says "deploy".

## Step 1 — Replace the placeholder domain (do this first)

All absolute URLs currently use the placeholder `https://example.com`.
Before any deployment, replace **every** occurrence with the real domain:

```
grep -rn "example.com" frontend/index.html frontend/public/ frontend/vercel.json frontend/src/
```

Occurrences live in `frontend/index.html` (canonical, `og:url`),
`frontend/public/robots.txt` (`Sitemap:` line) and
`frontend/public/sitemap.xml` (every `<loc>`). No other frontend file should
contain it. (This runbook mentions the placeholder in prose; it is not part
of the grep scope above.) Search Console verification and the sitemap submission are meaningless
until this is done.

## Step 2 — Frontend on Vercel

- Create the Vercel project from this repo with **Root Directory = `frontend`**.
  `frontend/vercel.json` then applies: build command `npm run build`, output
  `dist`, SPA fallback to `/index.html` (existing files such as
  `/sitemap.xml`, `/robots.txt`, `/manifest.webmanifest` and `/sw.js` are
  served directly because Vercel checks the filesystem before rewrites),
  immutable caching for hashed `/assets/*`, `no-cache` for `/sw.js`.
- Set one environment variable in the Vercel project:
  - `VITE_API_BASE_URL=https://<backend-host>/api` — Vite bakes this in at
    build time; changing it later requires a redeploy.
- Attach the real domain to the project and confirm HTTPS is active.

## Step 3 — Backend host (Azure for Students or Heroku student credits)

Build and run `backend/Dockerfile` (multi-stage Maven build, JRE 21 runtime,
listens on port 8080). Any host that runs that image works; the two
student-credit options are an Azure container/VM or a Heroku dyno.

Required environment variables (names are exactly what
`backend/src/main/resources/application.yml` reads):

| Variable | Production value |
| --- | --- |
| `DB_URL` | JDBC URL of the hosted MySQL, e.g. `jdbc:mysql://<host>:3306/exam_toolkit?useSSL=true&serverTimezone=UTC` |
| `DB_USERNAME` | Hosted MySQL user (a restricted runtime account, not root) |
| `DB_PASSWORD` | That user's password — set only in the host's secret/config UI, never in git |
| `CORS_ALLOWED_ORIGINS` | The real frontend origin, e.g. `https://<domain>` (no trailing slash) |
| `SERVER_PORT` | Only if the host requires a specific port (default 8080) |
| `SPRING_PROFILES_ACTIVE` | Leave unset for production (the `local` profile is laptop-only) |
| `ADMIN_BOOTSTRAP_ENABLED` | **`false` in production.** Set `true` only for the single first run that creates the first admin (with `ADMIN_BOOTSTRAP_USERNAME` / `ADMIN_BOOTSTRAP_PASSWORD`), then set it back to `false` and restart. |
| `MODEL_B_ADMIN_ENABLED`, `MODEL_B_PUBLIC_ENABLED`, `MODEL_B_PUBLIC_EXAMS`, `MODEL_B_UNSUPPORTED_EXAMS`, `MODEL_B_SCHEMA`, `MODEL_B_RUNTIME_ACCOUNT` | Model B feature gates. Leave unset/`false` unless the owner explicitly approves Model B activation; they are not needed for the legacy launch. |

## Step 4 — Hosted MySQL and migrations

- Provision a hosted MySQL 8 database and a restricted runtime user for the
  backend (the docker-compose MySQL service is for local development only).
- Flyway is **disabled by default** (`spring.flyway.enabled: false` in
  `application.yml`). Applying any migration — including the Model B V6
  schema in `db/modelb/` — to a production database requires the owner's
  explicit approval and the controlled migration process; never enable
  Flyway on the production database as a shortcut.
- Back up the database before any approved migration, and verify the schema
  version afterwards with a read-only check.

## Step 5 — Google Search Console

1. Add the real domain as a Domain property in Google Search Console and
   verify ownership (DNS TXT record at the registrar).
2. Confirm `https://<domain>/robots.txt` and `https://<domain>/sitemap.xml`
   load publicly, then submit the sitemap under Sitemaps.
3. Use URL Inspection on `/` and `/exams` to confirm Google can render them.
4. Re-check Coverage after a few days; the static sitemap gains dynamic
   per-examination pages only once the backend is hosted and the sitemap is
   generated from live data.

## Pre-launch checklist (final gate)

1. Placeholder fully replaced by the real domain (the Step 1 grep over the
   frontend returns nothing).
2. Backend running on its host; `GET https://<backend-host>/actuator/health`
   responds and the frontend loads real data from it.
3. `CORS_ALLOWED_ORIGINS` equals the real frontend origin; no CORS errors in
   the browser console on `/exams`.
4. `ADMIN_BOOTSTRAP_ENABLED=false` confirmed on the backend host after the
   first admin was created.
5. Database backup taken; no migration applied without the owner's approval.
6. `https://<domain>/sitemap.xml` and `/robots.txt` return 200; `/admin`
   is disallowed in robots.txt and requires login.
7. Search Console domain verified and sitemap submitted without errors.
8. Homepage, one tool page and `/exams` checked on a real phone (layout,
   title, download flow).
9. Privacy and Terms pages reachable from the footer on the live domain.
10. Rollback note ready: previous Vercel deployment can be re-promoted from
    the Vercel dashboard if the launch build misbehaves.
