# Staging Preparation — Render + Vercel + TiDB (2026-12-11)
## TiDB compatibility: CONDITIONAL, not proven
Migrations V1-V6 use AUTO_INCREMENT, ENGINE=InnoDB, utf8mb4,
JSON columns with JSON_TYPE CHECK constraints, and a GENERATED
ALWAYS column — generally TiDB-supported syntax, but CHECK
enforcement, generated-column indexing, Flyway locking, and
Hibernate MySQLDialect behavior on TiDB are NOT verified.
No triggers/procedures/fulltext/spatial found. JDBC driver
com.mysql.cj is TiDB-compatible in principle; TiDB requires
TLS (sslMode) and port 4000, unlike local defaults.
Blocker before committing to TiDB: run Flyway V1-V6 + backend
against a real TiDB Starter instance and the MySQL test suite
adapted/pointed at it; do not assume equivalence.
## Config prepared (not deployed)
render.yaml (Docker web service, prod profile, health check,
secret env placeholders), frontend/vercel.json (Vite + SPA
rewrite). Frontend VITE_API_BASE_URL must be set in Vercel to
https://<render-service>/api once Render URL exists — not
invented here. CORS_ALLOWED_ORIGINS set to Vercel origin.
Nothing deployed; no credentials committed.

## Env contract
Render: SPRING_PROFILES_ACTIVE=prod; DB_URL=
jdbc:mysql://<tidb-host>:4000/<db>?sslMode=REQUIRED&
serverTimezone=UTC; DB_USERNAME, DB_PASSWORD (secrets);
CORS_ALLOWED_ORIGINS=https://<vercel-domain>; admin bootstrap
vars only if needed. Vercel: VITE_API_BASE_URL=
https://<render-service>.onrender.com/api (build-time).
No DB credentials in frontend vars. Flyway runs on startup
against empty staging DB (V1-V6); verify on TiDB first.
## Manual provisioning (siva)
1. TiDB Cloud Starter cluster (free), create DB + user, note
host/port 4000, download CA if required.
2. Render: New Web Service from repo branch, Docker, set env
above. 3. Vercel: import repo, root=frontend, set
VITE_API_BASE_URL after Render URL known, redeploy.
4. Set CORS_ALLOWED_ORIGINS to Vercel domain, restart backend.
5. Verify /actuator/health, frontend loads, API calls succeed.
## Verification executed
Frontend production build (placeholder HTTPS): exit 0.
Backend tests: not re-run here (83/18 evidence recorded).
Docker build: unavailable. TiDB tests: no instance provisioned.
## Blockers
TiDB compatibility unproven (CHECK/generated/Flyway locking);
accounts/DB not provisioned; real URLs unknown until created.
