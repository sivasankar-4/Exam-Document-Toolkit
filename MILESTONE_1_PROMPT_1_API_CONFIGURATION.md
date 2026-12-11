# Milestone 1 Prompt 1 — API Configuration Hardening (2026-12-11)
Base: bfa1237. Patch generated, not applied to repo by Muse.
Root cause: both clients fell back to http://localhost:8080/api.
Design: shared frontend/src/api/config.ts resolveApiBaseUrl();
both clients use API_BASE_URL. Production: explicit HTTPS
VITE_API_BASE_URL required, missing/empty/invalid/HTTP throws.
Development: localhost default retained. Build-time validation in
vite.config.ts (loadEnv) fails production build early.
Tests: config.test.ts 6/6 (valid HTTPS, missing, empty, invalid,
HTTP rejected, dev default).
Build evidence: valid HTTPS exit 0, bundle has api.example.com,
zero localhost:8080 in dist assets; missing exit 1; HTTP exit 1.
Prompt 1A: strict validation (HTTPS, /api pathname, no credentials/query/fragment), 10 config tests.
