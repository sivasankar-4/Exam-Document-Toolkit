# Milestone 2 Prompt 2 — Docker Hardening (2026-12-11)
Changed: frontend/Dockerfile (no localhost default; explicit
VITE_API_BASE_URL required, build fails clearly if missing;
Milestone 1 HTTPS//api validation preserved), docker-compose.yml
(header: LOCAL DEVELOPMENT ONLY, dev credentials/origins must
never ship; production requires explicit env + HTTPS build arg).
Verification: frontend suite 441/441 (39 files); production
build valid HTTPS exit 0, missing exit 1, HTTP exit 1.
Docker unavailable in this environment — Docker image build and
compose validation NOT verified. Backend unchanged, not retested.
Limitations: hosting/TLS/domains undecided; compose local flow
still bakes localhost API URL for local dev only.
