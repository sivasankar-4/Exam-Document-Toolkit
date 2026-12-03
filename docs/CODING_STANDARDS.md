# Coding Standards

## General

- English only in code, comments, UI copy and documentation.
- Meaningful names; small, single-purpose modules; no duplicate
  implementations of the same rule.
- Never expose secrets in source code. All credentials come from environment
  variables.
- Record technical trade-offs in `docs/TRADEOFFS.md` — never silently replace
  a requirement with an inferior implementation.
- Never claim a test passed without running it; never mark a phase complete
  while its acceptance criteria are unmet.

## Backend (Java 21 / Spring Boot 3)

- One package per domain module (see `docs/ARCHITECTURE.md`).
- Controllers are thin: validate input (`jakarta.validation`), delegate to a
  service, return DTOs — never JPA entities.
- Services own transactions (`@Transactional`) and business rules, including
  the notification lifecycle transitions.
- Repositories are Spring Data JPA interfaces; no hand-written SQL except in
  Flyway migrations.
- Schema changes only through Flyway migrations (`V<n>__*.sql`). Never edit a
  migration that has been applied anywhere; add a new one.
- Errors: throw `ApiException` with an HTTP status; `GlobalExceptionHandler`
  renders a consistent JSON body `{ timestamp, status, error, message, path }`.
  Never leak stack traces or document contents in errors or logs.
- Security: method-level RBAC with `@PreAuthorize`; passwords hashed with
  BCrypt; every admin mutation writes an `audit_log` row.
- Formatting: 4-space indent, 120-column soft limit. Run
  `mvn -q verify` before committing.

## Frontend (React + TypeScript + Vite)

- Strict TypeScript; no `any` without a comment explaining why.
- Components in `src/components`, pages in `src/pages`, API access only
  through `src/api/client.ts`, shared logic in `src/validation` and
  `src/processing`.
- All document processing happens client-side. Files, blobs and object URLs
  must never be sent to the backend or stored in `localStorage`.
- Object URLs are revoked as soon as processing finishes or the component
  unmounts.
- Tailwind utility classes with the design tokens in `tailwind.config.js`
  (deep navy primary, soft-neutral surfaces, restrained radii). No extra
  brand colours without a design decision recorded in `docs/TRADEOFFS.md`.
- Mobile-first: layouts must work at 360px width with no horizontal overflow
  and touch targets ≥ 44px.

## Git workflow

- `main` is always buildable. Work on short-lived branches:
  `feat/<phase>-<slug>`, `fix/<slug>`, `docs/<slug>`.
- Conventional-commit style messages (`feat(backend): …`, `fix(frontend): …`).
- One logical change per commit; migrations and the code that uses them ship
  together.
