# Build Verification Log

## 2026-11-30 — first increment (verified by Muse in the build VM)

### Frontend — VERIFIED
- `cd frontend && npm install` — succeeded.
- `npm run build` (`tsc --noEmit && vite build`) — PASSED, re-run and confirmed 2026-11-30: 254 modules, CSS 18.62 kB, JS 770.23 kB (gzip 282.37 kB), built in ~5 s.
- Known warning: main JS chunk > 500 kB (pdf-lib/jszip not yet code-split). Tracked for Phase 7 performance work.

### Backend — NOT YET COMPILED (environment limitation, not a code finding)
- JDK 21 (Temurin 21.0.13.1) and Maven 3.9.9 were installed in the build VM and run correctly.
- `mvn test` could not resolve the Spring Boot parent POM: this VM's network egress goes through a proxy whose CONNECT tunnelling the JVM's TLS stack rejects ("Unsupported or unrecognized SSL message" from Maven Central, on both the native and wagon transports; a minimal Java HTTPS-through-proxy test fails the same way, while curl through the same proxy succeeds). No Maven Central access from any JVM in this VM, so no dependency resolution, compilation, or JUnit run was possible here.
- The backend code (46 main sources, Flyway V1, 3 test classes) was written against Spring Boot 3.3.5 APIs but must be treated as UNVERIFIED until compiled.
- To verify on any normal machine: `cd backend && mvn test` (needs JDK 21 + Maven 3.9+, MySQL only for the default profile — tests run on H2). Expect possible small fixes on the first compile; log them here when done.

## 2026-11-30 — second increment (admin editors + Phase 7 frontend)

- Admin UI editors added for authorities, examinations, recruitments, document types, document requirements (all DTO fields) and official sources, wired to the secured REST endpoints. Verified at type/build level only — not exercised against a live backend (see backend note above).
- Code-splitting: main JS chunk 770.23 kB → 199.41 kB (gzip 282.37 → 62.92 kB); pdf-lib (438.16 kB) and jszip/Dashboard (103.29 kB) are lazy chunks; Vite chunk-size warning eliminated by splitting, not by raising the limit.
- PWA: manifest + SVG icon + service worker that caches only the static app shell and never intercepts /api/ or cross-origin requests.
- Frontend tests: Vitest, 40 tests in 2 files (validation engine 35, image helpers 5) — all passing, re-verified by a direct `npm run build && npm test` run: build OK in ~4.3 s, tests 40/40 in 1.5 s. Canvas-dependent image encoding is explicitly untested (no fake coverage).

## 2026-11-30 — third increment (Web Worker image processing)

- Image rendering/encoding for the Prepare pipeline now runs in a Web Worker (OffscreenCanvas, shared cropMath/renderCore/encodeRange modules so worker and main-thread outputs are identical), with automatic main-thread fallback when Worker/OffscreenCanvas/convertToBlob/createImageBitmap are unavailable or the worker fails. Trade-off T6 updated in docs/TRADEOFFS.md.
- Verified by direct run: `npm run build` OK (worker chunk imageWorker 2.58 kB emitted; main chunk unchanged at 199.41 kB), `npm test` 65/65 passing across 5 files (+25 new pure-logic tests: crop geometry, byte-range search via stub encoder, worker protocol/fallback selection). Canvas encoding itself remains untestable in Node and is not faked.
- Safari worker path is unverified on a real iOS device; the fallback there is the original main-thread code.

## 2026-11-30 — fourth increment (UI/UX specification implementation)

- Implemented the approved UI/UX specification (design tokens per §2.2,
  Inter typography, spec header/footer, Screens 01–18 structure, admin
  sidebar app, validation guidance fields). See PROJECT_STATUS.md for
  the per-phase (UI-0 → UI-6) evidence.
- Verified by direct run: `npm install` OK (added
  `@fontsource-variable/inter`), `npm run build` OK (262 modules, main
  chunk 209.93 kB / gzip 65.34 kB, no warnings), `npm test` **72/72
  passing in 5 files** (validation file now 42 tests, +7 for the new
  requirement/actual/expected/action guidance fields; all pre-existing
  tests unchanged and passing).
- No screenshots or real-device checks are possible in this VM; the
  responsive/accessibility pass is a class/token/markup audit, recorded
  as such in PROJECT_STATUS.md.

## 2026-12-01 — design review fixes (siva-authorized)

- Five design-review items checked against the code; three fixed
  (muted-text contrast in the footer, new `--color-warning-text`
  #8a5a12 token applied to all warning text, mobile sticky action bar
  in the image editor), one partially fixed (generic homepage
  category shortcuts now open the plain catalogue), one checked and
  already fine (admin sidebar stacking on mobile). Full per-item
  record in PROJECT_STATUS.md, "Design review fixes" section.
- Verified by direct run: `npm run build` OK (built in 5.60 s, main
  chunk 209.98 kB / gzip 65.35 kB, pdf-lib chunk 438.16 kB unchanged),
  `npm test` **72/72 passing in 5 files** — all pre-existing tests
  stay green.
