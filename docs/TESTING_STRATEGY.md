# Testing Strategy

## Principles

- Test realistic inputs, not just ideal examples.
- Every important workflow has automated tests plus documented manual
  acceptance tests.
- A feature is not complete until its tests exist and pass — and a test is
  only "passing" if it was actually run.

## Backend

- **Unit / service tests** (JUnit 5 + Mockito where useful): lifecycle
  transitions, verification rules, public-visibility rule (only
  PUBLISHED + VERIFIED notifications are public).
- **Controller slice / integration tests** (`@SpringBootTest` on the H2
  `test` profile): public API shape, admin authentication (401 without
  credentials), RBAC (EDITOR cannot publish, ADMIN can), audit rows written.
- **Migration tests**: the test profile runs the same Flyway migrations
  against H2 in MySQL compatibility mode, so a broken migration fails CI.
- Run: `cd backend && mvn test` (test profile is the default in tests).

## Frontend

- **Unit tests** (Vitest, to be expanded): the validation engine
  (`validate.ts`) — magic-byte detection, size/dimension/aspect checks,
  PASS/REVIEW/FAIL aggregation — and the image byte-range encoder loop.
- **Build gate**: `npm run build` (type-check + Vite build) must pass.
- **Manual device matrix** (blueprint §13): Android Chrome, Android Firefox,
  iOS Safari, desktop Chrome/Firefox/Edge; low-end Android performance check
  with a large photo (≥ 12 MP) and a multi-page scanned PDF.

## Test data policy

- **No fabricated official exam specifications in seed data.** Tests build
  their own authorities/notifications in-code and label them as test
  fixtures; nothing resembling a real exam preset ships in migrations.
- Image fixtures: very small, very large, portrait/landscape, blurry,
  transparent PNG, wrong extension, unsupported format, huge pixel count,
  thin-stroke signatures, varied backgrounds.
- PDF fixtures: scanned, text-based, mixed, multi-page, large, encrypted,
  corrupted, embedded-font PDFs.

## Acceptance (blueprint §17)

The end-to-end journey — search → recruitment → notification → checklist →
photo → crop → resize/compress → validate → signature → PDFs → download all,
with no registration and no document leaving the device — is the release
acceptance test, run manually on a real Android phone before any production
release, alongside the admin journey (create → verify → publish → supersede).
