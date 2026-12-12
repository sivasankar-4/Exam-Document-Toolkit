# Project Status — Universal Exam Document Toolkit

Kept synchronised with the master checklist per the UI/UX specification
(§16 rule 15). This file tracks the UI implementation phases (UI-0 → UI-6)
of the approved UI/UX specification (2026-11-30).

## Phase UI-0 — Existing project inspection (done 2026-11-30)

### Existing routes (React Router, `frontend/src/App.tsx`)
Applicant: `/` Home · `/exams` discovery · `/exams/:id/recruitments` ·
`/recruitments/:id/notifications` · `/notifications/:id` checklist dashboard ·
`/tools` independent tools · `/tools/photo|signature|thumb|declaration` ·
`/tools/pdf` · `/tools/custom` · `/privacy` `/terms` `/contact`.
Admin: `/admin/login`, `/admin` (single-page dashboard + editors).
Heavy routes are lazy-loaded (code splitting already in place).

### Existing components and engines (reused, not rewritten)
- `components/ImageTool.tsx` — shared editor for all four image variants,
  backed by `processing/` (crop math, byte-range encoder, Web Worker with
  main-thread fallback) — processing logic is sound and is NOT touched
  except for presentation.
- `components/ValidationResults.tsx`, `validation/validate.ts` — validation
  engine (§3H) with 35 unit tests; output shape extended in UI-4.
- `components/SpecForm.tsx` — user-entered specification form.
- `pages/AdminEditors.tsx` — CRUD editors for authorities, examinations,
  recruitments, document types, requirements + sources, wired to real
  endpoints.
- `api/client.ts` — centralised API client with clearly-badged
  demonstration-data fallback when the backend is unreachable.
- PWA shell (`public/sw.js`, manifest) — static-shell caching only.

### Existing dependencies
react 18, react-router-dom 6, tailwindcss 3 (PostCSS), pdf-lib, jszip,
vitest. No component library; a small local component set lives in
`components/ui.tsx` + `index.css` component classes.

### Recorded deviation (UI spec §10 vs §16 rule 13)
The spec §10 *recommends* shadcn/ui, TanStack Query, React Hook Form, Zod
and Playwright. These are **not** swapped in mid-build: the existing
component system, React Router routing and the existing state approach
(React state + `ToolkitContext`) are kept, per spec rule 13 ("do not add
unnecessary dependencies") and rule 14 (deviations explained before
implementing). The only new dependency is `@fontsource-variable/inter`
for the spec §2.3 Inter typography. Functionality is unchanged; this pass
is design tokens, layout, UX structure and content.

### Backend endpoints available to the admin UI (verified in controllers)
- Notifications: list/create/update, sources, verify, verifications,
  publish, supersede (`/api/admin/notifications…`).
- Authorities, examinations, recruitments, document types, requirements:
  full admin CRUD.
- Audit history: `GET /api/admin/audit-logs` (read-only, ROLE_ADMIN).
- Admin users: `GET/POST /api/admin/users` (ROLE_ADMIN).
- Settings: **no backend endpoint exists** — the admin Settings section
  renders an honest "not yet connected" state.

## Phase tracker

| Phase | Scope | Status |
|---|---|---|
| UI-0 | Inspection (this section) | Done |
| UI-1 | Design foundation: tokens, Inter, type scale, header/footer, base components | Done — see evidence below |
| UI-2 | Applicant discovery: Home, Exams, exam details, notifications, checklist | Done — see evidence below |
| UI-3 | Document workspaces: upload states, editors layout, PDF workspace | Done — see evidence below |
| UI-4 | Validation rows with corrective guidance; download centre | Done — see evidence below |
| UI-5 | Admin sidebar app: overview, editors, verification queue, audit, users, settings | Done — see evidence below |
| UI-6 | Responsive + accessibility pass | Done within VM limits — see evidence below |

Per-phase evidence (screens, components, files, tests, limitations) is
appended below as each phase is verified.

## Known global limitations
- The backend cannot be compiled/run in this VM (see
  docs/BUILD_VERIFICATION.md), so admin screens are verified at
  type/build level against the controller contracts, not against a live API.
- No screenshots can be produced in this VM; visual verification is by
  class/token audit and build output. Real-device checks remain open.

## Phase evidence — UI implementation (2026-11-30)

Verification for the whole pass: `cd frontend && npm install && npm run
build && npm test` — install OK (one new dependency:
`@fontsource-variable/inter`), `tsc --noEmit && vite build` OK (262
modules, built in ~5–6 s, no warnings; main chunk 209.93 kB / gzip
65.34 kB; Inter latin subset 48.26 kB + latin-ext 85.07 kB emitted as
separate font assets), Vitest **72/72 tests passing in 5 files** (was
65/65 before this pass; +7 guidance tests).

### UI-1 — Design foundation
- Implementation: CSS-variable tokens in `src/index.css` exactly per spec
  §2.2; `tailwind.config.js` maps token classes (primary/navy/ink/
  secondary/muted/subtle/surface/line/success/warning/danger/info) and
  keeps `brand`/`slate` as aliases onto the new palette, so every existing
  class resolves to the new tokens. Inter Variable self-hosted via
  `@fontsource-variable/inter`, imported in `main.tsx`. Type utilities
  `.type-display/h1/h2/h3/h4/body-lg/small` per §2.3 (display 40px ≥640px,
  32px on mobile). Radius tokens 6/10/14/18, restrained shadows, 4px
  spacing via Tailwind scale. Header: 64px, logo + Examinations /
  Independent Tools / How It Works / Privacy / Help, "Find My
  Examination" CTA, no applicant login; mobile drawer nav. Footer:
  About / Privacy policy / Terms / Contact-support + disclaimer line.
  Admin routes render without the applicant header/footer.
- Files changed: `tailwind.config.js`, `src/index.css`, `src/main.tsx`,
  `index.html` (theme-color #2457A7), `public/manifest.webmanifest`
  (theme #2457A7, background #F7F8FA), `public/icons/icon.svg`,
  `src/App.tsx`, `src/components/ui.tsx` (token badges with icon+text,
  Spinner, SkeletonRows, EmptyState, Alert), global colour-class
  migration across all pages (emerald→success, amber→warning, red→danger).
- Testing: build + full test suite pass; grep audit — zero hex literals
  remain in components/pages.

### UI-2 — Applicant discovery
- Screens: Home rebuilt per Screen 01 (exact hero headline + spec
  supporting text, Find My Examination / Explore Document Tools CTAs,
  search by name/recruitment/authority/abbreviation, spec category
  shortcut grid, 3-step How It Works with spec wording, Popular
  examinations from the API only — demo fallback badged as demonstration,
  never as popular/verified; independent tools; privacy/trust section
  describing actual behaviour). Discovery (Screen 02): search + category
  chips + authority filter select, skeleton loading, designed empty
  state, result cards with View-details action. Exam details (Screen 03):
  examination header card on the recruitments page (authority, category,
  code, description). Notification selection (Screen 04): version,
  publication/effective/review dates, verification badges incl. a
  "Not verified" badge, and an explicit explanation when exactly one
  verified notification exists. Checklist (Screen 05): header with
  official source link; progress counts computed from actual validation
  states (total / ready-PASS / needs review-or-correction / missing);
  per-document Requirements toggle with full spec summary (sizes shown in
  KB/MB via formatBytes, bytes internally); session-persistence limits
  stated on the page.
- Files changed: `src/pages/Home.tsx`, `Exams.tsx`, `Recruitments.tsx`,
  `Notifications.tsx`, `Dashboard.tsx`, `src/api/client.ts`
  (+`getExamination`), `src/pages/StaticPages.tsx` (+How It Works and
  About pages; privacy page's browser-storage wording corrected to match
  the actual implementation).

### UI-3 — Document workspaces
- ImageTool: drag-and-drop dropzone with states (empty, dragging,
  selected with name/size/dimensions, unsupported, oversized >25 MB,
  corrupt/PDF-instead-of-image) — every failure is a structured
  what/expected/what-to-do message (§9). Editor layout: preview left,
  320px controls column right on desktop (`lg:grid-cols-[1fr_320px]`);
  on mobile the preview comes first and controls sit in a collapsible
  panel below. Reset-edits action added; busy state is an indeterminate
  spinner (no fabricated percentages). Requirement values still come only
  from the selected notification's spec object.
- PDF toolkit: token restyle, tab chips with aria-pressed, indeterminate
  working indicator, role=alert errors; honesty notes unchanged.
- Files changed: `src/components/ImageTool.tsx`, `src/pages/PdfTools.tsx`.

### UI-4 — Validation and download
- Engine: `ValidationCheck` now carries `requirement`, `actual`,
  `expected` and `action` (plain-English corrective guidance) for every
  check, generated centrally in `guidanceFor` in
  `src/validation/validate.ts`. 7 new tests cover the fields, incl.
  oversize/undersize explanations, exact-dimension actual vs expected,
  unrecognised-file guidance, PASS "No action needed.", and the
  background-rule visual-check action. All 35 pre-existing validation
  tests still pass unchanged (42 in the file now).
- UI: `ValidationResults` rows show status as icon + text (never colour
  alone), the overall meaning line, and Requirement / Your file /
  Expected / What-to-do rows.
- Download centre (Screen 14): a dedicated dashboard section listing each
  prepared file — document, final file name, format, size, validation
  summary — with individual downloads and ZIP; the "ZIP download
  started" confirmation appears only after the download is triggered.
- Files changed: `src/validation/validate.ts`,
  `src/validation/validate.test.ts`, `src/components/ValidationResults.tsx`,
  `src/pages/Dashboard.tsx`.

### UI-5 — Admin interface
- Admin is now a sidebar application (navy sidebar, separate from the
  applicant shell): Overview, Examination Authorities, Examinations,
  Recruitments, Notifications, Document Types, Requirements,
  Verification Queue, Audit History, Admin Users, Settings.
- Wired to real endpoints only: Overview counts (authorities,
  examinations, notifications by status); the existing editors, now
  rendered per-section (`AdminEditors` gained a `section` prop);
  Notifications create + lifecycle; Verification Queue = DRAFT/VERIFIED
  notifications with the same verify/publish/supersede actions;
  Audit History = read-only table from `GET /admin/audit-logs` with an
  honest role-refusal state for non-ADMIN accounts; Admin Users = list +
  create from `GET/POST /admin/users` with the same role handling.
  Settings has **no backend endpoint** and renders an explicit "not yet
  connected to the backend" panel — no fake data, no dead controls.
  Login gained a show/hide password toggle (Admin 01).
- Files changed: `src/pages/Admin.tsx` (rewritten as the sidebar app),
  `src/pages/AdminEditors.tsx` (section prop).

### UI-6 — Responsive and accessibility pass
- Performed: token/contrast audit (all text colours are spec tokens on
  white/subtle surfaces); visible `:focus-visible` outline globally;
  `prefers-reduced-motion` disables transitions/animations; minimum
  44px touch targets on buttons/inputs/chips; skip-to-content link;
  aria labels on icon-only/ambiguous controls, slider aria-labels in the
  image editor, aria-pressed on filter chips/tabs, role=status/alert on
  dynamic messages, progressbar semantics on checklist progress, labels
  (htmlFor/id) added across admin forms and filters; layout classes
  audited for the 320/375/768/1024/1440 breakpoints (single-column
  stacking, flex-wrap, overflow-x-auto only around the audit table,
  max content width 1200px, page padding 16/24/32).
- NOT performed (VM limits, stated honestly): no screenshots can be
  produced in this VM, and no real-device or screen-reader testing was
  possible. Breakpoint behaviour is verified by class audit and build,
  not by rendered visual inspection. A rendered pass on a real Android
  phone remains an open QA item (already tracked in the master
  checklist).

## Design review fixes (siva-authorized) — 2026-12-01

Siva reviewed his own UI spec and authorized Muse to change anything
genuinely bad and report it. A design review produced five items; each
premise was verified in the code before any change was made.

1. **Muted text contrast — premise TRUE (one case), fixed.**
   `--color-text-muted` #98A2B3 (~2.9:1) was used for readable text in
   exactly one place: the 12px footer disclaimer in `src/App.tsx`.
   Changed to `text-secondary` (#667085, ~5:1). Everywhere else small
   metadata text already used `text-slate-500`, which maps to the
   secondary token. The muted token itself is unchanged and remains in
   use only for the input placeholder (`placeholder:text-muted` in
   `src/index.css`) — non-text/hint use, intentionally left.
2. **Warning text contrast — premise TRUE, fixed.**
   Added `--color-warning-text: #8a5a12` (passes WCAG AA on white and
   on warning-subtle) in `src/index.css`, mapped as `warning.text` in
   `tailwind.config.js`, and switched all warning TEXT to
   `text-warning-text`: the REVIEW status badge
   (`components/ValidationResults.tsx`), DemoBadge, Alert warning tone
   and the needs-review note (`components/ui.tsx`), the demo/offline
   banners (`Exams.tsx`, `Recruitments.tsx`, `Notifications.tsx`,
   `Dashboard.tsx`, `PdfTools.tsx`), the checklist "Needs review or
   correction" count (`Dashboard.tsx`), and the "Needs review" chip
   (`AdminEditors.tsx`). #B7791F is kept for borders, icons and chip
   accents. Danger/success/info text tokens were re-checked and pass
   AA, so they were not changed.
3. **Homepage category shortcuts — premise PARTIALLY true, fixed.**
   The named shortcuts (SSC, UPSC, Banking, Railways, NEET, JEE,
   State PSC) already navigated to `/exams?q=<term>` and the discovery
   page already reads `q` into its search — checked and fine. The two
   generic shortcuts ("Other Government Exams", "Other Entrance
   Exams") also searched for that phrase, which matches nothing and
   landed users on an empty list; they now link to plain `/exams`
   (`src/pages/Home.tsx`).
4. **Mobile editor primary action — premise TRUE, fixed.**
   In `components/ImageTool.tsx` the Prepare/Download buttons sat
   after the previews and the long control panels. Added a mobile-only
   (`md:hidden`) fixed bottom action bar with Prepare and, once a
   result exists, Download, plus an `h-20 md:hidden` spacer so the bar
   never obscures content. Desktop layout unchanged; the in-flow
   buttons remain for all sizes.
5. **Admin sidebar on mobile — premise FALSE, checked and fine.**
   `src/pages/Admin.tsx` already stacks below the `lg` breakpoint:
   the page is `flex-col lg:flex-row`, the aside is full-width, and
   the nav is a horizontally scrollable row (`overflow-x-auto`)
   above the content, which is `min-w-0 flex-1`. No squeeze and no
   page-level horizontal scroll. No change made.

Verification: `npm run build` OK (main chunk 209.98 kB / gzip
65.35 kB), `npm test` 72/72 passing in 5 files — see
docs/BUILD_VERIFICATION.md.

## Remaining known limitations after this pass
- Admin screens are type/build-verified against the controller
  contracts; they have not been exercised against a live backend (the
  JVM cannot run in this VM — see docs/BUILD_VERIFICATION.md).
- The examinations list on the homepage shows catalogue entries from the
  public API; verification badges are only ever applied to notifications,
  never to examinations.
- Editor undo/redo (spec Screen 07 "where feasible") is not implemented;
  Reset is provided instead.

## Notification Intelligence - Phase 1: Source Settings (2026-12-04)

- Added **Source Settings** to the existing Admin dashboard: list, add, edit, and explicitly enable or disable a source preference. The server restricts all four operations to ADMIN; EDITOR's existing verification access is unchanged.
- `V4__notification_source_settings.sql` adds one empty `notification_source_setting` table. It references `exam_authority` and does not replace `official_source` (a citation on an existing notice). V1-V3 are untouched, with no backfill or live data updates.
- Each new source starts disabled. The default interval is 1440 minutes; the accepted range is 60-10080 minutes. HTML, PDF, RSS, ATOM, and API are configuration labels only. Enable/disable saves a preference; it never runs a check.
- The source URL must be HTTPS on the selected authority's domain or a subdomain, with no credentials, query, fragment, IP literal, local/reserved hostname, or nonstandard port. A normalized URL hash deduplicates settings within an authority. Paths requiring query parameters are deferred. These are offline string checks, not a network safety guarantee.
- Not part of Phase 1: fetching or DNS lookups, scheduling, content detection, extraction, automatic drafts, and publication automation. Before any fetch is enabled, add and test network destination/redirect validation. Re-verification after material edits and keeping internal review notes separate from public citations are follow-up changes, not changes to the existing verification workflow here.
- Verification coverage: admin access and mutations, validation and deduplication, and a populated Flyway V3-to-V4 regression with no changes to existing notification status or source counts. Frontend unit coverage checks the request contract and rendering of settings without outbound links.
Phase 1 verification on Windows: offline Maven suite 34/34 and BUILD SUCCESS (includes four configuration/authorization tests and one populated V3-to-V4 migration test in isolated H2 MySQL mode); Vitest 82/82 across seven files, including seven Source Settings tests; frontend production build passed. The MySQL rehearsal was skipped at the laptop RAM safety check. No migration was applied to the existing MySQL database, and there was no live admin browser smoke test.

## Notification Intelligence - Verification Integrity Hardening (2026-12-04)

- A notice has a content revision separate from its official version string. Material changes to its fields, document requirements (add/edit/delete), or official citations (add/edit) advance that revision, clear the current review date, and return a verified notice to DRAFT. Identical saves do not invalidate review.
- Verify now requires the admin response's `contentRevision`; stale requests return 409 and instruct the reviewer to reload and review the changes. Publish requires the latest outcome to be VERIFIED for the current revision. Edit, verify, publish, and supersede serialize on the notice row. Invalidation is audited alongside the edit, without deleting or rewriting historical reviews. The verification history API exposes the reviewed revision.
- ADMIN and EDITOR can still edit and review. Only ADMIN can publish, supersede, or delete a requirement. Published/superseded notice fields, requirements, and citations cannot be edited. Existing review decisions on published content can still withdraw/reconfirm visibility without editing that content.
- `V5__verification_content_revision.sql` adds two revision columns. Published/superseded notices and old review records keep revision 0; unpublished approvals that cannot be tied to a specific revision require re-verification. Existing V1-V4 files are unchanged. The application does not version shared catalogue metadata such as document-type labels.
- Admin supports editing a citation and verified notice details, warns about re-verification, and refreshes status after requirement/citation edits. No monitoring, outbound requests, fetching, or publication automation was introduced.

Verification on Windows: offline Maven tests 39 passed, 0 failures/errors/skips (including four integrity API tests and one populated V4-to-V5 test). The isolated H2 MySQL-mode upgrade retained both historical reviews, the audit event, all 56 notification/citation rows, and the synthetic published approval. Vitest 82 passed across seven files; the frontend production build passed. V5 was not run on real MySQL, and the updated UI was not manually tested in a browser.

## Current product baseline and roadmap reconciliation (2026-12-04)

**Direction approved; implementation not authorized.** The required applicant journey is **Select exam -> See required documents -> Prepare documents -> Validate -> Download**. Keep all nine launch categories: SSC, UPSC, Banking, Railways, NEET, JEE, State PSC, Other Government Exams, and Other Entrance Exams. Keep Photo Maker, Signature Maker, Thumb Impression Maker, Declaration Maker, PDF Tools, Image Compression, and Custom Specification, including their independent access. Notification discovery, lists/status, announcements, live tracking, automated monitoring, and recruitment browsing as the primary journey are out of scope. Official-source provenance, human verification and accurate requirements are still in scope. Do not delete, disable, or migrate legacy functionality or data in this audit. This supersedes the earlier tools-first recommendation and supersedes dated statements above for current state where they conflict.

The master work plan is the owner's attached **Exam Document Toolkit — Product Architecture & Execution Plan**, Modules 0–9. No standalone master checklist was found in the repository/workspace. This section records current status, not a second checkbox list.

| Module | Current status and evidence |
|---|---|
| 0 Product baseline | **Recorded.** The attached plan supplies the approved launch scope, journey, retention rules and acceptance criteria. Approval to implement has not been given. |
| 1 Existing system audit | **Repository reconciliation complete; live evidence incomplete.** Inspected working tree at e21f4bf, including pending V4/V5 work. The earlier browser audit reached Home, tools, Photo Maker/PDF controls and signed-out admin; it did not complete the file picker/download. Synthetic PDF processing passed. Previous Surefire: 39 backend tests, no failures/errors; the prior frontend run was 82 tests with a successful production build. No new full suites, signed-in browser session, real-device journey, live records or Flyway versions were verified for this reconciliation. |
| 2 Information architecture | **Partial.** Home has nine shortcuts and independent tools; App.tsx, Exams.tsx, Recruitments.tsx and Notifications.tsx currently lead through the legacy catalog. The direct exam-to-requirements flow and approved sitemap are missing. Homepage labels/search shortcuts are not proof of a data-backed exam inventory. |
| 3 Examination requirements | **Partial; prerequisite for screen implementation.** V1 and DocumentRequirement.java bind requirements to notification_id. Public requirement reads are gated by the public-notice predicate (SpecificationService.java, NotificationRepository.java); examination and recruitment queries reuse that predicate. starter-drafts.sql has 56 notification INSERT statements and 56 citations, no document_requirement INSERT statements; neither its rows nor the earlier import prove category-level requirement coverage. Category/exam mapping, exact scope (cycle/version), official evidence, unknown/unavailable handling, and validity/review policy remain open. Compare a preparation-only read path reusing verified internal records against a separate requirement profile before approving a data model. Do not choose a notice silently or invent a rule. |
| 4 Applicant interface | **Partial.** Dashboard.tsx and the tool pages supply checklists, preparation, validation and download UI. The desired journey without applicant-facing notification discovery has not been implemented. Back-navigation preservation, responsive usability and accessibility require real browser/device tests. |
| 5 Tool integration | **Reusable engines; partial integration.** ImageTool, SpecForm, the image worker and PDF tooling already exist. Dashboard passes recorded specs to the shared image editor and provides a local PDF check. Image Compression and Custom Specification share an image pipeline, not two separate engines. Verify document-type mapping, supported formats/ranges and actual file output across categories. Full browser prepare-to-download remains unverified. |
| 6 Validation/privacy/download | **Implemented in part, not release-ready.** Existing PASS/FAIL/REVIEW engine and local blob/ZIP handling are reusable. Dashboard can include FAIL/REVIEW in a ZIP and count an upload as mandatory progress before PASS. Some failed PDF inputs are still registered for download; PDF operations lack explicit size/page limits and re-saving does not guarantee compression. Review spec/byte-unit labels and memory cleanup. Verify no applicant-file network transfer in browser tests, and separate a technical PASS from acceptance by the authority. |
| 7 Admin and evidence | **Partial for the target workflow.** Existing admin manages exams, types, requirements, citations, PDF text evidence, review/publish and audit; V5 binds review to current content, V4 only stores settings and does not fetch. The approved direction calls for a requirement maintenance workflow without notification tracking; approval permissions, outdated/conflicting data and public-versus-private evidence still need definition. Live admin/MySQL behavior was not reverified. |
| 8 Preservation/transition | **Not started.** Preserve existing routes, records, citations, review history, and uncommitted code. Inventory live records/read dependencies, then decide legacy coexistence and recovery. No DB design, deactivation, or migration authorized. V4/V5 prior migration rehearsals were isolated H2 MySQL mode, not MySQL production proof. |
| 9 End-to-end release | **Not verified.** Prior unit/API results and sample PDF processing are not real applicant proof. Release needs each category's traceable requirements, desktop/mobile selection through actual downloads, validation/ZIP handling, back/refresh/cancel, accessibility, and privacy checks. |

**Recommended next approval gate:** accept the reconciliation, then authorize only the Module 2 sitemap/navigation and a read-only Module 3 requirement inventory in parallel. Settle the requirement model and evidence/selection policy before building Module 4 screens; then integrate tools (5), harden validation/privacy/downloads (6), agree admin and preservation/rollback (7–8) before any transition, and run Module 9 release tests. All implementation, migrations, and retiring or hiding existing features are separate approval decisions.

**Historical corrections:** the earlier UI-phase notes about a demo-data fallback and React Router 6 are snapshots, not current truth. The fallback source is absent, the public client does not invent catalog records, and the current package pins React Router 7.18.7. Generic admin Settings and the later ADMIN-only Source Settings are distinct. No automated notification monitoring was found.


**Overall goal audit (2026-12-05): approximately 60% of the applicant workflow capability, not 60% launch-ready.** Score the five equally weighted goals: 1 point for an implemented shared capability validated on an isolated real backend or equivalent file processing, 0.5 for code with applicant-facing content or runtime gaps, 0 for missing. Separate live content coverage: **0/9 categories with a verified public, official, exact-scope journey demonstrated**, not a claim about database row counts. Treat prior dated plans as historical where they disagree with current code below.

| Goal | Credit | Current repository and acceptance evidence |
|---|---:|---|
| Select exam and exact scope | 0.5 / 1 | `App.tsx`, `ExamDirectory.tsx` and `ApplicantJourney.tsx`: nine category entry points, no legacy notification detours; gated Model B exact exam/cycle/session/stage picker, proven with fixtures. Default-off directory is source links/tools, not an active scope catalog. |
| Show verified official rules | 0.5 / 1 | V6 seeds nine category records, not exam profiles. `ProfileAdminController.java`, `ProfileSnapshots.java`, `ProfileWorkflow.java` and `PublicProfiles.java`: data-driven authoring, cited rules, independent approval, ADMIN release, active-only public projection. No Model B authoring/review screens found in the frontend. The JEE JSON in `docs/` is offline and preparation-only; the 56 legacy notification drafts are not Model B profiles. |
| Explain candidate-dependent rules | 0.5 / 1 | Shared conditional rule evaluation handles EQ, required/not applicable/unanswered, disclosures and portal-only rules. Explicit plain-language prompts, a separate Not sure response, and self-reported portal progress are JEE-scope UI refinements only. Other exams need their own reviewed condition wording and rules; app does not determine official eligibility. |
| Prepare and validate | 1 / 1 | Shared browser-local tools, selection of the actual output file, machine-checked vs applicant-confirmed vs unresolved checks, exact numeric parsing for explicitly verified units, plus individual download. Isolated real-backend/browser proof exists, including preparing a PDF. JEE checks format separately; actual official filesize limits and unmeasurable DPI do not pass. This point is for the capability, not blanket validation of exam-specific rules. |
| Generate a ready ZIP | 0.5 / 1 | `modelB/policy.ts`: success and real ZIP bytes proven with synthetic data, fail-closed on unresolved/failed mandatory checks or stale/unavailable status, no portal files, independent copies retained. Generic readiness still blocks required portal-only rows; JEE has an additional exact-scope preparation-only gate while byte rules are unresolved. No official profile has passed a live journey. |

**Audit evidence:** HEAD `e21f4bf`, 27 modified tracked paths, 41 untracked files (including V4–V6 and the JEE draft), empty index. Reviewed current source, the existing Library master checklist v23, dated agent evidence and existing test results. Directly observed 1 JEE + 7 snapshot passing Surefire records, 12 frontend suite-cache entries with no recorded failure and existing build output; the JEE handoff records 117 frontend tests and a passing build. Earlier Slice 2.1 evidence used real disposable MySQL/Spring and synthetic profiles (six HTTP/eight Edge groups, desktop and viewport emulation, not physical device); later Slice 1.2 report records 65 selected backend and 108 frontend passes. Those runs are not fresh release acceptance. No suites rerun. At this audit localhost 5173 and 8080 refused connection and 3306 was not listening; this is not confirmation of a current HTTP 503 or its cause. Runtime feature gates, eligible slugs, active DB contents and published profile coverage could not be independently observed. No production or normal DB queries.

**Single next gate:** restore the normal local backend and diagnose the Model B availability gate read-only. Check app-effective public flag, pooled account/schema, and Flyway/checksum/grant checks without exposing credentials; then prove the real category and exact-scope read-only path. Do not bypass the gate, import a draft, activate a profile, or assume a synthetic passing ZIP closes the official-content gaps. Immutable release candidate, physical-device acceptance, and deployment/ingress controls remain separately open.

### Model B final technical specification (2026-12-04)

**Approved decisions:** Model B architecture, runtime database privilege separation, independent verification (last material editor cannot verify their revision), and ADMIN-only activation/withdrawal. These approvals are not implementation authorization.

**Specification finalized:** [Model B architecture](docs/ARCHITECTURE.md#model-b-versioned-requirement-profiles-final-specification-2026-12-04) records exact privilege boundaries, a controlled Flyway deploy job with Flyway off in the web process, a fail-closed deployment gate, database and service verification checks, race/rollback outcomes, and the categorized acceptance matrix. This supersedes the prior recommendation to choose a requirements model or decide these safeguards.

**Tracking:** Modules 3 and 7 have a finalized specification; no implementation authorized or started in this task. Module 8 has an ordered V4/V5 compatibility and recovery plan, not an executed migration. Preserve all existing V4/V5 work, legacy records, notification APIs and independent tools. Applicant routes and browser release gates (Modules 4–6 and 9) are later work.

**Evidence and next gate:** The working tree was inspected at e21f4bf. No tests were executed; no acceptance items were marked complete. Effective MySQL grants and deployed Flyway history remain unverified. Await explicit authorization for the schema/admin slice; then verify the V5 baseline and rehearse on isolated real MySQL. Pilot scope, content activation and public rollout require separate approval.

### Model B implementation slice 1 (2026-12-04)

The owner authorized backend schema, admin workflow, controlled migration/privileges, and isolated tests. This supersedes the pre-implementation authorization note above for this slice only. No applicant functionality or pilot content is authorized.

- `db/modelb/V6__requirement_profiles.sql` is additive after verified V5 and seeds nine categories only. Drafts, evidence and rules live in immutable revision snapshots. V4/V5 and legacy routes stay unchanged.
- Authenticated Admin API is under `/api/admin/model-b`; no applicant routes or public APIs were added. ADMIN and EDITOR draft/review; the revision author cannot approve it. Only ADMIN can activate, withdraw and confirm/revoke legacy mappings. Release commands are optimistic-token checked and transactionally audited.
- Web startup defaults Flyway off. [Controlled deployment and privilege runbook](docs/SECURITY.md#model-b-slice-1-controlled-database-deployment). Model B remains off by default; effective pooled grants, history and constraint checks must pass on any deployment before opt-in.
- Verification on Windows: `mvn -B -ntp -o -DforkCount=0 test` reported 53 discovered, 0 failures/errors, 1 skip (the snapshot/privilege migration test has a separate opt-in fixture). The 52 executed tests include all five real-MySQL admin workflow cases and the unchanged V4/V5 and public visibility regressions. `ModelBMySqlTest` separately passed on isolated MySQL 8.0.44, including a populated synthetic V5-to-V6 migration, six Flyway checksums, unchanged legacy rows, and database-enforced integrity checks. The isolated V6 job ran successfully under a separate table-scoped migration account; the runtime grant check and disallowed writes were also verified. The legacy starter SQL ran only in the pre-existing rollback-only in-memory H2 regression; it was not imported into a running database.
- No deployment, real database migration, pilot release, public route, or applicant/browser acceptance. No acceptance checklist boxes advanced. Deployment still needs verification of the real V5 history and effective grants, and separate authorization before Model B admin opt-in or any applicant rollout.

### Model B implementation slice 1.1 (2026-12-04)

- A deterministic missing-approval refusal is audit-only: the existing profile lock protects one `ACTIVATION_REFUSED` insert, and the admin endpoint returns 422 only after commit. A technical audit failure is not a business refusal. No active pointer, draft state, version or sequence changes on refusal.
- Activation checks the revision creation and exact revision/reviewer approval event IDs against the latest withdrawal ID. A stale command or stale post-withdrawal history returns 409. Only MySQL's named `uq_rp_scope` violation is translated as the duplicate-scope conflict.
- Activation/version insert → release audit → pointer/counters; withdrawal audit → pointer removal; draft events → working pointer. Activation and withdrawal specify checked-exception rollback. Real MySQL tests verify events are present before pointer writes, then inject a checked failure after the real write and compare state outside the failed transaction.
- No new migration, public API or frontend change. V4/V5 and V6 are unchanged. No normal DB access, deploy, persistent seed import, pilot activation, or Slice 2. Deployment grants/live history, operational alerts, and browser/applicant acceptance remain open; no broad acceptance boxes were advanced.

- Backend from `backend/`, Java 21 and Maven 3.10.2, `MAVEN_OPTS=-Xmx224m -XX:ActiveProcessorCount=2`:
  - `mvn -B -ntp -o -Dtest=ModelBMySqlTest -DforkCount=0 test` with the isolated listener on port 33872 and its handoff enabled: 1 passed, 0 failures/errors/skips; BUILD SUCCESS. Rehearsed populated V5→V6 on real MySQL 8.0.44.
  - `mvn -B -ntp -o -DforkCount=0 test` with the restricted disposable MySQL workflow datasource: final 59 discovered, 58 passed, 0 failures/errors, 1 intentional skip (standalone fixture provisioning already passed above); BUILD SUCCESS. Includes 10 real MySQL `ModelBWorkflowMySqlTest` cases, 9 unit tests (including `ProfileScopeConflictTest`), and 39 H2/legacy cases. Initial full run had one test-only failure: withdrawal writes NULL and the test incorrectly used a non-null numeric assertion. After fixing that assertion and verifying the exact checked exception, the full rerun passed. The legacy starter SQL exercised by the test suite was confined to rollback-only in-memory H2.

### Model B implementation slice 2 (2026-12-04)

- Added public read-only category, eligible-exam, exact-scope checklist and pinned-version status APIs. Applicant responses project only safe metadata, current activated rules and approved public limitations. Visibility is explicitly configured, both allowlists are empty by default, and server and frontend opt-ins default off. See [architecture](docs/ARCHITECTURE.md#applicant-catalogue-and-checklist-api-slice-2) and [security](docs/SECURITY.md#model-b-slice-2-public-opt-in).
- Added direct category → exam → exact cycle/session/stage → prepare → validate → download navigation. Legacy routes and standalone tools remain. Tools run in separate tabs; the user selects the output into the Checklist, where native file checks, explicit applicant confirmation, unresolved requirements and portal-only steps are separate. A pinned session retains local file bytes on replacement or withdrawal, but explicit replacement adoption clears previous validation and confirmations. Ready ZIP requires a new authoritative status check after assembly; ordinary files remain independently downloadable. DPI stays unresolved when it cannot be measured reliably.
- Backend from `backend/`: `mvn -B -ntp -o -DforkCount=0 test` succeeded, 64 discovered (63 passed, 0 failures/errors, 1 intentional skip). The 63 include 5 `ModelBPublicMySqlTest` cases and 10 `ModelBWorkflowMySqlTest` cases on isolated MySQL 8.0.44, 9 units and 39 H2/legacy tests. `mvn -B -ntp -o -Dtest=ModelBMySqlTest -DforkCount=0 test` separately passed 1/1 on the disposable instance (populated V5→V6; loopback 33873). The legacy starter SQL test was confined to rollback-only H2. The MySQL fixture was stopped and removed.
- Frontend from `frontend/`: `npm test -- --maxWorkers=2 --minWorkers=1` passed 100 tests in 10 suites (18 new: API 6, policy 7, applicant navigation/session 5). `npm run build` passed with `VITE_MODEL_B_PUBLIC_ENABLED` unset and with `VITE_MODEL_B_PUBLIC_ENABLED=true`. `node scripts/modelb-browser-smoke.mjs` passed 3 real Edge/localhost synthetic-API scenarios: desktop journey with byte-checked ZIP, replacement/unavailable/withdrawal with preserved ordinary download, and mobile-width download with no authenticated or file-upload requests to the fixture API. An initial browser run timed out on its second archive with a shared filename; its successful rerun separated the archive names.
- Public/API deployment, real hosting grants/history/primary routing, rate limits and edge caching, a browser running against the real server rather than synthetic HTTP, and full acceptance remain open. No migration file, normal DB/grants/credentials, starter import, legacy notification API, exam activation, or deployment was changed.

### Model B Slice 2.1 integration acceptance (2026-12-04)

- Real HTTP acceptance used the packaged Spring application on loopback port 18191 and a disposable, writable MySQL 8.0.44 instance on loopback port 33874. Synthetic profiles exercised public category/explicit eligibility, exact cycle/session/stage and version IDs, applicant-safe projection, hidden/draft/inactive access rejection, fresh no-store status, malformed/unknown/foreign pins, replacement/withdrawal, and legacy public/admin routes.
- Real Edge 158.0.4370.45 on Windows, headless 1366×768 and 390×844: completed the direct journey, generated and downloaded a PDF through the standalone PDF tool, and verified the prepared bytes in the ready ZIP. Back and a dispatched cancel event preserved local files and validation; a refresh cleared tab-memory as documented. Replacement needed explicit adoption and revalidation. Withdrawal and actual database unavailability blocked ready ZIP while preserving ordinary downloads and local bytes. Unanswered conditional, unresolved mandatory and required official-portal-only steps each blocked ZIP. Same pinned version required fresh status after the DB was restored. Tracked browser backend requests were anonymous GETs without file bodies. The mobile pass is viewport emulation, not physical-device acceptance.
- Fixed a verified HTTP contract defect: POST to the read-only category route returned 500 through general MVC advice. Unsupported methods now return 405 with Allow and no-store; supported legacy routes keep their behavior. The real HTTP probe covers the correction.
- With flags unset, the real app started and served general health and the legacy API; Model B requests returned safe 503/no-store. An enabled but deliberately mismatched expected database account likewise failed closed while legacy use stayed available. Successful Model B reads verified the configured restricted identity, grants/history and same fixture datasource. No application rate limiter or deployment ingress configuration was present to validate; real deployment primary routing, proxy/CDN caching/error shape, API limits, and device testing remain rollout gates. No migration files, enabled flags, real grants/credentials, normal data, pilot content, or deployment changed.

- Commands: from backend, `mvn -B -ntp -o -Dtest=ModelBMySqlTest -DforkCount=0 test` passed 1/1; `mvn -B -ntp -o -DforkCount=0 test` ran 64 (63 passed, 0 failures/errors, 1 expected skip of the separately run migration rehearsal); `mvn -B -ntp -o -DskipTests package` built the HTTP fixture; `node scripts/modelb-http-acceptance.mjs` passed six groups. From frontend, `npm test -- --maxWorkers=2 --minWorkers=1` passed 100 in 10 suites, `npm run build` passed default-off (275 modules), and `node scripts/modelb-browser-acceptance.mjs` passed eight groups. The HTTP/browser scripts use the disposable local fixture via `MODEL_B_ACCEPTANCE_AUTH_FILE`; the browser run also used `MODEL_B_ACCEPTANCE_AUTHORITY_ID=2`. The first browser run's ZIP filename-count ambiguity was resolved by asserting browser download IDs/events. The legacy starter SQL test ran only in rollback-only H2.


### Model B Slice 3 deployment readiness (2026-12-04)

**Verdict: BLOCKED for production rollout.** Local gates passed where exercised. No production environment, ingress, database, or deployment controller was supplied or contacted. This assessment does not authorize deployment.

| Item | Status and evidence | Remaining risk / next required action |
|---|---|---|
| Reviewed release artifact and fresh Compose startup | **FAIL in checkout.** Local main and cached origin/main are `e21f4bf`; V1–V3 are tracked and V4–V6 are working-tree additions. The inspected built JAR contains Flyway core/MySQL 12.11.0; it is local evidence, not a release artifact. Developer Compose waits for MySQL health but has no migration job; web Flyway and Hibernate DDL are off. Docker was unavailable, so Compose was not executed. | Review and pin one immutable app/migration artifact and controlled job; install the verified schema before restricted web startup. |
| V5→V6 controlled migration and rollback | **PASS in disposable MySQL 8.0.44.** JVM Flyway validated the populated V5 baseline, applied V6 exactly once with a separate restricted migrator and validated the forward history. With the forward copy preserved, restored a pre-V6 logical backup into a separate schema. Re-dump SHA-256, V1–V5 history, 17 baseline tables and 11 populated legacy row snapshots matched; forward has 25 tables; restore has no V6 objects. | Production history, operator restore access, RPO/RTO, and rollback/cutover coordination are **BLOCKED**. |
| Runtime privilege enforcement | **PASS in disposable MySQL.** Exact restricted runtime accepted; elevated, flag-off, and web-Flyway gates rejected. Scoped writes/locks allowed; history writes and immutable snapshot/review/version/event UPDATE, DELETE and TRUNCATE denied. Restricted migrator denied legacy UPDATE and audit DELETE (1142). | Production grants/identity and exact reviewed migration runner are **BLOCKED** pending authorized evidence from the actual runtime pool, operator, and release system. |
| Effective primary routing | **BLOCKED in production.** Repository uses one `DB_URL` datasource and a fresh READ_COMMITTED status query; neither proves authoritative routing. | Require provider/writer identification matched to the same pooled connection, including post-failover behavior. |
| Rate limiting and intermediary caching | **BLOCKED in production.** No app or developer Compose limiter, ingress config, or effective CDN/cache rules were available. **PASS locally:** carry forward Slice 2.1 fresh no-store/no-304 real HTTP checks; in Slice 3 the checked-in service-worker handler bypassed all 20 same-/cross-origin Model B API/navigation combinations, with one intercepted static control. | Obtain sanitized effective rules; verify route-specific bypass and non-cached 429/error behavior on authorized staging. |
| Default-off and accidental enablement | **PASS configuration/default-off:** admin and public backend flags false, both allowlists empty, frontend needs a literal opt-in. Prior actual loopback checks served legacy and returned safe 503 when disabled or expected principal mismatched. **BLOCKED** on real effective flags/readiness. The frontend flag is not a backend barrier; the repo has no independent approval interlock. | Verify immutable artifact/build flags, runtime allowlists and reviewed deployment-controller approval; do not use generic health as release readiness. |
| Physical device | **NOT VERIFIED.** No physical-device session available; Slice 2.1 viewport emulation only. | Exercise the pinned applicant flow on a real device before release acceptance. |

**Commands and evidence:** `git status --short --branch`, `git for-each-ref --format="%(refname:short) %(objectname:short)" refs/heads refs/remotes`, `git ls-files --cached --others --exclude-standard` (deployment inventory), `git ls-files --stage -- backend/src/main/resources/db/migration backend/src/main/resources/db/modelb` (only V1–V3 tracked), `Get-FileHash -Algorithm SHA256` on the six SQL files, and `jar tf` on the local JAR. A `node --input-type=module` VM probe loaded `frontend/public/sw.js` and passed the cache-bypass assertions above.

- New rehearsal, scratch-only overlay of `ModelBMySqlTest`: `mvn -B -ntp -o -Dtest=ModelBMySqlTest -DforkCount=0 test` reported **1/1 passed, zero failures/errors/skips, BUILD SUCCESS** in isolated MySQL 8.0.44 on loopback 33875. The first scratch compile had a test-helper generic-type mismatch; corrected in scratch before the passing run. No application/test files were changed for this assessment.
- Backup: `mysqldump --no-defaults --protocol=TCP -h 127.0.0.1 -P 33875 -u root --single-transaction --skip-lock-tables --skip-add-locks --skip-comments --skip-dump-date --no-tablespaces --set-gtid-purged=OFF --order-by-primary --skip-extended-insert --result-file=<dump> <forward-schema>`. Restore: `mysql --no-defaults --protocol=TCP -h 127.0.0.1 -P 33875 -u root <separate-restore-schema>` with the dump piped on stdin. The 18,903-byte pre-V6 dump and restored re-dump SHA-256 matched: `9bd8159852082ed24cbf9e849f17139e19261406f143934b987c2087282e70eb`. Backup/restore timings, 545 ms and 1,235 ms, are synthetic measurements, **not** production RPO/RTO.
- Flyway signed checksums (successful rows): V1 `646143356`, V2 `-897824771`, V3 `754578555`, V4 `-192464733`, V5 `791774687`; forward-only V6 `-506719518`. V6 adds tables/keys and nine categories, not legacy rewrites. V2 changes uniqueness; V5 resets certain unpublished reviews. MySQL multi-statement DDL is not an all-or-nothing rollback. Use feature-off and a compatible artifact for first containment; use a reviewed restore/cutover only after reconciling any newer writes.

No deployment/release, normal database modification, production migration, persistent grant/credential change, public rollout, or real pilot import/activation occurred.


### Model B Slice 3.1 release-candidate integrity (2026-12-04)

**Verdict: BLOCKED. No immutable release candidate exists.** Windows `main` HEAD and cached `origin/main` both resolve to `e21f4bfe9b232727ae07ab7655c92a7d1b7b9d0a` (0 ahead/0 behind against the cached ref, no fetch, no HEAD tag). The parent commits are `ffdbabafc23dbe8c80e99114e208b6a15e33d263` and `46336941da3f3bd3a746a2e8cfa2b58848f06d9d`. The index is empty: 25 modified tracked files, 34 untracked files, no staged changes, deletions or renames. HEAD contains V1–V3 only, not V4–V6 or the Model B source/tests. V4 settings and V5 revision/verification changes are reviewed together with their migrations before V6. Current diagnostics verified the working inputs only.

Reconciliation (2026-12-06): the pushed repository HEAD now contains V4–V6 and the Model B sources; the verdict above stands for attested release artifacts and for the normal local database, which remains at V1–V5 with Model B gates off.

Cross-check against the pre-Slice 2.1 file/hash inventory: 52 paths match byte-for-byte and the remaining seven are the known HTTP handler/public test/two acceptance scripts and three continuing documentation files. No unexplained path surfaced in that comparison; this is not approval of the diff or permission to commit. Ignored local properties, existing build outputs and node_modules were not copied. The developer Dockerfiles are not a pinned production release pipeline (floating tags, frontend npm install and COPY . . without a frontend .dockerignore).

**Exact working-tree path inventory at reconciliation** (Git porcelain; ` M` = unstaged tracked edit, `??` = untracked):

```text
 M PROJECT_STATUS.md
 M backend/src/main/java/com/examtoolkit/common/GlobalExceptionHandler.java
 M backend/src/main/java/com/examtoolkit/notification/Notification.java
 M backend/src/main/java/com/examtoolkit/notification/NotificationController.java
 M backend/src/main/java/com/examtoolkit/notification/NotificationRepository.java
 M backend/src/main/java/com/examtoolkit/notification/NotificationService.java
 M backend/src/main/java/com/examtoolkit/notification/OfficialSource.java
 M backend/src/main/java/com/examtoolkit/notification/OfficialSourceRepository.java
 M backend/src/main/java/com/examtoolkit/specification/DocumentRequirementRepository.java
 M backend/src/main/java/com/examtoolkit/specification/SpecificationService.java
 M backend/src/main/java/com/examtoolkit/verification/VerificationRecord.java
 M backend/src/main/java/com/examtoolkit/verification/VerificationService.java
 M backend/src/main/resources/application.yml
 M backend/src/test/java/com/examtoolkit/AdminSecurityTest.java
 M backend/src/test/java/com/examtoolkit/PublicCatalogVisibilityTest.java
 M backend/src/test/java/com/examtoolkit/PublishedRequirementReadTest.java
 M docs/ARCHITECTURE.md
 M docs/SECURITY.md
 M frontend/src/App.tsx
 M frontend/src/api/client.ts
 M frontend/src/pages/Admin.tsx
 M frontend/src/pages/AdminEditors.tsx
 M frontend/src/pages/Home.tsx
 M frontend/src/types.ts
 M frontend/vitest.config.ts
?? backend/scripts/modelb-http-acceptance.mjs
?? backend/src/main/java/com/examtoolkit/monitoring/SourceSettingsController.java
?? backend/src/main/java/com/examtoolkit/monitoring/SourceSettingsService.java
?? backend/src/main/java/com/examtoolkit/requirementprofile/ModelBAccess.java
?? backend/src/main/java/com/examtoolkit/requirementprofile/ProfileAdminController.java
?? backend/src/main/java/com/examtoolkit/requirementprofile/ProfileSnapshots.java
?? backend/src/main/java/com/examtoolkit/requirementprofile/ProfileWorkflow.java
?? backend/src/main/java/com/examtoolkit/requirementprofile/PublicProfileController.java
?? backend/src/main/java/com/examtoolkit/requirementprofile/PublicProfiles.java
?? backend/src/main/resources/db/migration/V4__notification_source_settings.sql
?? backend/src/main/resources/db/migration/V5__verification_content_revision.sql
?? backend/src/main/resources/db/modelb/V6__requirement_profiles.sql
?? backend/src/test/java/com/examtoolkit/ModelBMySqlTest.java
?? backend/src/test/java/com/examtoolkit/ModelBPublicMySqlTest.java
?? backend/src/test/java/com/examtoolkit/ModelBWorkflowMySqlTest.java
?? backend/src/test/java/com/examtoolkit/SourceSettingsMigrationTest.java
?? backend/src/test/java/com/examtoolkit/SourceSettingsTest.java
?? backend/src/test/java/com/examtoolkit/VerificationIntegrityTest.java
?? backend/src/test/java/com/examtoolkit/VerificationRevisionMigrationTest.java
?? backend/src/test/java/com/examtoolkit/requirementprofile/ModelBAccessTest.java
?? backend/src/test/java/com/examtoolkit/requirementprofile/ProfileScopeConflictTest.java
?? backend/src/test/java/com/examtoolkit/requirementprofile/ProfileSnapshotsTest.java
?? frontend/scripts/modelb-browser-acceptance.mjs
?? frontend/scripts/modelb-browser-smoke.mjs
?? frontend/src/modelB/api.test.ts
?? frontend/src/modelB/api.ts
?? frontend/src/modelB/policy.test.ts
?? frontend/src/modelB/policy.ts
?? frontend/src/pages/ApplicantJourney.test.tsx
?? frontend/src/pages/ApplicantJourney.tsx
?? frontend/src/pages/ApplicantSession.tsx
?? frontend/src/pages/SourceSettings.test.tsx
?? frontend/src/pages/SourceSettings.tsx
?? frontend/src/pages/sourceSettingsApi.ts
```

**Proposed manifest and evidence** (all hashes below are diagnostic, not released bytes):

| Item | Observed in Slice 3.1 | Required to create an actual candidate |
|---|---|---|
| Candidate Git SHA | **Absent.** HEAD above is only the base. | Owner review and explicit commit authorization for coherent V4/V5/V6 changes, code, tests and documentation; then clean immutable commit. |
| Diagnostic backend application | `com.examtoolkit:exam-toolkit-backend:0.1.0-SNAPSHOT`; `exam-toolkit-backend-0.1.0-SNAPSHOT.jar`, 65,568,024 bytes; SHA-256 `0c1a1360be6fd6e80a67e9d1ec37cce6567acd9213784b126fe65731ca78efcb`. | Rebuild from reviewed clean commit; attest actual archive/container hash and source identity. |
| Diagnostic frontend | Default-off `dist`, 26 files; sorted UTF-8/LF per-file SHA-256 manifest digest `2f419886e3e7510fbb51eccbb5329792cdf173186fcd9637357865afd753673a`. This is a manifest digest, not an archive hash. | Pin lock/toolchain/build context; attest exact distributed asset set or archive with its effective environment flags. |
| Migration payload | Six classpath SQL resources in the diagnostic JAR matched actual working-tree bytes. The ordered resource digest list below is not a standalone migration package; no standalone candidate bundle was built. | Publish only an approved ordered payload and artifact hash, pin the runner; verify exact V1–V5 baseline before V6 and exact successful V1–V6 history after. |
| Runtime policy | Diagnostic config keeps web Flyway and Hibernate DDL off, Model B admin/public flags off, both allowlists empty, frontend opt-in unset. The default-off frontend still bundles a lazy applicant module; its route flag is not backend authorization. | Keep all flags off for review; use approved restricted DB identity/schema, writer, exact CORS, no local profile and `APP_STARTER_DRAFTS_ENABLED=false`. Build from a clean context independent of ignored development files. |
| Production controls | **BLOCKED / NOT VERIFIED.** Existing Slice 3 gates are carried forward: production history, writer routing, actual app-pool grants, ingress limits/cache behavior/approval, rollback readiness, and physical-device acceptance. | Collect approved staging/production evidence separately before any rollout request. |

Diagnostic SQL manifest uses lowercase SHA-256, two spaces, classpath-relative path, then LF, ordered numerically V1 to V6 (including terminal LF):

```text
b6d76820833a6714d1ba3cb12e7ea2a613ec35907dc0ac775b6fa7453ce80065  db/migration/V1__initial_schema.sql
d9aded79bd58792616a9127fb787e32c0c884f14bbf08d4a8e2593d40a6d729d  db/migration/V2__notification_identifier_versions.sql
a29ae19826661a8f1c795470f03656c36d03a69d9a7370a6ad10727b9288a922  db/migration/V3__private_notification_import_evidence.sql
9bc939ffb644588776174d2324c930c796eed5a195395d50c7076abe94d91151  db/migration/V4__notification_source_settings.sql
535ec32fb165c8b8c4ab5c86b61284831cd98565c12ab3e892268205fe35db33  db/migration/V5__verification_content_revision.sql
7880a377e2acf370a57d58d03416698103ce121e4b7c9268c0254b69afa35601  db/modelb/V6__requirement_profiles.sql
manifest-sha256 922f4494d7f75cd2e712d4f39d2913ff6206678c7a85853c83690a3e4f64faea
```

`git diff --exit-code HEAD -- <V1–V3 paths>` returned 0, but `git ls-files --eol` and `git cat-file blob` showed V3's current mixed LF/CRLF checkout differs from the HEAD blob at raw-byte level: HEAD SHA-256 `7382d23159587f0cc5fbf9b40a808fb10a9771d419ce2151424eb4f584de2cb3`; the worktree SHA above is different. LF-normalized text matches. The current signed Flyway checksums remain `646143356`, `-897824771`, `754578555`, `-192464733`, `791774687`, `-506719518`, matching the Slice 3 rehearsal. This Windows checkout uses `core.autocrlf=true` and has unspecified migration text/EOL attributes. Pin the clean candidate's checkout policy and rehash actual packaged bytes; do not edit migration history.

**Fresh diagnostic commands and outcomes:** Windows scratch copy explicitly allowlisted 146 inputs from Git (115 indexed paths, 31 nonignored untracked; source path/hash manifest SHA-256 `df75348fb9a7fe4f73f0f488f912e804ac555b4fda0312c8fbb6276e45a3976a`). Only POM and backend source/test trees, frontend source/public assets and selected package/build config were copied. The three untracked HTTP/browser scripts, repository-level files/docs, Dockerfiles, ignored local config and prior generated artifacts were not build inputs. No Git metadata was included.

- Backend, Maven 3.10.2 / Microsoft Java 21.0.13.1: `mvn -B -ntp -o '-Dtest=ModelBAccessTest,ProfileScopeConflictTest,ProfileSnapshotsTest,PublicCatalogVisibilityTest' -DforkCount=0 test` — **23/23** (4 + 1 + 4 unit, 14 synthetic H2 2.5 visibility; zero failures/errors/skips). `mvn -B -ntp -o -DskipTests package` — **BUILD SUCCESS**; JAR inspection confirmed copied embedded SQL/config and no ignored local/test config or credential files. The older opt-in legacy starter SQL is present as a resource, not a Flyway migration, and was not executed. The selected tests excluded the three classes known to import it; no Spring server, MySQL, or normal database was started or contacted.
- Frontend, Node 24.13.0 / npm 11.6.2: `npm ci --offline --ignore-scripts --no-audit --no-fund` installed 184 from cache, preserving lockfile SHA-256 `dd8b7efa3de919617e34a1a79d97f6a8bc5f4f2b978d432fbeb1804f1ea80559`. `npm test -- --maxWorkers=2 --minWorkers=1` — **100/100** in 10 suites. `npm run build` — default-off, **275 modules**, succeeded.
- `git diff --check` exit 0 (Windows checkout emitted line-ending warnings); a separate check found no trailing whitespace or conflict markers in untracked text sources. Prior real-MySQL/workflow, live browser and isolated restore evidence from Slices 2.1 and 3 is carried forward, not rerun here; production/runtime and physical-device checks are not attested by these diagnostics.

Source review: scope uniqueness and composite profile/version relationships are in V6; the gate checks effective account, roles, grants, constraints and exact Flyway history; public reads are active-only for eligible scopes. Status uses the exact activated pair, a fresh READ_COMMITTED read and no-store responses, and the applicant export rechecks the pin after ZIP assembly. These are profile/scope controls, not tenant isolation. Production writer/cache/ingress verification remains separate.

No staging, commit, branch/tag creation, push, history rewrite, deployment, normal DB contact/modification, production migration, grants/credential change, public rollout or pilot import/activation occurred.


### Model B Slice 3.2 source scope review (2026-12-04)

**Verdict: BLOCKED for an as-is commit scope.** Inventory reconciliation passes. No immutable candidate exists. Local Windows Git 2.45.1 on `main`; HEAD and **cached**, not freshly fetched, `origin/main` are `e21f4bfe9b232727ae07ab7655c92a7d1b7b9d0a` (0 ahead/0 behind); no staged changes, renames or deletions. Tracked modifications: 25. Untracked: 34. Every changed path is classified exactly once below. The path set matches Slice 3.1. HEAD contains V1–V3; V4–V6 and Model B implementation are not in any commit under review. No unrelated changed paths identified.

Reconciliation (2026-12-06): the pushed repository HEAD now contains V4–V6 and the Model B sources; the verdict above stands for attested release artifacts and for the normal local database, which remains at V1–V5 with Model B gates off.

**Proposed scope (conditional, not permission to stage):** 57 paths marked Include when cleared (13 direct Model B, 20 legacy dependencies, 21 tests/acceptance files, 3 documentation). Hold the two UNRESOLVED paths as-is; both are essential and belong in the eventual coherent scope after their shared bug is addressed, not in a partial commit. No changed path is proposed for permanent exclusion. Leave ignored local credentials, local environment/build outputs and the existing unchanged starter-draft resource out of any new change set; the master checklist is maintained in its existing external file, not added to Git. Test fixtures belong in reviewed source, not in a running production deployment. This report does not change any operational acceptance checkbox.

**Blocking source finding (static inspection, not reproduced this slice):** `ProfileSnapshots.java:287–307` treats an explicitly null numeric bound as absent via `hasNonNull` and retains the key in canonical JSON. `PublicProfiles.java:234–252` treats a present bound key as numeric and rejects null. A snapshot with an absent-value lower bound represented by explicit null and a valid upper bound (and vice versa) can pass revision/approval validation, but public projection can reject the same active checklist. The catalog can say VERIFIED_SUPPORTED while the checklist returns 503. Including these exact versions preserves the contradiction; excluding either drops mandatory authoring/approval validation or the public read/status service. Decide one representation across both. Recommendation: omit an absent bound in new canonical snapshots, explicitly define treatment for already-signed historical snapshots without rewriting them, and add a real-MySQL author→approve→activate→public-read regression covering both one-sided bounds and pinned status, with frontend validation coverage. This task did not inspect live content, so it cannot establish whether such snapshots exist outside fixtures. Do not mark the gate complete until the revised implementation and evidence are reviewed.

**Dependency map and other concerns:**

- `V4` creates the source-settings table (no seed or scheduler; preference defaults disabled). Its ADMIN-only controllers/services and frontend capability-gated editor belong together. The settings UI/API is a prior legacy feature and remains separately available to ADMIN even with Model B disabled; future fetching would need separate authorization and review. V4 is required by the exact Flyway history contract, even though Model B does not read source settings for applicant eligibility.
- `V5` adds current and reviewed revisions, resets stale unpublished verification and preserves published data/history. Keep the legacy notification, citation, specification and verification mutations, public query changes and both updated admin clients with that migration. Old admin clients without a revision get 400; stale revisions get 409. With V5 columns absent, unrelated legacy flows may fail even with Model B disabled. Plan schema-first and coordinated frontend/backend promotion. Legacy shared document-type metadata is still read live; don't extend Model B snapshot immutability to legacy display labels. Legacy public visibility can still change after a new legacy review; this is distinct from editing published content.
- `V6` is in a separate Flyway location, after verified V1–V5. Adds eight tables, seeds only nine categories, and references existing authority/exam/admin identities. No import, automatic mapping, pilot or profile activation. Scope tuple uniqueness and same-profile FKs support locked workflow and exact public pin; this is not tenant isolation. The gate requires checksum-matching V1–V6 and verified JDBC identity/grants. Existing mapped authorities/exams use restrictive FKs; dependency on legacy IDs is intentional. The mapping/evidence URL checks differ in normalization of the authority's www prefix, so an otherwise official apex URL may be rejected for mapping even when accepted for evidence; document or resolve that conservative behavior before relying on mappings.
- `ModelBAccess` → secured Model B admin and public services → dedicated read-only public controller → `modelB/api.ts` → tab-local session/checklist → local validation/ZIP. Only explicitly eligible active profiles can yield snapshots. Status uses the exact profile/version pair, an uncached current read and no-store; readiness rechecks after ZIP assembly. The general MVC 405/Allow/no-store correction also changes legacy unsupported methods; do not claim there are no legacy changes.
- Repository defaults: web Flyway/baselining and Model B admin/public opt-ins off; both eligibility lists empty; frontend requires literal true. Effective production config was not queried. Default-off is not backend authorization, operator approval or proof of edge cache bypass. V6 seeds no pilot, and the older unchanged starter initializer requires the local profile, explicit opt-in and loopback exam_toolkit; neither ran here. Production remains blocked on candidate, effective schema history/principal/writer, edge throttling and no-store/error policy, approved migration/recovery job and physical-device evidence. Do not use developer Compose as a release pipeline.
- Exact migration bytes: `core.autocrlf=true` and V3 has no text/eol attributes. Its HEAD blob SHA-256 `7382d23159587f0cc5fbf9b40a808fb10a9771d419ce2151424eb4f584de2cb3` differs from checkout SHA-256 `a29ae19826661a8f1c795470f03656c36d03a69d9a7370a6ad10727b9288a922`; normalized text is identical. All six checkout SQL SHA-256 values match the Slice 3.1 manifest above. Preserve historical migration content/checksums, pin the clean build checkout policy, hash the SQL actually packaged and verify Flyway history separately. No migration file or attributes were changed.
- Documentation reading: architecture's legacy-unchanged statement describes Model B **relative to** the already-upgraded V5 baseline, not this full diff relative to HEAD; the lifecycle's audit-after-pointer failure example is not the actual Slice 1.1 sequence (audit first, same transaction). Prior dated plan/acceptance notes are historical; leave architecture and security files unchanged in this scope review.

**Commands and actual outcomes (Windows checkout; no builds/tests, DB or network runs):**

- `git --no-optional-locks status --porcelain=v1 --branch --untracked-files=all`; `git rev-parse HEAD refs/remotes/origin/main`; `git log -8 --oneline --decorate`; `git rev-list --left-right --count HEAD...refs/remotes/origin/main`; `git diff --cached --name-status`; `git --no-optional-locks diff --cached --quiet`: inventory above; cached divergence 0/0; no staged diff (exit 0). No fetch.
- `git -c core.safecrlf=false diff -- <tracked paths>` and PowerShell `Get-Content -Encoding UTF8` on the documents/untracked sources plus `Select-String` for source consumers and evidence. Initial `rg` was unavailable; PowerShell supplied equivalent checks. `git diff --check` and `git -c core.safecrlf=false diff --check`: exit 0; untracked whitespace/merge marker scan: 0. Read-only signature scan of changed text: 0 matches for common private key, GitHub token and AWS key prefixes; not a comprehensive secret scan. Ignored local credential contents were not read.
- `git ls-tree -r --name-only HEAD -- backend/src/main/resources/db`; `git ls-files --eol -- '*.sql'`; `git config --get core.autocrlf`; `git check-attr text eol -- <V3 path>`; `Get-ChildItem backend/src/main/resources/db -Recurse -File | Get-FileHash -Algorithm SHA256`; `git cat-file blob HEAD:<V3 path>` (raw bytes read via Node): confirmed history inventory, exact hashes and normalized V3 equality as above. `git check-ignore -v backend/config/application-local.properties` confirmed ignore rule without reading values.
- `git -c core.safecrlf=false diff --exit-code HEAD -- backend/src/main/resources/starter-drafts.sql frontend/package-lock.json backend/pom.xml docker-compose.yml backend/Dockerfile frontend/Dockerfile frontend/public/sw.js`: exit 0. `node --check` on each of the three changed acceptance scripts: all exit 0, syntax only. Prior test/build outcomes remain recorded above and are not fresh evidence of the unresolved round trip.

**Suggested eventual commit message:** `Add Model B requirement profiles and applicant toolkit integration`. Review and authorize the bound-contract correction first, then review the new diff and authorize the exact commit scope separately. Build from the clean commit and attest artifacts only in a later step. No staging, commit, history rewrite, application/configuration/migration edit, database access/modification, deployment, rollout, or pilot activation/import took place.

**Complete path classification** (Git state as observed before this status append):

| Path | Git state | Classification | Proposed disposition | Evidence, dependency and legacy effect |
|---|---|---|---|---|
| `PROJECT_STATUS.md` | Modified | `REQUIRED_DOCUMENTATION` | Include when cleared | Tracks approvals, real test evidence, and remaining gates; no runtime effect. |
| `docs/ARCHITECTURE.md` | Modified | `REQUIRED_DOCUMENTATION` | Include when cleared | Defines schema, lifecycle, public contracts and acceptance matrix; older illustrative wording is not verified behavior. |
| `docs/SECURITY.md` | Modified | `REQUIRED_DOCUMENTATION` | Include when cleared | Specifies restricted principal, controlled migration and edge/cache controls; it does not prove deployment compliance. |
| `backend/src/main/java/com/examtoolkit/common/GlobalExceptionHandler.java` | Modified | `REQUIRED_MODEL_B` | Include when cleared | Maps unsupported MVC methods to 405 with Allow and no-store; fixes Model B GET contract and deliberately changes legacy unsupported-method errors. |
| `backend/src/main/java/com/examtoolkit/notification/Notification.java` | Modified | `REQUIRED_LEGACY_DEPENDENCY` | Include when cleared | Maps V5 content revision and resets stale review on a material edit. |
| `backend/src/main/java/com/examtoolkit/notification/NotificationController.java` | Modified | `REQUIRED_LEGACY_DEPENDENCY` | Include when cleared | Exposes the revision to admin clients and requires it for verify; adds notice-scoped citation edits without returning the revision publicly. |
| `backend/src/main/java/com/examtoolkit/notification/NotificationRepository.java` | Modified | `REQUIRED_LEGACY_DEPENDENCY` | Include when cleared | Locks legacy notice rows and requires a fresh-revision latest review in the public read predicate. |
| `backend/src/main/java/com/examtoolkit/notification/NotificationService.java` | Modified | `REQUIRED_LEGACY_DEPENDENCY` | Include when cleared | Serializes legacy edits, review and publish; invalidates stale review, skips equivalent edits and blocks published/superseded content editing. |
| `backend/src/main/java/com/examtoolkit/notification/OfficialSource.java` | Modified | `REQUIRED_LEGACY_DEPENDENCY` | Include when cleared | Compares and updates citation fields, supplying V5 material-change detection. |
| `backend/src/main/java/com/examtoolkit/notification/OfficialSourceRepository.java` | Modified | `REQUIRED_LEGACY_DEPENDENCY` | Include when cleared | Restricts edit lookup to citations belonging to the named legacy notice. |
| `backend/src/main/java/com/examtoolkit/specification/DocumentRequirementRepository.java` | Modified | `REQUIRED_LEGACY_DEPENDENCY` | Include when cleared | Resolves the owning notice and locks legacy requirement rows in the mutation flow. |
| `backend/src/main/java/com/examtoolkit/specification/SpecificationService.java` | Modified | `REQUIRED_LEGACY_DEPENDENCY` | Include when cleared | Locks the owner and invalidates current legacy verification on requirement create, edit or delete; protects published content. |
| `backend/src/main/java/com/examtoolkit/verification/VerificationRecord.java` | Modified | `REQUIRED_LEGACY_DEPENDENCY` | Include when cleared | Stores the content revision reviewed by each legacy verification record. |
| `backend/src/main/java/com/examtoolkit/verification/VerificationService.java` | Modified | `REQUIRED_LEGACY_DEPENDENCY` | Include when cleared | Rejects stale review commands under the parent lock; appends revision-bound history and preserves published content immutability. |
| `backend/src/main/resources/application.yml` | Modified | `REQUIRED_MODEL_B` | Include when cleared | Disables web Flyway and baselining; configures Model B opt-ins, identities and empty allowlists. Changes fresh start even with Model B off. |
| `backend/src/test/java/com/examtoolkit/AdminSecurityTest.java` | Modified | `REQUIRED_TEST` | Include when cleared | Updates the authorized legacy verification fixture with a V5 revision; retains role regression coverage. |
| `backend/src/test/java/com/examtoolkit/PublicCatalogVisibilityTest.java` | Modified | `REQUIRED_TEST` | Include when cleared | Pins V5 review revisions in fixtures and covers legacy latest-decision, re-verification, publication-date and conflict semantics. |
| `backend/src/test/java/com/examtoolkit/PublishedRequirementReadTest.java` | Modified | `REQUIRED_TEST` | Include when cleared | Supplies the revised legacy verification fixture, retaining public requirement/JPA read regression coverage. |
| `frontend/src/App.tsx` | Modified | `REQUIRED_MODEL_B` | Include when cleared | Adds gated category and checklist routing and session provider; /exams keeps legacy default, switches when opted in. |
| `frontend/src/api/client.ts` | Modified | `REQUIRED_LEGACY_DEPENDENCY` | Include when cleared | Adds conflict recognition for the V5 admin reload path; no applicant endpoint change. |
| `frontend/src/pages/Admin.tsx` | Modified | `REQUIRED_LEGACY_DEPENDENCY` | Include when cleared | Wires separately ADMIN-gated V4 settings and passes V5 revision tokens; refreshes stale responses and avoids stale publish presentation. |
| `frontend/src/pages/AdminEditors.tsx` | Modified | `REQUIRED_LEGACY_DEPENDENCY` | Include when cleared | Wires legacy requirement/citation edits, refreshes revision state and prevents applying old-notice results. |
| `frontend/src/pages/Home.tsx` | Modified | `REQUIRED_MODEL_B` | Include when cleared | Switches entry links/search/copy only with applicant opt-in; hardcoded labels derive slugs matching the nine V6 seeds. |
| `frontend/src/types.ts` | Modified | `REQUIRED_LEGACY_DEPENDENCY` | Include when cleared | Adds the optional admin-only content revision field consumed by V5 UI. |
| `frontend/vitest.config.ts` | Modified | `REQUIRED_TEST` | Include when cleared | Includes TSX tests as well as TS; enables applicant and V4 UI assertions, not production behavior. |
| `backend/scripts/modelb-http-acceptance.mjs` | Untracked | `REQUIRED_TEST` | Include when cleared | Drives real loopback HTTP ACL, eligibility, pin, 405, cache and legacy assertions; writes only synthetic fixture when run, not a runtime artifact. |
| `backend/src/main/java/com/examtoolkit/monitoring/SourceSettingsController.java` | Untracked | `REQUIRED_LEGACY_DEPENDENCY` | Include when cleared | Adds ADMIN-only legacy source-settings list/create/update/toggle; does not implement monitoring. |
| `backend/src/main/java/com/examtoolkit/monitoring/SourceSettingsService.java` | Untracked | `REQUIRED_LEGACY_DEPENDENCY` | Include when cleared | Validates authority, supported URL/type/interval and locks/audits V4 preference writes; no fetch or scheduler. |
| `backend/src/main/java/com/examtoolkit/requirementprofile/ModelBAccess.java` | Untracked | `REQUIRED_MODEL_B` | Include when cleared | Checks actual JDBC principal/schema, roles/grants, FK mode, history and selected structural invariants before access; not production primary attestation. |
| `backend/src/main/java/com/examtoolkit/requirementprofile/ProfileAdminController.java` | Untracked | `REQUIRED_MODEL_B` | Include when cleared | Routes secured draft/review/lifecycle/mapping operations; enforces roles and reports committed refusal. Separate from legacy routes. |
| `backend/src/main/java/com/examtoolkit/requirementprofile/ProfileSnapshots.java` | Untracked | `UNRESOLVED` | Hold; include after correction | Canonicalizes and validates immutable rule/evidence snapshots; accepts explicit-null numeric bound shape the public reader rejects. Required after resolution, not safe to omit. |
| `backend/src/main/java/com/examtoolkit/requirementprofile/ProfileWorkflow.java` | Untracked | `REQUIRED_MODEL_B` | Include when cleared | Implements exact locks/tokens, independent review, activation/withdrawal chronology and private audit; uses legacy exam/authority/actor FKs. |
| `backend/src/main/java/com/examtoolkit/requirementprofile/PublicProfileController.java` | Untracked | `REQUIRED_MODEL_B` | Include when cleared | Exposes GET-only active catalog/profile/status and safe no-store responses; no legacy route replacement. |
| `backend/src/main/java/com/examtoolkit/requirementprofile/PublicProfiles.java` | Untracked | `UNRESOLVED` | Hold; include after correction | Joins only explicitly eligible scoped versions and safely projects rules/status; its bound parser disagrees with the writer. Required after resolution, not safe to omit. |
| `backend/src/main/resources/db/migration/V4__notification_source_settings.sql` | Untracked | `REQUIRED_LEGACY_DEPENDENCY` | Include when cleared | Adds authority-scoped settings with unique URL key, checks and default-off preference; no import or seed rows. |
| `backend/src/main/resources/db/migration/V5__verification_content_revision.sql` | Untracked | `REQUIRED_LEGACY_DEPENDENCY` | Include when cleared | Adds notice/review revisions; resets old VERIFIED and already-reviewed DRAFT notices to DRAFT/revision 1, preserving published rows and history. |
| `backend/src/main/resources/db/modelb/V6__requirement_profiles.sql` | Untracked | `REQUIRED_MODEL_B` | Include when cleared | Eight additive InnoDB tables, unique scope, exact version/reviewer FKs and nine category seeds only; no pilot rows. |
| `backend/src/test/java/com/examtoolkit/ModelBMySqlTest.java` | Untracked | `REQUIRED_TEST` | Include when cleared | Rehearses populated V5 to V6 with isolated real MySQL and restricted grants; fixture use is not production evidence. |
| `backend/src/test/java/com/examtoolkit/ModelBPublicMySqlTest.java` | Untracked | `REQUIRED_TEST` | Include when cleared | Exercises explicit visibility, safe projection, exact scope/status, no-store, malformed IDs and unavailable database in real fixture. |
| `backend/src/test/java/com/examtoolkit/ModelBWorkflowMySqlTest.java` | Untracked | `REQUIRED_TEST` | Include when cleared | Assesses real-MySQL locking, races, review chronology, durable refusals, rollback and legacy mapping on disposable data. |
| `backend/src/test/java/com/examtoolkit/SourceSettingsMigrationTest.java` | Untracked | `REQUIRED_TEST` | Include when cleared | Tests populated V3 to V4 preservation and V4 constraints (isolated fixture; legacy seed is test-only). |
| `backend/src/test/java/com/examtoolkit/SourceSettingsTest.java` | Untracked | `REQUIRED_TEST` | Include when cleared | Covers ADMIN-only access, offline URL validation, default disabled and persisted preference/audit without notice changes. |
| `backend/src/test/java/com/examtoolkit/VerificationIntegrityTest.java` | Untracked | `REQUIRED_TEST` | Include when cleared | Proves V5 invalidation, no-op behavior, rejection of stale approval, scoping and published content protection. |
| `backend/src/test/java/com/examtoolkit/VerificationRevisionMigrationTest.java` | Untracked | `REQUIRED_TEST` | Include when cleared | Uses isolated H2 to exercise populated V4 to V5 resets, history retention and unchanged published rows. |
| `backend/src/test/java/com/examtoolkit/requirementprofile/ModelBAccessTest.java` | Untracked | `REQUIRED_TEST` | Include when cleared | Checks flag behavior and direct grant parsing/role exclusions. |
| `backend/src/test/java/com/examtoolkit/requirementprofile/ProfileScopeConflictTest.java` | Untracked | `REQUIRED_TEST` | Include when cleared | Distinguishes named MySQL scope duplicates from unrelated duplicate errors. |
| `backend/src/test/java/com/examtoolkit/requirementprofile/ProfileSnapshotsTest.java` | Untracked | `REQUIRED_TEST` | Include when cleared | Covers scope, evidence, portal checks and limitations; no explicit-null writer/reader round-trip coverage identified. |
| `frontend/scripts/modelb-browser-acceptance.mjs` | Untracked | `REQUIRED_TEST` | Include when cleared | Drives real backend/Edge synthetic flow, local bytes, no-upload and ZIP safety; manipulates disposable fixture only and is not physical-device proof. |
| `frontend/scripts/modelb-browser-smoke.mjs` | Untracked | `REQUIRED_TEST` | Include when cleared | Exercises real Edge against a scripted local API with generated documents; independent fast smoke, not a real backend test. |
| `frontend/src/modelB/api.test.ts` | Untracked | `REQUIRED_TEST` | Include when cleared | Tests status lossless IDs/shape, fail-closed responses, fresh anonymous fetch and wrong-scope rejection. |
| `frontend/src/modelB/api.ts` | Untracked | `REQUIRED_MODEL_B` | Include when cleared | Parses public DTOs and exact pins, omits credentials, requests no-store and fails closed on unknown/malformed status. |
| `frontend/src/modelB/policy.test.ts` | Untracked | `REQUIRED_TEST` | Include when cleared | Covers local checks, unresolved/conditional/portal blockers, ZIP contents and final authoritative check. |
| `frontend/src/modelB/policy.ts` | Untracked | `REQUIRED_MODEL_B` | Include when cleared | Validates actual file bytes/geometry/integrity locally, separates self-confirmation, blocks unready ZIP and rechecks after assembly. |
| `frontend/src/pages/ApplicantJourney.test.tsx` | Untracked | `REQUIRED_TEST` | Include when cleared | Tests path links, empty/unsupported distinctions, exact scope and preservation/reset on replacement. |
| `frontend/src/pages/ApplicantJourney.tsx` | Untracked | `REQUIRED_MODEL_B` | Include when cleared | Implements category, eligible exam and pinned checklist flow, tool hand-off, explicit replacement and separate ordinary downloads. |
| `frontend/src/pages/ApplicantSession.tsx` | Untracked | `REQUIRED_MODEL_B` | Include when cleared | Strict Vite boolean opt-in and tab-memory pin/files; adopts replacement only by user choice and drops old validations. |
| `frontend/src/pages/SourceSettings.test.tsx` | Untracked | `REQUIRED_TEST` | Include when cleared | Tests V4 capability failure and preference-only UI/actions with mocked requests. |
| `frontend/src/pages/SourceSettings.tsx` | Untracked | `REQUIRED_LEGACY_DEPENDENCY` | Include when cleared | Adds the separate V4 admin view with no network-check feature; reads/writes settings only. |
| `frontend/src/pages/sourceSettingsApi.ts` | Untracked | `REQUIRED_LEGACY_DEPENDENCY` | Include when cleared | Splits V4 list/create/update from explicit monitoring-preference toggle and exposes capability denial. |


### Model B Slice 1 code-review remediation (2026-12-04)

**PASS in isolated backend verification.** Preflight read the architecture, security/runbook, project status, V6 DDL, workflow and MySQL tests. All four product safeguards already existed in the current Slice 1.1 implementation; no production Java or migration change was needed. This follow-up filled the missing exact stale-approval regression and corrected the architecture's audit-order example. The Slice 3.2 applicant numeric-bound mismatch is separate and was not changed.

| Handoff requirement | Verification outcome |
|---|---|
| Durable activation refusal | The write transaction commits one ACTIVATION_REFUSED event before the controller sends 422. The real MySQL fixture compares version count, pointer, working revision/state, lock token, both counters and updated time before/after. Injected refusal audit failure returns 500, leaves release state unchanged and writes no refusal. |
| Post-withdrawal approval verification | Existing tests reject the pre-withdrawal revision and wrong-revision/wrong-reviewer evidence. New test gives the exact working revision a later creation event but a matching approval event before withdrawal; SQL asserts both orders and the endpoint returns 409 with no pointer, event or version mutation. A new revision created and independently approved through the normal commands then activates; self-approval is rejected. |
| Duplicate scope | First-create helper now checks named-scope conflict text along with 409 on an actual duplicate. Existing MySQL regression sends a different real MySQL duplicate from the fixture into the handler and verifies technical 500 rather than scope conflict. |
| Transaction ordering and rollback | Real MySQL tests observe the release audit on the transaction's own connection before either pointer update, perform the real update, inject checked IOException and confirm a full rollback outside the transaction. Injected audit-write failures roll back both activation and withdrawal. Existing lock/race and review tests still pass. The SQL example now explicitly places the audit before the pointer and distinguishes audit-insert failure from failure after the pointer update. |

**Executed evidence:** Windows, Java 21 / Maven 3.10.2 offline in a scratch copy, isolated MySQL 8.0.44 bound only to 127.0.0.1:33876, using synthetic schemas and a restricted runtime principal. Both Maven runs exited 0 (BUILD SUCCESS).

- `mvn -B -ntp -o -Dtest=ModelBMySqlTest -DforkCount=0 test`: **1/1** on populated V5→V6.
- `mvn -B -ntp -o '-Dtest=*,!ModelBMySqlTest,!StarterDraftsTest,!SourceSettingsMigrationTest,!VerificationRevisionMigrationTest' -DforkCount=0 test`: **61/61**, 0 failures/errors/skips. Surefire XML: `ModelBWorkflowMySqlTest` 11 (including `exactPreWithdrawalApprovalCannotActivateEvenWithLaterRevisionEvent`, 1.508s), `ModelBPublicMySqlTest` 5 (existing regression only); `ModelBAccessTest` 4, `ProfileScopeConflictTest` 1, `ProfileSnapshotsTest` 4; legacy H2-backed `AdminSecurityTest` 5, `ExamToolkitApplicationTests` 1, `NotificationImportTest` 6, `PublicCatalogVisibilityTest` 14, `PublishedRequirementReadTest` 2, `SourceSettingsTest` 4, `VerificationIntegrityTest` 4.
- Three seed-dependent tests intentionally excluded and the starter SQL was absent from scratch. The two MySQL contexts connected to the guarded disposable schema only; other database-backed regressions used in-memory H2. A desktop transport interruption did not interrupt Maven; the recorded process exit and complete XML were retrieved afterward. Verified the disposable server stopped, its port released, and its data directory and test scratch copy removed.

**Git and scope:** established a pre-edit byte-level SHA-256 inventory of all 164 indexed or nonignored untracked paths and the index. The only changed checkout files were `backend/src/test/java/com/examtoolkit/ModelBWorkflowMySqlTest.java`, `docs/ARCHITECTURE.md`, and `PROJECT_STATUS.md`; the existing external master checklist was updated in place. 161 other paths remain byte-identical, including all pending V4/V5 changes, V6, Model B production code, and applicant files. `git -c core.safecrlf=false diff --check` passed; separate untracked test whitespace/conflict-marker check passed. HEAD and index unchanged; 25 modified, 34 untracked, zero staged.

**Remaining:** no unresolved discrepancy in the four tested Slice 1 behaviors. Production identity/history and deployment verification, applicant acceptance and physical-device checks remain open. No normal DB access, starter-draft execution/import, pilot activation, persistent grant/credential or production configuration change, staging, commit, push, or deployment. Only newly disposable MySQL schemas and test-process variables were used. No later feature or release work was begun.


### Model B Slice 1.2: Applicant numeric validation (2026-12-04)

**PASS in local regression and isolated MySQL; no rollout approval.** The pre-edit trace found that the snapshot writer accepted a null open end but the public reader treated it as a numeric endpoint, returning HTTP 503. Applicant validation did not know the official file-size conversion convention and did not compare measured PDF pages against the requirement. DPI was already not inferred; the file-identity check is preserved and now explicitly regression-tested.

| Layer | Correction |
|---|---|
| Snapshot and evidence | Share one backend parser for reviewed B/kB/MB/KiB/MiB, px, pages and dpi. Preserve the official wording and unit; reject ambiguous units, missing endpoints, contradictory mandatory intervals and non-resolved conflicting citations. New snapshots omit null/open endpoints. No source inference or historical mutation. |
| Public projection and API | Preserve exact decimal strings, supported units and endpoint inclusivity. Historical invalid, missing-unit or conflicting numeric checks become UNRESOLVED instead of a guessed threshold or a broken checklist. |
| Local validation | Compare actual whole bytes, decoded display pixels and strictly parsed PDF page counts to exact thresholds. No early float or display rounding; e.g. a 1.0245 kB inclusive minimum is 1,025 bytes, while that inclusive maximum is 1,024 bytes. No inferred KB convention, no DPI extrapolation, and no PASS if the browser cannot measure reliably. |
| Readiness and downloads | Mandatory failed or unknown checks prevent a ready ZIP. Optional or preferred uncertainty is disclosed without invalidating mandatory readiness. Replacing the selected file invalidates the earlier result; standalone downloads remain available. Existing final active-version/status checks remain in force. |

**Executed on the exact final source:** Windows; Java 21, Maven 3.10.2 offline; MySQL 8.0.44 on disposable loopback port 33877; isolated H2 for other database-backed tests. All 85 backend scratch input hashes matched checkout, and each frontend input matched its verification copy.

- `mvn -B -ntp -o -Dtest=ModelBMySqlTest -DforkCount=0 test`: **1/1**, zero failures/errors/skips, BUILD SUCCESS; populated V5 to V6 on real MySQL.
- `mvn -B -ntp -o '-Dtest=*,!ModelBMySqlTest,!StarterDraftsTest,!SourceSettingsMigrationTest,!VerificationRevisionMigrationTest' -DforkCount=0 test`: **65/65**, zero failures/errors/skips, BUILD SUCCESS. Includes `ModelBPublicMySqlTest` (6), `ModelBWorkflowMySqlTest` (11), and `ProfileSnapshotsTest` (7). The three seed-dependent tests were excluded and starter SQL was not copied or run.
- `npm test -- --maxWorkers=2 --minWorkers=1`: **108/108** in 10 suites, including `policy.test.ts` (14), `api.test.ts` (7), and `ApplicantJourney.test.tsx` (5).
- `npm run build`: exit 0, 275 modules, frontend public flag unset.
- `git -c core.safecrlf=false diff --check`: exit 0. Nothing staged; HEAD and index unchanged. Verified the disposable MySQL PID stopped and its port closed. The MySQL data directory and both temporary test copies were removed. The existing master checklist is version 12. No physical-device or production checks were run in this slice.

**Checkout files changed:** `backend/src/main/java/com/examtoolkit/requirementprofile/{NumericBounds.java,ProfileSnapshots.java,PublicProfiles.java}`; `backend/src/test/java/com/examtoolkit/ModelBPublicMySqlTest.java`; `backend/src/test/java/com/examtoolkit/requirementprofile/ProfileSnapshotsTest.java`; `frontend/src/modelB/{api.ts,api.test.ts,policy.ts,policy.test.ts}`; `frontend/src/pages/ApplicantJourney.tsx`; `docs/ARCHITECTURE.md`; `PROJECT_STATUS.md`. The master checklist was updated in place. `NumericBounds.java` is new.

**Remaining:** historical unconfirmed official constraints need reviewed revisions. Browser validation does not certify portal acceptance, DPI, physical dimensions, PDF rendering or files beyond the local 20 MiB inspection cap. The tests did not exercise physical devices or production. Release-candidate, ingress, production database and rollout gates remain open. No V4/V5 or V6 migration files, legacy APIs, normal database, real profiles or release state were changed. No staging, commit, push or deployment. Stop for review.


### Model B Slice 3.2A: Applicant runtime diagnosis (2026-12-04)

**Diagnosis verified; implementation and full UPSC acceptance blocked.** Local only; no flag changes or restarts.

| Evidence (Windows localhost) | Result |
|---|---|
| Listener inventory and GET :5173/ and :5173/@vite/client | Node PID 25348 owns port 5173; Vite dev middleware serves the running checkout, not a static release artifact. Both requests returned 200. |
| GET :5173/src/pages/ApplicantSession.tsx, /src/pages/Home.tsx and /src/api/client.ts | The transformed session module reports DEV=true, has no VITE_MODEL_B_PUBLIC_ENABLED entry, and uses an exact comparison to true. The served Home includes both applicant and legacy links; the served API client has no VITE_API_BASE_URL override and uses http://localhost:8080/api (no Vite proxy in current configuration). |
| Chrome reload, UPSC card and direct category link | /exams?q=UPSC displayed Select your examination and No matching examinations. /exams/category/upsc retained its URL but rendered Home. Frontend sources: ApplicantSession.tsx:5, Home.tsx:53,117; App.tsx:135–141. |
| Listener inventory and GET :8080/actuator/health, /api/public/examinations | Java PID 3852, ExamToolkitApplication, bound to 127.0.0.1:8080. Health 200, UP; legacy catalog 200 and one CDS row. Earlier browser audit followed /exams/1/recruitments -> /recruitments/1/notifications -> /notifications/1; the published/verified legacy notice had no requirements. |
| GET :8080/api/public/exam-categories and /api/public/exam-categories/upsc/exams with the frontend Origin header | Both 503, Cache-Control: no-store, with "Requirement profiles are not available". PublicProfileController.java:28–45,63–72 and PublicProfiles.java:69–99,289–291. |

**First blocker:** frontend flag is effectively off, so the legacy links and router are expected. The dev runtime serving the new guarded source rules out a stale static release as the observed cause. **Next verified blocker:** Model B public API is unavailable while legacy endpoints work. The 503 does not distinguish an off backend flag from a failed database/runtime safety guard or database error (ModelBAccess.java:80–99). **Unknown:** exact backend guard branch, effective allowlist, and whether a reviewed active UPSC profile exists behind the gate. No public response supplied an exam slug, exact cycle/session/stage, approved requirements or active version. The legacy notice is not Model B evidence. No isolated staging instance was started or verified for this slice; browser resource timing was unavailable, so the backend target was verified from the served client configuration and loopback responses.

**Proposed sequence:** Identify an isolated staging instance and review status of one real, exact UPSC scope through the normal authorized workflow. If no reviewed scope exists, schedule a separate official-evidence/content review first. Once authorized, use only staging-specific flags, a validated runtime DB guard and one confirmed allowlist entry. Existing guarded routes should be tested before changing navigation; keep production defaults, legacy routing, approval security and schema unchanged. Make a narrow route change only if enabled staging still shows a verified routing defect.

**Regression plan (not run):** default-off deep links stay gated and legacy CDS works; opt-in plus one allowlist entry sends UPSC Home to the UPSC applicant page; unsupported or missing-active scopes show an explicit unavailable/official-instructions state, never a default checklist; exact scope and active version remain explicit through Back and refresh (file state remains tab-local, deliberate reselection if needed); mandatory failures/unknowns and unconfirmed version status block ready ZIP; a synthetic passing file produces the intended ZIP only against a current reviewed checklist. Prior test reports are not evidence of this runtime completing the journey.

Existing master checklist updated in place (version 14); acceptance boxes unchanged. No application, database, profile, feature flag, Git index/history or deployment change. Stop for approval.


### Model B Slice 3.2B: Isolated staging prerequisite verification (2026-12-04)

**BLOCKED at environment identification.** Read-only Windows listener/process inventory confirmed the same running Vite frontend on localhost:5173 (Node PID 25348) and Spring Boot backend on 127.0.0.1:8080 (Java PID 3852). The only identified MySQL process was PID 10020 on 3306 and 33060. The previous fixture ports 33872–33877 and HTTP acceptance port 18191 had no listeners; the previously used temporary root had no Model B scratch directories. Local profile configuration names exam_toolkit on port 3306, and Compose also names exam_toolkit. This is not proof of the live datasource or of a separate database. No stage-identifying marker was found on the inspected app processes.

The served Vite flag was verified off for this same local process in Slice 3.2A. The staging frontend/backend URLs and flags and database identity could not be positively identified. Per the stop condition, no new API or database requests were made, no processes were started, and no backend safety checks or content state were probed. The previously recorded generic 503 remains ambiguous. Effective backend flag, database guard result, UPSC allowlist membership, exact cycle/session/stage and independently approved active version remain unknown. Existing gated frontend paths were already identified in Slice 3.2A; their usability on isolated staging is unverified.

**Primary recommendation E:** stop until the specific staging frontend, backend and separate database can be positively identified. Preserve Slice 3.2A's diagnosis and existing release and applicant acceptance gates. Updated the existing master checklist in place (version 15); no boxes changed. No application code, flags, schema, database data, profiles, Git index/history or deployment changed.


### Local Model B blocker resolution attempt (2026-12-04)

**BLOCKED.** Local development only; no staging dependency for this attempt. Chrome loaded Home without applicant sign-in and UPSC opened /exams?q=UPSC with "No matching examinations". The Vite process on localhost:5173 returned 200 for Home and the transformed ApplicantSession module; DEV=true and VITE_MODEL_B_PUBLIC_ENABLED absent. Existing document-first routes remain gated; legacy catalog/results are still visible in the off mode.

Windows identified the existing Spring Boot process as PID 3852 on 127.0.0.1:8080 (Maven launch) with established connections to MySQL at 127.0.0.1:3306. The local profile configuration names exam_toolkit; the actual schema and runtime account were not proven from the sockets. No authorized MySQL query session was obtained; the dedicated password variable and MySQL CLI login paths were unavailable. No password was viewed or printed. GET /actuator/health returned 200 UP; GET /api/public/examinations returned 200 with one legacy row; GET /api/public/exam-categories and /api/public/exam-categories/upsc/exams each returned 503, "Requirement profiles are not available".

**Exact backend branch unknown.** PublicProfileController.java:28–34,63–72 and PublicProfiles.java:69–99,289–291 trace the request through the public flag, ModelBAccess.java:80–122 safety gate, then catalog SQL. The same response covers flag-off, a failed runtime-identity/grants/history/constraints check, and data/transaction failure. The JVM system-property check did not supply effective flags, schema, runtime identity or datasource; checked-in defaults are not proof of runtime values. Legacy connectivity alone cannot prove the Model B query or guard works.

**Local configuration path after verification (not applied):** set VITE_MODEL_B_PUBLIC_ENABLED=true for only the loopback Vite process and restart it. For the backend use MODEL_B_PUBLIC_ENABLED=true, MODEL_B_SCHEMA=<verified local schema>, MODEL_B_RUNTIME_ACCOUNT=<verified restricted CURRENT_USER()>, MODEL_B_PUBLIC_EXAMS=<reviewed exam slug>; leave the web app's Flyway off. Verify the datasource, grants, V1–V6 history/constraints and exact approved active profile before an opt-in. The guarded applicant routes and anonymous public API exist in source; this did not certify enabled-mode behavior, and no applicant authentication or notification workflow was added.

No reviewed official profile or exact scope could be confirmed, which blocks content acceptance without proving absence. Browser progression stopped at category navigation: no exam/scope selection, checklist, guided preparation, validation, empty/error-state acceptance, or ZIP was exercised. No backend/frontend suites, production build or applicant acceptance script was executed in this attempt after the diagnostic stop. Previously recorded suites remain separate evidence.

Existing master checklist updated in place (version 16). Next evidence is an authenticated read-only local Toolkit connection and the actual launch configuration with secrets withheld; no other project's credentials. No application files, local flags, database, requirements or migrations were changed. No release, staging environment, git staging, commit, push or deployment.


**Availability diagnosis update (5 Dec 2026, local Windows): configuration and database blockers confirmed; backend restart and live endpoint retest blocked.** No availability flags or files other than this record were changed. No backend launch, migrations, application bootstrap, profile writes, or deployment.

| Existing availability check | Evidence and outcome |
|---|---|
| Restore frontend and check health | **Done.** Documented Vite dev script, `npm.cmd run dev -- --host localhost --port 5173 --strictPort`, started and loopback GET returned HTTP 200. Served `ApplicantSession.tsx` Vite environment has no `VITE_MODEL_B_PUBLIC_ENABLED`; its exact-true guard is off. |
| Restore MySQL / backend | **MySQL running; backend blocked by the no-writes restriction.** `sc.exe query MySQL80` showed RUNNING; a listener was observed on 3306. README's Windows Maven startup invokes unconditionally registered `admin/DataInitializer.java` (transactional CommandLineRunner): it creates missing built-in permissions/roles and saves role associations even with optional admin bootstrap disabled. Flyway-off and Hibernate DDL-none do not disable that runner. No normal backend was started. The launch shell also had no `EXAM_TOOLKIT_DB_PASSWORD`. |
| Public endpoint | **Blocked live.** Loopback `/actuator/health` and `/api/public/exam-categories` produced curl HTTP code 000 (no listener on 8080), not 503. Prior 503 cannot be attributed to a live branch from this run. |
| Effective public flag and configured datasource | **Normal launch inputs checked; no running backend to inspect.** Repo default `MODEL_B_PUBLIC_ENABLED:false`, no override found in process/user/machine environment inspected. `PublicProfiles.requireAvailable()` rejects that default before the MySQL gate; this is a sufficient blocker for an unchanged documented startup plus the independently confirmed frontend gate. Expected Model B schema/runtime account and allowlists default empty. Local datasource file targets loopback MySQL 3306 schema `exam_toolkit`; this does not prove a pooled identity or prior effective launch configuration. |
| MySQL identity, schema, Flyway and grants | **Done for the configured local account.** Authenticated read-only MySQL client exited 0: `exam_toolkit@localhost` on local `exam_toolkit`, MySQL 8.0.44, active roles NONE, mandatory roles NONE, foreign-key checks 1. `flyway_schema_history` shows successful V1–V5 only; checkout Flyway-compatible CRC32 matched all five (646143356, -897824771, 754578555, -192464733, 791774687). V6 is present only in checkout for this environment (expected CRC32 -506719518); no V6 history row or Model B tables showed in the visible schema. `SHOW GRANTS FOR CURRENT_USER()` returned global USAGE and schema-wide ALL PRIVILEGES on `exam_toolkit`.*. `ModelBAccess.approvedGrants()` requires allowed table/column-level grants, so this account does not qualify. This tests the account in the local configuration, not a running app pool. |
| Determine exact cause | **Confirmed independent blockers for the unmodified local setup.** The frontend flag is off. The normal backend launch inputs leave the public flag off; `PublicProfiles.requireAvailable()` rejects before SQL under that configuration. Even with the flag enabled later, the expected schema/account settings must be supplied, and this local DB is at V5 with rejected schema-wide grants, so it cannot pass the Model B database gate. The exact branch of the earlier 503 was not observed because normal startup was unsafe under the write ban. **Next:** obtain approval for a write-safe diagnostic/rehearsal using a separate disposable local V5 copy and the documented restricted account/migration process; do not run it against this database as part of this audit. |

**Disposable rehearsal preflight (6 Dec 2026): blocked by laptop memory.** Owner authorized an isolated local MySQL rehearsal only. The installed binary reported MySQL 8.0.44; Windows reported 667 MiB available versus the 1,536 MiB test startup floor. The command stopped before creating the test directory, starting the test server or Maven, or issuing SQL. A fresh request to port 8080 did not connect (curl HTTP 000), so no new 503 was observed. The known configuration, V5-only history, and schema-wide grants remain independently sufficient blockers for the normal setup, not proof of which branch produced the historical 503. Recheck available RAM before retrying the disposable test. No app configuration, normal database, profiles, or deployment changed.

### UPSC CDS I 2027 application evidence (2026-12-05)

**Draft evidence only; not approved or active.** Exact scope: UPSC Combined Defence Services Examination (I), 2027, notice 04/2027, Common Application Form (CAF) application stage; not interview or verification. [Official notice, page 12](https://www.upsc.gov.in/uploads/2026/09/Notif-CDSE-I-27-Engl-02122027.pdf#page=12), Notes 1-3: the applicant uploads a photo, separately captures a live photo in the official portal, and uploads a clear signature sheet with three signatures one below another in black ink on plain white paper. The live photo is not a ZIP item. Page 12 also references identity details for registration and documents supporting claims where requested; it does not establish a blanket ID upload with a fixed specification.

**Unresolved:** exact accepted formats, size bounds, dimensions, units and additional case-specific supporting-document specifications are not established. The notice refers to the official application portal's Instructions and FAQs > Instruction for filling the form > Photos and Signature. Do not substitute requirements from another exam or mark the checklist ready. Independent source review is pending. An evidence-first extraction prompt was recovered from the planning chat and a reusable version shared with the owner.

**Local runtime recheck:** ports 8080, 5173, and 3306 had no listening process at the time checked. Earlier 503 remains unresolved; current HTTP checks could not reach the stopped services. The current session has no dedicated Exam Toolkit DB password variable. Resume from the owner's normal local startup/authentication flow, inspect the actual Model B flag and database safety gate without exposing credentials, then verify exact scope and applicant ZIP behavior. No code, configuration, database, approval, or deployment change was made.


**Application certificate ambiguity (second source pass):** [page 12, section 5(a)](https://www.upsc.gov.in/uploads/2026/09/Notif-CDSE-I-27-Engl-02122027.pdf#page=12) calls for supporting documents as requested for claims including age and education, while [page 13, Note 9](https://www.upsc.gov.in/uploads/2026/09/Notif-CDSE-I-27-Engl-02122027.pdf#page=13) says candidates do not submit specified supporting certificates with the application. Do not turn this into a blanket upload rule. Notes 9-10 describe later-stage originals/self-attested copies and an applicable final-year certificate; exclude these from the application ZIP. URN photo-ID details and later presentation are not proof of ID file upload. The [official application portal](https://upsconline.nic.in/) redirected to candidate sign-in in this check; its blank document upload instructions and exact formats, sizes and dimensions were not verified. DRAFT ONLY; no profile import, approval, or activation.

**Module-by-module cross-check (5 Dec 2026):** [Official notice, p. 2, section 2 and Notes 2-4](https://www.upsc.gov.in/uploads/2026/09/Notif-CDSE-I-27-Engl-02122027.pdf#page=2) places both file uploads and the separate live photo in the Common Application Form. [Section 2.2, p. 3](https://www.upsc.gov.in/uploads/2026/09/Notif-CDSE-I-27-Engl-02122027.pdf#page=3) places details for one government photo ID in the Universal Registration profile and advises carrying the card to later stages. Neither is a Toolkit file slot. The notice lists the Examination Specific Module separately; it does not establish additional file slots there. [UPSC CAF FAQ Q24](https://upsconline.nic.in/caf/assets/PDF/Faq.pdf#page=5) redirects readers to the current upload instructions, not numeric limits in the FAQ itself. The linked current portal returned sign-in without accessible blank upload instructions during this check. The older UPSC registration PDF's `20–200 KB` photo and `20–100 KB` signature were not bound to this CDS cycle or current portal, so do not reuse them. Keep exact formats, file limits, dimensions, and any module-specific proof uploads unresolved. No new review or activation.

### JEE Main 2027 Session 1 evidence pilot (2026-12-05)

**Review outcome (2026-12-05): approved claims may be used to draft a specification; no profile approval, activation, import or database write.** Scope: NTA JEE (Main) 2027, Session 1 (January), online application only. This review records evidence judgments; it is not a human sign-off in the application.

The [NTA documents index](https://jeemain.nta.nic.in/documents/) links the **2027** bulletin and the [24 Oct 2026 Session 1 application notice](https://cdnbbsr.s3waas.gov.in/s3f8e59f4b2fe7c5705bf878bbd494ccdf/uploads/2026/10/20261024390682350.pdf#page=2), which refers applicants to that bulletin. The [28 Oct registration advisory](https://cdnbbsr.s3waas.gov.in/s3f8e59f4b2fe7c5705bf878bbd494ccdf/uploads/2026/10/202610281658843201.pdf#page=1) covers identity and Class 10 details, not new file limits. The [30 Oct fresh-form clarification](https://cdnbbsr.s3waas.gov.in/s3f8e59f4b2fe7c5705bf878bbd494ccdf/uploads/2026/10/202610302102025182.pdf#page=1) requires re-upload if a fresh form is used; the [27 Nov correction notice, Annexure 1](https://cdnbbsr.s3waas.gov.in/s3f8e59f4b2fe7c5705bf878bbd494ccdf/uploads/2026/11/20261127653356155.pdf#page=2) distinguishes editable signature from non-editable photo during the correction window; neither changes the file bounds. Bulletin page labels below are printed page numbers. The public portal evidence is the official form replica in Appendix VI, not a live authenticated test.

| Claim | Source title/type and exact reference | Source-supported wording (condensed; original units) | Applicability | Review status | Reviewer rationale and remaining uncertainty |
|---|---|---|---|---|---|
| Scanned photograph | [2027 Information Bulletin, printed p. 8, Step 2 item 1](https://cdnbbsr.s3waas.gov.in/s3f8e59f4b2fe7c5705bf878bbd494ccdf/uploads/2026/10/202610241890224107.pdf#page=9); [official replica, printed p. 82](https://cdnbbsr.s3waas.gov.in/s3f8e59f4b2fe7c5705bf878bbd494ccdf/uploads/2026/10/202610241890224107.pdf#page=83) | Recent passport-size colour photo, white background, 80% face including ears without mask; legible JPG/JPEG; 10–200 kB. | Required upload for all | APPROVED | Text and replica agree on format and numeric endpoints. Appearance and legibility are applicant checks, not machine guarantees. Byte conversion, exact dimensions and DPI not approved. |
| Scanned signature | [2027 Information Bulletin, printed p. 8, Step 2 item 2](https://cdnbbsr.s3waas.gov.in/s3f8e59f4b2fe7c5705bf878bbd494ccdf/uploads/2026/10/202610241890224107.pdf#page=9); [official replica, printed p. 82](https://cdnbbsr.s3waas.gov.in/s3f8e59f4b2fe7c5705bf878bbd494ccdf/uploads/2026/10/202610241890224107.pdf#page=83) | Clearly legible JPG/JPEG; 10–100 kB. | Required upload for all | APPROVED | Both sources support the format and endpoints. Do not invent dimensions, DPI or byte thresholds. |
| Class 10 or equivalent certificate/marksheet | [2027 Information Bulletin, printed pp. 8–9, Step 2 item 3](https://cdnbbsr.s3waas.gov.in/s3f8e59f4b2fe7c5705bf878bbd494ccdf/uploads/2026/10/202610241890224107.pdf#page=9); [official replica, printed p. 82](https://cdnbbsr.s3waas.gov.in/s3f8e59f4b2fe7c5705bf878bbd494ccdf/uploads/2026/10/202610241890224107.pdf#page=83) | Legible scan of certificate or marksheet, PDF; 50–300 kB. | Required upload for all; certificate or marksheet, not both | APPROVED | Both show one document choice. No PDF page-count rule confirmed. |
| Disability/UDID certificate | [2027 Information Bulletin, printed p. 9, Step 2 item 4 and Note](https://cdnbbsr.s3waas.gov.in/s3f8e59f4b2fe7c5705bf878bbd494ccdf/uploads/2026/10/202610241890224107.pdf#page=10); [2027 NTA FAQ, Q26](https://cdnbbsr.s3waas.gov.in/s3f8e59f4b2fe7c5705bf878bbd494ccdf/uploads/2026/11/202611201718701424.pdf#page=5) | Legible PDF; 50–300 kB. Applicants in the relevant PwD/PwBD route without a UDID card use a disability certificate in the proper format. | Conditional for applicable PwD/PwBD route | APPROVED | Bulletin directly supports upload and printed range; FAQ corroborates fallback. Do not require both. Conditional live form details were not verified. |
| Certificate regarding physical limitation to write | [2027 Information Bulletin, printed p. 9, Step 2 item 5](https://cdnbbsr.s3waas.gov.in/s3f8e59f4b2fe7c5705bf878bbd494ccdf/uploads/2026/10/202610241890224107.pdf#page=10); [Chapter 4, sections 4.2–4.3](https://cdnbbsr.s3waas.gov.in/s3f8e59f4b2fe7c5705bf878bbd494ccdf/uploads/2026/10/202610241890224107.pdf#page=26) | Legible PDF; 50–300 kB; if applicable. | Conditional when applicable to the writing-limitation route, not every PwD/PwBD applicant | APPROVED | Document and format/range are explicit. Do not generalize the trigger from disability status alone. |
| Precise automated trigger for writing-limitation upload | [2027 Information Bulletin, Step 2 item 5](https://cdnbbsr.s3waas.gov.in/s3f8e59f4b2fe7c5705bf878bbd494ccdf/uploads/2026/10/202610241890224107.pdf#page=10); [Chapter 4](https://cdnbbsr.s3waas.gov.in/s3f8e59f4b2fe7c5705bf878bbd494ccdf/uploads/2026/10/202610241890224107.pdf#page=26) | Bulletin distinguishes accommodation routes; no exact form branch checked. | Applicants requesting the relevant accommodation | UNRESOLVED | Obtain the matching blank conditional form or official clarification before automating applicability. |
| Non-Indian passport | [2027 Information Bulletin, printed p. 9, Step 2 item 6](https://cdnbbsr.s3waas.gov.in/s3f8e59f4b2fe7c5705bf878bbd494ccdf/uploads/2026/10/202610241890224107.pdf#page=10); [2027 NTA FAQ, Q5 and Q9](https://cdnbbsr.s3waas.gov.in/s3f8e59f4b2fe7c5705bf878bbd494ccdf/uploads/2026/11/202611201718701424.pdf#page=2) | Legible scanned PDF; 50–300 kB. | Foreign nationals including OCI; do not extend to Indian-passport holders | APPROVED | Explicit scope and bounds. FAQ distinguishes the Indian-passport NRI registration route; do not infer a separate file requirement from identity-details entry. |
| Live photograph | [2027 Information Bulletin, printed pp. 8–9, Step 2 item 1 and Note](https://cdnbbsr.s3waas.gov.in/s3f8e59f4b2fe7c5705bf878bbd494ccdf/uploads/2026/10/202610241890224107.pdf#page=10); [2027 NTA FAQ, Q24](https://cdnbbsr.s3waas.gov.in/s3f8e59f4b2fe7c5705bf878bbd494ccdf/uploads/2026/11/202611201718701424.pdf#page=4) | Live camera capture in the application form, separately from the scanned photograph; QR option where applicable. | Required official-portal action | APPROVED | Draft as a portal reminder only; no Toolkit file upload, camera capture, validation or ZIP entry. A proposed local file requirement is REJECTED. |
| Reservation category certificate metadata | [2027 NTA FAQ, Q30, p. 6](https://cdnbbsr.s3waas.gov.in/s3f8e59f4b2fe7c5705bf878bbd494ccdf/uploads/2026/11/202611201718701424.pdf#page=6) | Enter certificate number, issue date and issuer; acknowledgement details if applied for and pending. Certificate production belongs to admission verification as applicable. | Applicants claiming an applicable category | APPROVED | Metadata/portal reminder only. Do not collect these details in Toolkit. |
| Reservation category certificate as an application file | [2027 NTA FAQ, Q30, p. 6](https://cdnbbsr.s3waas.gov.in/s3f8e59f4b2fe7c5705bf878bbd494ccdf/uploads/2026/11/202611201718701424.pdf#page=6) | FAQ expressly says no upload of the category certificate. | Application stage; distinct from disability/UDID | REJECTED | Do not include a file or ZIP requirement. This does not negate the separate disability/UDID rule. |
| Exact bytes and boundary behavior (all six file rows) | [2027 Information Bulletin, Step 2](https://cdnbbsr.s3waas.gov.in/s3f8e59f4b2fe7c5705bf878bbd494ccdf/uploads/2026/10/202610241890224107.pdf#page=9); [Appendix VI, printed p. 82](https://cdnbbsr.s3waas.gov.in/s3f8e59f4b2fe7c5705bf878bbd494ccdf/uploads/2026/10/202610241890224107.pdf#page=83) | Bulletin uses kB; replica labels the same numerical min/max for its three common uploads as KB. | All file bounds | UNRESOLVED | Not a numeric-range conflict, but the replica does not establish decimal versus binary behavior or exact portal byte endpoints. Keep the printed bounds; no exact-byte pass/fail, inferred conversion or asserted inclusive behavior. |
| Pixel dimensions, DPI and PDF page counts | [2027 Information Bulletin, printed pp. 8–9](https://cdnbbsr.s3waas.gov.in/s3f8e59f4b2fe7c5705bf878bbd494ccdf/uploads/2026/10/202610241890224107.pdf#page=9); [Appendix VI, printed p. 82](https://cdnbbsr.s3waas.gov.in/s3f8e59f4b2fe7c5705bf878bbd494ccdf/uploads/2026/10/202610241890224107.pdf#page=83) | No values established by the applicable upload sections reviewed. | Dimensions/DPI for images; page count for PDFs | UNRESOLVED | Missing evidence is not a zero limit or proof that no constraint exists. Do not create size/geometry/page-count defaults. |
| Additional conditional upload screens and limits | [2027 Information Bulletin, printed p. 9](https://cdnbbsr.s3waas.gov.in/s3f8e59f4b2fe7c5705bf878bbd494ccdf/uploads/2026/10/202610241890224107.pdf#page=10); [Appendix VI, printed p. 82](https://cdnbbsr.s3waas.gov.in/s3f8e59f4b2fe7c5705bf878bbd494ccdf/uploads/2026/10/202610241890224107.pdf#page=83) | The replica corroborates the common branch; the bulletin lists conditional documents. | Disability, writing limitation and foreign-national flows | UNRESOLVED | Need applicable official blank form or authoritative instructions for exact branch behavior and any additional field-specific limits. |

**Can proceed to drafting:** six file rows with their stated formats, applicability and original-unit ranges; portal-only live photo and category metadata as instructions. **Not approved for machine enforcement:** exact byte limits/boundaries, unspecified dimensions/DPI/page counts, and unconfirmed conditional triggers. No requirement profile is approved or activated as a result of this review.

#### Draft validation specification: JEE Main 2027 Session 1

**Status: draft specification only.** NTA JEE (Main) 2027, Session 1 (January), online application document preparation. This translates the approved evidence above into proposed Toolkit behavior; it does not approve a requirement profile. Implementation, acceptance testing, independent profile verification and activation remain pending. Not a specification for Session 2, exam day or admission verification.

| Requirement ID | Applicant-facing label and applicability | Format; source-stated range | Toolkit validation and applicant feedback | Ready ZIP inclusion rule | Reviewed source |
|---|---|---|---|---|---|
| `jee_scanned_photo` | Scanned passport-size photograph; required | JPG/JPEG; 10-200 kB | Check actual JPEG format. Ask the applicant to confirm the recent colour photo is clear, has a white background, and meets the bulletin's 80% face (including ears, no mask) guidance. Wrong type: "Choose a JPG or JPEG photograph." | One final JPEG for this slot, separate from live capture. | [Bulletin Step 2 item 1, printed p. 8](https://cdnbbsr.s3waas.gov.in/s3f8e59f4b2fe7c5705bf878bbd494ccdf/uploads/2026/10/202610241890224107.pdf#page=9); [Appendix VI, printed p. 82](https://cdnbbsr.s3waas.gov.in/s3f8e59f4b2fe7c5705bf878bbd494ccdf/uploads/2026/10/202610241890224107.pdf#page=83) |
| `jee_scanned_signature` | Scanned signature; required | JPG/JPEG; 10-100 kB | Check actual JPEG format; applicant confirms the signature is legible. Wrong type: "Choose a JPG or JPEG signature." | One final JPEG. | [Bulletin Step 2 item 2, printed p. 8](https://cdnbbsr.s3waas.gov.in/s3f8e59f4b2fe7c5705bf878bbd494ccdf/uploads/2026/10/202610241890224107.pdf#page=9); [Appendix VI](https://cdnbbsr.s3waas.gov.in/s3f8e59f4b2fe7c5705bf878bbd494ccdf/uploads/2026/10/202610241890224107.pdf#page=83) |
| `jee_class10_evidence` | Class 10 or equivalent certificate **or** marksheet; required | PDF; 50-300 kB | One slot. Accept either document; applicant confirms the chosen document is the right one and legible. Missing/wrong type: "Choose one PDF: your Class 10 or equivalent certificate or marksheet." Do not require both, merge them, or silently select between them. | Exactly one final PDF, whichever alternative the applicant chose. | [Bulletin Step 2 item 3, printed pp. 8-9](https://cdnbbsr.s3waas.gov.in/s3f8e59f4b2fe7c5705bf878bbd494ccdf/uploads/2026/10/202610241890224107.pdf#page=9); [Appendix VI](https://cdnbbsr.s3waas.gov.in/s3f8e59f4b2fe7c5705bf878bbd494ccdf/uploads/2026/10/202610241890224107.pdf#page=83) |
| `jee_disability_or_udid` | Disability certificate or UDID card; conditional for the applicable PwD/PwBD route | PDF; 50-300 kB | Ask whether this upload is required for the applicant's NTA route; if no UDID, use the applicable disability certificate in the proper format. Check actual PDF; applicant confirms type and legibility. If applicable and missing/wrong type: "Choose one PDF: your applicable disability certificate or UDID card." | One final PDF if applicable and eligible; never require both or include for Not applicable. | [Bulletin Step 2 item 4 and Note, printed p. 9](https://cdnbbsr.s3waas.gov.in/s3f8e59f4b2fe7c5705bf878bbd494ccdf/uploads/2026/10/202610241890224107.pdf#page=10); [FAQ Q26](https://cdnbbsr.s3waas.gov.in/s3f8e59f4b2fe7c5705bf878bbd494ccdf/uploads/2026/11/202611201718701424.pdf#page=5) |
| `jee_writing_limitation` | Certificate regarding physical limitation to write; conditional for the applicable accommodation route | PDF; 50-300 kB | Ask the applicant to check the NTA instructions for their accommodation; do not derive the answer from PwD/PwBD alone. Check actual PDF if applicable; applicant confirms type and legibility. If applicable and missing/wrong type: "Choose a PDF of your certificate regarding physical limitation to write." | One final PDF if applicable and eligible; omit for Not applicable. | [Bulletin Step 2 item 5, printed p. 9](https://cdnbbsr.s3waas.gov.in/s3f8e59f4b2fe7c5705bf878bbd494ccdf/uploads/2026/10/202610241890224107.pdf#page=10); [Chapter 4, sections 4.2-4.3](https://cdnbbsr.s3waas.gov.in/s3f8e59f4b2fe7c5705bf878bbd494ccdf/uploads/2026/10/202610241890224107.pdf#page=26) |
| `jee_non_indian_passport` | Non-Indian passport; conditional for foreign nationals including OCI | PDF; 50-300 kB | Ask the applicant to confirm the applicable NTA route; an NRI holding an Indian passport is not included by this rule. Check actual PDF if applicable; applicant confirms that it is the required passport and is legible. If applicable and missing/wrong type: "Choose a PDF scan of your non-Indian passport." | One final PDF if applicable and eligible; omit for Not applicable. | [Bulletin Step 2 item 6, printed p. 9](https://cdnbbsr.s3waas.gov.in/s3f8e59f4b2fe7c5705bf878bbd494ccdf/uploads/2026/10/202610241890224107.pdf#page=10); [FAQ Q5 and Q9](https://cdnbbsr.s3waas.gov.in/s3f8e59f4b2fe7c5705bf878bbd494ccdf/uploads/2026/11/202611201718701424.pdf#page=2) |

**Shared file checks and errors.** Check the exact final file selected for export in the browser, not its extension or reported MIME type alone. A readable, decodable JPEG or parseable PDF can earn **Format checked**, not an overall Pass. Empty or positively identified corrupt files: **Needs changes**, "This file could not be read. Choose a valid [JPG/JPEG or PDF] file." If the browser cannot establish the format or read the file reliably, say "The Toolkit couldn't verify this file. Check the official NTA instructions." Do not present a browser limitation as proof of NTA rejection. A valid-format file whose contents have not been confirmed stays pending; an applicant confirmation is not machine validation or proof of authenticity. Replacing a file or choosing another alternative clears its previous check and confirmation. Keep files and answers local to the preparation tab; do not collect personal certificate details or send files to the server.

**Conditional state.** Each conditional slot begins unanswered. Ask the applicant to select **Applies**, **Doesn't apply**, or **Not sure** based on the instructions for their exact NTA route, with the source linked. Applies makes the slot required. Doesn't apply records a skip with no ZIP entry, not a Pass, and does not delete any locally prepared file. Unanswered shows **Answer required**; Not sure shows **Check official instructions**. Both block full readiness. Do not automate uncertain portal branches or infer answers from nationality, disability status or another answer. Re-evaluate readiness when answers change.

**External NTA steps, not Toolkit files.**

- `jee_portal_live_photo` (required): "Take your live photograph on the official NTA application portal." This is separate from the scanned upload. The Toolkit does not open the camera, collect a photo, verify portal completion or add a file to the ZIP. An applicant may mark the step as done for checklist tracking only. [Bulletin Step 2 item 1 and Note, printed pp. 8-9](https://cdnbbsr.s3waas.gov.in/s3f8e59f4b2fe7c5705bf878bbd494ccdf/uploads/2026/10/202610241890224107.pdf#page=10); [FAQ Q24](https://cdnbbsr.s3waas.gov.in/s3f8e59f4b2fe7c5705bf878bbd494ccdf/uploads/2026/11/202611201718701424.pdf#page=4).
- `jee_portal_category_details` (conditional): "If claiming an applicable reservation category, enter your certificate number, issue date and issuing authority on the NTA portal, or the acknowledgement details if you applied and the certificate is pending." Show the portal instruction and track applicability/completion by applicant confirmation only. Do not request the certificate as a file, collect metadata values in the Toolkit, or add them to the ZIP. Later certificate production is outside this application-stage specification. [FAQ Q30, printed p. 6](https://cdnbbsr.s3waas.gov.in/s3f8e59f4b2fe7c5705bf878bbd494ccdf/uploads/2026/11/202611201718701424.pdf#page=6). This is distinct from the disability/UDID upload.

**Unresolved technical decisions and applicant readiness.** The Bulletin prints `kB`; the Appendix VI replica prints `KB` for the common upload fields. Preserve the Bulletin's stated range per row as guidance, with its original units. Exact byte conversion, inclusive/exclusive handling of both endpoints and any portal rounding are unresolved. Do not enter a machine `FILE_BYTES` value, calculate byte thresholds or emit size errors or size Pass until applicable NTA evidence resolves them. In particular, the architecture's internal `kB` unit definition is not evidence of how the NTA portal behaves. Show "NTA states [range]. The Toolkit cannot verify the exact file-size limit. Check the official NTA instructions." No automatic checks for pixel dimensions, DPI, PDF page count or unverified conditional portal behavior; do not invent defaults or change the printed units. Source gaps stay visible.

**Official byte-boundary follow-up (2026-12-05): UNRESOLVED.** [2027 Information Bulletin, Step 2, printed pp. 8-9](https://www.nta.gov.in/uploads/202610241890224107_99f99f3e0d.pdf#page=9) uses `kB` and describes ranges, but does not define the byte multiplier or say whether equality at either end is accepted. [Appendix VI, printed p. 82](https://www.nta.gov.in/uploads/202610241890224107_99f99f3e0d.pdf#page=83) shows `KB` minimum/maximum labels in an illustrative Session 1 upload screen, not the deployed validator or exact-byte test results. These labels do not establish decimal versus binary units, rounding, or endpoint inclusion. The [2027 NTA FAQ](https://www.nta.gov.in/uploads/JEE_MAIN_FAQ_c3b2bca212.pdf) and Session 1 notices/advisories linked from the [official document index](https://jeemain.nta.nic.in/documents/) did not supply that clarification. The [official Session 1 portal](https://examinationservices.nic.in/JeeMaink2027/root/Home.aspx?enc=Ei4cajBkK1gZSfgr53ImFVj34FesvYg1WX45sPjGXBr%2FRK0fiT9U+NCx0+00pns5) says registration is closed, requires an existing candidate to sign in to continue, and links back to the Bulletin; the public page exposes no upload validation rules. No login or test upload was attempted. Reopen only with a Session 1 NTA/NIC document or written clarification stating exact accepted byte limits and endpoint/rounding behavior for each applicable upload field. Until then, display the printed ranges as guidance, keep the required size checks unresolved, and do not enable size pass/fail or a ready ZIP.

Use **Format checked** for the limited local result, **Needs changes** for a confirmed file defect or failed applicant review, **Answer required** for unanswered decisions, and **Check official instructions** for unresolved constraints; no badge or text implying NTA acceptance. A required portal step not confirmed by the applicant is still pending, never a machine Pass. The ZIP rules above define future eligible contents, not permission to export a ready ZIP today: all applicable mandatory checks and required portal steps must be resolved and the exact pinned profile version must be confirmed active through the existing fresh-status gate before a ready ZIP can be offered. The unresolved stated size checks alone currently block a ready ZIP even when every format checks out. Existing standalone downloads may remain available, clearly separate from a ready package. Proposed wording, when readiness is eventually supportable: "Prepared against this Toolkit checklist. NTA makes the final decision on acceptance."

**Proposed acceptance criteria (not executed).**

1. Each of the six file slots shows its exact source link, format and original range. Test a valid matching file, a renamed wrong-format file, an empty/corrupt file and an unavailable decoder. Test file replacement and verify checks and confirmations reset.
2. Either one Class 10 alternative satisfies the document-choice requirement; neither does not. Selecting the other replaces the slot without including a second file. Test the disability/UDID alternatives separately and verify the no-UDID route never requires both.
3. Exercise all three conditional uploads independently with Applies, Doesn't apply, unanswered and Not sure. Test a foreign national including OCI versus an Indian-passport NRI, and confirm PwD/PwBD status alone does not decide the writing-limitation requirement.
4. The live photo and reservation details are never file inputs or ZIP entries (including pending-acknowledgement cases); confirmation must never be displayed as portal verification. Unconfirmed required steps block full readiness.
5. Byte counts at and around plausible decimal and binary endpoints produce no size pass or rejection. Missing dimensions, DPI, page-count limits and uncertain portal triggers do not generate invented checks. Format-only results never bypass mandatory size uncertainty or enable a ready ZIP, while standalone file copies remain available.
6. In a future isolated test with the mandatory evidence gaps resolved, inspect exact ZIP entries and selected bytes: one per eligible file slot, no inapplicable or portal rows. Replacement, withdrawal or unconfirmed version status must still block the ready ZIP without deleting local files. The test does not authorize activating JEE content.

#### Proposed implementation plan: JEE Main 2027 Session 1

**Planning only (2026-12-05).** The evidence review, draft rules and byte-boundary decision above remain the source of truth. No profile created, loaded, verified or activated; no changes to code, schema, credentials, feature flags or other exams. The plan below is not implementation authorization.

**Source trace and findings.**

- `frontend/src/App.tsx:132-138` switches the exam/category routes between the existing `frontend/src/pages/ExamDirectory.tsx` fallback and Model B. With the frontend flag on, `frontend/src/pages/ApplicantJourney.tsx` reads category, exam, exact scope and active version, then displays the pinned checklist. `frontend/src/pages/ApplicantSession.tsx` holds the files and answers in tab memory, and `frontend/src/modelB/api.ts` checks response shape, scope and status with uncached public GETs. Do not replace the nine-category directory or build a second JEE route. The Slice 2 route paragraph in docs/ARCHITECTURE.md still describes a legacy applicant list; the present App.tsx redirects those old paths. Plan against the current routing, without reconnecting legacy notifications.
- `backend/src/main/java/com/examtoolkit/requirementprofile/PublicProfileController.java` exposes `/api/public/exam-categories`, `/exam-categories/{categorySlug}/exams`, `/exam-catalog/{examSlug}/requirements`, `/requirement-profiles/{profileId}/active` and the pinned version status route under the same `/api/public` prefix. `PublicProfiles.java` projects an activated version only, with cited checks and approved public limitations; `ModelBAccess.java` guards database/runtime access. `ProfileSnapshots.java`, `ProfileWorkflow.java`, `ProfileAdminController.java` in that package and `backend/src/main/resources/db/modelb/V6__requirement_profiles.sql` are the existing authoring, independent review, admin activation and schema path. No new table or migration is expected for these rules.
- `backend/src/main/resources/application.yml:42-47` defaults Model B admin/public to off with empty catalog allowlists. `VITE_MODEL_B_PUBLIC_ENABLED` in `ApplicantSession.tsx` is a separate frontend opt-in, not an authorization bypass. Catalog eligibility, exact active version and healthy database gate are independent prerequisites. The recorded local 503 is not resolved by writing content; this plan did not retest runtime, change flags, or establish which gate caused it.
- `frontend/src/modelB/policy.ts:132-195,197-290` already validates a final local Blob, checks its MIME against the rule, evaluates mandatory checks, gates ZIP assembly and rechecks pinned status before download. `frontend/src/validation/validate.ts` provides underlying format detection/image validation. The current policy labels a mandatory unresolved row before missing-file or wrong-format feedback and does not confirm portal-only progress. Plan separate local feedback and portal states, not a second validation engine.

**A. Profile and evidence mapping.** Propose one profile on the existing JEE Main catalog identity, under category `jee`, cycle `2027`, session `session-1`, stage `online-application`; check and reuse the actual catalog slug and project-controlled scope keys before any authoring (no claim that this row already exists). Pin its exact profile/version. Proposed canonical keys: `photo` and `signature` (required, TOOLKIT, reuse Photo/Signature tools); `class10-evidence` (required, EXTERNAL_FILE); `disability-or-udid`, `writing-limitation` and `non-indian-passport` (conditional, EXTERNAL_FILE). The underscore IDs above are specification labels, not literal Model B keys; storage/API keys use lower-case hyphenated tokens and the current tool routing recognizes `photo`/`photograph` and `signature` in `PublicProfiles.java:269-280`. The four PDF rules may refer to standalone PDF preparation, not require generating a new document. Class 10 certificate or marksheet is one PDF slot and one document-type confirmation, no merge and no second ZIP entry. The disability certificate fallback and UDID are also one slot, not cumulative. Link official source locators to the requirement, applicability, instructions and relevant checks. Use separate `OFFICIAL_PORTAL` rows `live-photo` (required) and `category-details` (conditional): no upload control, file validation, ZIP entry, camera, or collection of the metadata values.

**B. File format and integrity.** Reuse the current machine `FORMAT` check with MIME list `image/jpeg` for the photo/signature (JPG/JPEG wording) and `application/pdf` for the four PDF slots. Reuse byte signature and decoder/parser checks, not filename alone; the parser's basic readability check is not an NTA PDF page-count rule. Scope any needed presentation changes: show missing file or confirmed wrong/corrupt format separately, even when size is unresolved; show "Format checked" only for a matching readable file; show inability to inspect separately from rejection. Keep applicant confirmations about document identity, appearance and legibility distinct. Check final selected/exported bytes; replacement clears validation and confirmations. Standalone defaults and generic file/resource limits are not official JEE limits.

**C. Size blocker and export.** For each applicable upload, encode a `MANDATORY` `UNRESOLVED` check with field `FILE_BYTES`, `value: null`, original `sourceValueText` and evidence links. Use a non-scope issue such as `AMBIGUOUS_CONSTRAINT`; genuine scope conflicts still block review. The existing snapshot review path requires a matching `DISCLOSE_UNRESOLVED` limitation for an unresolved check and explicit acknowledgement of its issue key at independent review; public projection should preserve the null and explanatory wording. This is a documented limitation, not reclassification as preferred, omission, or permission to set byte limits. Add a fixture to prove the projection and browser parser preserve it. The public API does not receive applicant files or decide client file acceptance; the server validates/protects the reviewed rule and its active version, and the client must maintain non-ready state in both render and ZIP action. `evaluateChecklist` must remain false for readiness while an applicable size check is unresolved; `buildReadyZip` rejects before creating an archive and a future eligible handoff still requires fresh `ACTIVE_UNCHANGED`. No size estimates, rounded size badges, size Pass/fail, or hidden replacement with a default. Allow partial local preparation and ordinary separate downloads clearly marked as not ready. A product decision to ship preparation-only, if later approved, does not turn the ready ZIP on.

**D. Conditional decisions and portal completion.** Ask a separate, sourced question for each of the three conditional files: whether the official application calls for disability/UDID evidence; whether the NTA directions call for the writing-limitation certificate for the applicant's accommodation; and whether they are on the foreign national route (including OCI, not an Indian-passport NRI). Base the answers only on the reviewed wording, do not infer applicant eligibility. The snapshot supports a single `EQ` condition per conditional rule and the frontend currently offers generic Yes/No or enumerated answers. Keep Applies/Doesn't apply as explicit true/false (true requires the file); leave Not sure unanswered for policy and visually distinct from Doesn't apply. Do not map Not sure to `OTHER_CONDITION_ANSWER`, because a nonmatching condition can mean Not applicable and incorrectly skip a rule. Apply the same principle to category-details applicability. Required portal steps currently never meet readiness in `policy.ts` and `ApplicantJourney.tsx` does not render portal confirmation; plan a narrowly reviewed, separate applicant-reported completion state, with no automatic Pass or eligible file, and no completion inferred from opening the portal. If that change is not approved or evidence is inadequate, leave the step pending and keep the current safeguard. Inapplicable or changed answers never delete prepared files; changing a route must invalidate stale confirmations.

**E. Applicant UI.** Reuse category -> exact exam/scope -> checklist. Keep the current unavailable/error or unverified/unsupported wording until a valid, explicitly eligible active profile is returned. On the checklist, group required files, conditional files and official portal steps; label the OR choice, source/range, local result and "Check official instructions" separately, with the no-ready-ZIP reason beside download actions. Keep clear loading, network/error and retry states, unverified/unsupported empty state, cancel/back without erasing prepared files, and ordinary copies even after withdrawal. Replacement requires explicit adoption and re-validation; status unknown must not imply readiness. No uploads to the Toolkit server, account data, applicant authentication or legacy-notification fallback.

**F. Proposed acceptance and tests (not run).**

| Level | Next test work and acceptance evidence |
|---|---|
| Unit | Extend `frontend/src/modelB/policy.test.ts`, `api.test.ts` and `backend/src/test/java/com/examtoolkit/requirementprofile/ProfileSnapshotsTest.java`: valid/renamed/corrupt/uninspectable JPG and PDF, one slot for either Class 10 choice and disability fallback, missing required file, independent condition outcomes, replaced files, zero guessed numeric thresholds at or around plausible bounds, rejected mis-encoded unresolved values and required disclosure. |
| Integration | Extend `backend/src/test/java/com/examtoolkit/ModelBPublicMySqlTest.java` with an isolated synthetic exact-scope round trip: draft/disabled/denied rows stay private, activated fixture projects mandatory null bounds, limitations and cited format checks, invalid shape fails closed, and status stays no-store across replacement/withdrawal/unavailability. Extend `frontend/src/pages/ApplicantJourney.test.tsx` and `ExamDirectory.test.tsx` for exact route, distinct form/size errors and three-way conditional UI; regress all nine category routes and existing tools. No real profile import. |
| End-to-end | In a separately authorized isolated environment, drive the existing browser/API route with synthetic files. Confirm a format-only JEE flow never produces a ready ZIP, portal steps never add ZIP files, retries work, and ordinary files stay downloadable. Positive ZIP and exact-entry tests use a separate synthetic fully resolved fixture; no fake JEE size evidence. Verify fail-closed status immediately before download and no applicant file request bodies. |
| Manual browser | On desktop and mobile, check keyboard and narrow layout, labels, exact scope and citations, all conditional answers, local error and loading/empty/retry states, cancel/back, ordinary downloads and no readiness claim. Verify tab-memory limits (refresh/close resets) and regression for independent tools and all categories. Record environment and browser/device actually exercised. |

**Approval gates (independent, open unless explicitly recorded).**

1. Human review of the validation specification; prior evidence review is not this sign-off.
2. Obtain authoritative exact byte thresholds and endpoint/rounding semantics, **or** record an explicit product decision for preparation-only with automatic size checks and ready ZIP still blocked. Unresolved portal applicability still cannot be automated.
3. Review this plan, scope keys, reviewed profile mapping and any narrow UI/policy changes.
4. Obtain explicit implementation authorization. No writes or flag changes under this task.
5. Pass and record automated, isolated integration and runtime/browser verification with synthetic data.
6. Obtain separate activation authorization and use the existing independent review and ADMIN workflow. Feature rollout/deployment remains separate.

**Estimated sequence, without dates:** review evidence/spec and identify catalog scope first; settle the size/readiness decision and review the plan next. After explicit implementation approval, prove snapshot/projection in synthetic fixtures, wire the narrow UI and validation changes, run automated and isolated browser acceptance, and only then seek separate activation authorization. The local public API gate and approved content are prerequisites to showing a real checklist, not reasons to weaken tests or reuse legacy notifications.

#### JEE Main Session 1 implementation handoff (2026-12-05)

**Ready for separate code and draft-content review, not for rollout or profile activation.** This slice implements preparation only for the planned `jee-main / 2027 / session-1 / online-application` scope on the existing Model B applicant route. `docs/jee-main-2027-session-1.draft.json` is an offline authoring draft, not an application resource, seed or live profile. It carries the approved six file slots and two portal-only steps. Actual catalog identity, authority-host binding and live profile remain unverified.

`frontend/src/modelB/jeeSessionOne.ts` and `frontend/src/pages/ApplicantJourney.tsx` reuse the Model B validator; show format feedback separately from mandatory unresolved sizes; distinguish Applies, Doesn't apply and Not sure; and retain ordinary local copies. The two portal steps have optional, tab-local self-reported progress only, not validation, upload or archive entries. No ZIP can be offered or generated through the ready action for this scope while sizes are unresolved. No guessed numeric settings, unsupported portal branch, API bypass, flags or runtime configuration changes.

**Executed locally:** `npm.cmd test -- --maxWorkers=2 --minWorkers=1` passed 117/117 across 12 suites, including six new JEE checks, after fixing one initial assertion for React's rendered apostrophe. `npm.cmd run build` passed (273 modules). `mvn.cmd -o "-Dtest=JeeSessionOneSnapshotTest,ProfileSnapshotsTest" test` passed 8/8 offline (one new JEE in-memory snapshot test plus seven existing). `git diff --check` passed; no-index whitespace checks also produced no warnings for the untracked implementation files. No real app/browser, live Model B API or database acceptance was run. The previously recorded API 503 was neither re-tested nor bypassed. No profile import or activation, DB write, staging, commit or deployment. Exact byte conversion, boundary inclusion and rounding remain unresolved.

### Exam-specific checklist rollout (2026-12-05)

Owner confirmed the same applicant workflow and checklist format across all nine launch categories, with requirements scoped to each exact exam, cycle, session and stage. Owner accepted the JEE draft content/layout for the website, including separate portal reminders for live photo and reservation certificate details. This is not independent profile verification or deployment approval. Keep the JEE exact byte conversion and conditional form evidence unresolved; no validation pass based on guesses.

#### Phase 1 — Exam Coverage and Requirements

- **Step 1 — Catalogue inventory: COMPLETE.** The catalogue remains 19 registered profiles across seven categories. NEET and Other Entrance have no usable registered profile; CLAT has an unwired draft, and JEE Advanced has no profile. Static and Model B catalogues are not equivalent. This is a document-preparation toolkit, not a government exam notification tracker; do not add exams based on new notifications.
- **Step 2 — Document requirement evidence review: COMPLETE as an evidence inventory, not as a claim that every requirement is verified.** All 19 registered profiles now have an exact-cycle official source record and a claim-level status below. Direct portal behavior, unpublished limits and unresolved interpretations remain marked as such.
- **Step 3 — Consolidation and review: COMPLETE.** The table is the consolidated record; it separates application uploads, conditional application uploads, portal-only actions and later-stage documents. A profile is not considered wholly verified because some claims are confirmed.
- **Phase 1 overall: OPEN.** Several published or candidate-facing requirements remain unsupported, unspecified or unresolved. Keep the rollout blocked until those claims are either confirmed from official evidence or removed from published checklists.

Evidence labels apply to individual claims, not whole profiles. **Officially confirmed** means the cited official source confirms only the stated claim. **Secondary-source supported** is not official confirmation and is not used to upgrade any claim below. **Conflicting official instructions** means retain the conflict and enforce neither value. **Not specified by the official notice** means the cited notice gives no value. **Not independently verified** means direct portal behavior or a source detail still needs verification. No missing value is inferred or converted.

| Category | Registered profile and exact scope | Official source, section and printed page | What the source confirms, status and remaining uncertainty |
|---|---|---|---|
| JEE | JEE Main 2027, Session 1, online application | [NTA Information Bulletin, Step 2 items 1-6, printed pp. 8-9](https://www.nta.gov.in/uploads/202610241890224107_99f99f3e0d.pdf#page=9); [Appendix VI, printed p. 82](https://www.nta.gov.in/uploads/202610241890224107_99f99f3e0d.pdf#page=83); [NTA FAQ, Q24, Q26 and Q30](https://www.nta.gov.in/uploads/JEE_MAIN_FAQ_c3b2bca212.pdf) | **Officially confirmed:** photo JPG/JPEG 10-200 KB; signature JPG/JPEG 10-100 KB; Class 10/equivalent certificate or marksheet PDF 50-300 KB; conditional disability/UDID, writing-limitation and non-Indian-passport PDFs 50-300 KB. Live photo is captured and reservation details are entered on the portal, not uploaded as files. **Not independently verified:** exact byte boundaries/unit interpretation, pixel dimensions and live portal acceptance. |
| SSC | SSC CGL 2026, online application | [Official notice, §§9.4-9.7, printed pp. 17-19](https://ssc.gov.in/api/attachment/uploads/masterData/NoticeBoards/Notice_of_adv_cgl_2026.pdf#page=18); [Annexure III, Part II application instructions, printed p. 70](https://ssc.gov.in/api/attachment/uploads/masterData/NoticeBoards/Notice_of_adv_cgl_2026.pdf#page=70) | **Officially confirmed:** live photo is captured during application; scanned signature is JPEG/JPG, 10-20 KB; applicable disability certificates are conditional application uploads. **Conflicting official instructions:** about 6 x 2 cm in the main instructions versus about 4 x 2 cm in Annexure III (not Annexure IV). Do not enforce either dimension. Disability-upload file settings and exact byte handling are not specified/verified. |
| SSC | SSC CHSL 2026, online application | [Official notice, §§9.4-9.7, printed pp. 11-12](https://ssc.gov.in/api/attachment/uploads/masterData/NoticeBoards/Notice_of_adv_chsl_2026.pdf#page=12); [Annexure IV, Part II, printed p. 53](https://ssc.gov.in/api/attachment/uploads/masterData/NoticeBoards/Notice_of_adv_chsl_2026.pdf#page=53) | **Officially confirmed:** live photo capture, JPEG/JPG signature and 10-20 KB range; applicable disability certificates are conditional application uploads. **Conflicting official instructions:** about 6 x 2 cm in para 9.6 versus about 4 x 2 cm in Annexure IV. Do not enforce either dimension. Disability-upload settings and exact byte handling are not specified/verified. |
| SSC | SSC Selection Post Phase XIV 2026, online application | [Official notice, §§9.1-9.3, printed pp. 10-11](https://ssc.gov.in/api/attachment/uploads/masterData/NoticeBoards/Notice_of_RHQ_2026_phase_xiv.pdf#page=11); [§§11.7-11.10, printed pp. 13-14](https://ssc.gov.in/api/attachment/uploads/masterData/NoticeBoards/Notice_of_RHQ_2026_phase_xiv.pdf#page=14); [Annexure V, Part B, printed pp. 51-53](https://ssc.gov.in/api/attachment/uploads/masterData/NoticeBoards/Notice_of_RHQ_2026_phase_xiv.pdf#page=51) | **Officially confirmed:** live photo, JPEG/JPG signature at 10-20 KB, and specified conditional scribe/disability certificates at application. **Conflicting official instructions:** about 6 x 2 cm in para 11.10 versus about 4 x 2 cm in Annexure V. Do not enforce either dimension. Certificate file limits and exact byte handling are not specified/verified. |
| SSC | SSC Stenographer Grade C & D 2026, online application | [Official notice, §§9.6-9.10, printed pp. 13-14](https://ssc.gov.in/api/attachment/uploads/masterData/NoticeBoards/Notice_of_adv_steno_2026.pdf#page=13); [Annexure IV, Part II, printed pp. 49-50](https://ssc.gov.in/api/attachment/uploads/masterData/NoticeBoards/Notice_of_adv_steno_2026.pdf#page=49) | **Officially confirmed:** live photo capture; JPEG/JPG signature at 10-20 KB; the main and later application instructions consistently say about 6 x 2 cm. Applicable disability documents are conditional application uploads. No dimension conflict found in the inspected instructions. Exact byte behavior and conditional-certificate file settings are not specified/verified. |
| SSC | SSC JE 2026, online application | [Official notice, §§9.1-9.3 and 10.4-10.7, printed pp. 12 and 15](https://ssc.gov.in/api/attachment/uploads/masterData/NoticeBoards/Notice_of_adv_je_2026.pdf#page=15); [Annexure IV, Part II, printed pp. 65-67](https://ssc.gov.in/api/attachment/uploads/masterData/NoticeBoards/Notice_of_adv_je_2026.pdf#page=65) | **Officially confirmed:** live photo capture; JPEG/JPG signature at 10-20 KB and about 6 x 2 cm, consistent in the inspected instructions; applicable disability documents are conditional application uploads. The earlier “not independently verified” status is superseded by this notice review. Exact byte behavior and conditional-certificate file settings are not specified/verified. |
| SSC | SSC Combined Hindi Translators 2026, online application | [Official notice, §§8.4-8.8, printed p. 12](https://ssc.gov.in/api/attachment/uploads/masterData/NoticeBoards/Notice_of_adv_CHT_2026.pdf#page=12); [Annexure IV, Part II, printed pp. 48-50](https://ssc.gov.in/api/attachment/uploads/masterData/NoticeBoards/Notice_of_adv_CHT_2026.pdf#page=48) | **Officially confirmed:** live photo capture, JPEG/JPG signature at 10-20 KB, and conditional disability documents at application. **Conflicting official instructions:** about 6 x 2 cm in para 8.7 versus about 4 x 2 cm in Annexure IV. Do not enforce either dimension. Certificate file settings and exact byte handling are not specified/verified. |
| SSC | SSC CPO 2026, online application | [Official notice, §§8.4-8.6, printed pp. 9-10](https://ssc.gov.in/api/attachment/uploads/masterData/NoticeBoards/Notice_of_adv_capf_2026.pdf#page=9); [para 23 item (k), printed pp. 31-32](https://ssc.gov.in/api/attachment/uploads/masterData/NoticeBoards/Notice_of_adv_capf_2026.pdf#page=31); [Annexure II, Part II, printed pp. 46-47](https://ssc.gov.in/api/attachment/uploads/masterData/NoticeBoards/Notice_of_adv_capf_2026.pdf#page=46) | **Officially confirmed:** live photo capture and JPEG/JPG signature at 10-20 KB. **Conflicting official instructions:** about 6 x 2 cm in para 8.6 and Annexure II versus about 4 x 2 cm in para 23 item (k). Do not enforce either dimension. No disability-certificate application upload is established by the inspected sources; do not infer one from later-stage instructions. |
| UPSC | CDS (I) 2027, online application | [Official notice, §2 (How to Apply), Notes 2-4 and §2.2, PDF pp. 2-3](https://www.upsc.gov.in/uploads/2026/09/Notif-CDSE-I-27-Engl-02122027.pdf#page=2); [later SSB/certificate instructions, §5(a) and Note 9, PDF pp. 12-13](https://www.upsc.gov.in/uploads/2026/09/Notif-CDSE-I-27-Engl-02122027.pdf#page=12) | **Officially confirmed:** CAF requires an uploaded photograph, a separate live photo capture, and one uploaded sheet with three black-ink signatures one below another. Photo-ID details are entered in URN; the ID is carried to the exam/SSB. Educational certificates are later-stage/SSB evidence, not ordinary CAF uploads. **Not specified by the notice / not independently verified:** portal file limits, dimensions and additional conditional upload fields. |
| UPSC | NDA & NA (I) 2027, online application | [Official notice, §2 (How to Apply), Notes 2-4, PDF pp. 2-3](https://upsc.gov.in/uploads/2026/09/Notif-NDANA-I-27-Engl-02122027.pdf#page=2); [certificate and photo-ID instructions, §5(a) and Note 9, PDF pp. 12-13](https://upsc.gov.in/uploads/2026/09/Notif-NDANA-I-27-Engl-02122027.pdf#page=12) | **Officially confirmed:** CAF requires an uploaded photograph, a separate live photo capture, and one uploaded sheet with three black-ink signatures one below another. Photo-ID details go in URN; carry the ID to the exam/SSB. Supporting certificates for age, education, category and fee-remission claims need not accompany the application; photo-ID details are a separate URN entry, not an uploaded ID file. Matriculation and 10+2 originals are required later at SSB. **Not specified by the notice / not independently verified:** portal file limits, dimensions and other conditional upload fields. The former certificate-conflict description is corrected. |
| Banking | IBPS PO/MT-XVI, 2026 cycle | [Official notification, Clause M item 3, printed p. 22](https://www.ibps.in/wp-content/uploads/Detailed-Notification_CRP-PO-XVI_Final_V1_30.06.2026.pdf#page=23); [Annexure III, printed pp. 36-39](https://www.ibps.in/wp-content/uploads/Detailed-Notification_CRP-PO-XVI_Final_V1_30.06.2026.pdf#page=37); [Clause J(ix), printed p. 16](https://www.ibps.in/wp-content/uploads/Detailed-Notification_CRP-PO-XVI_Final_V1_30.06.2026.pdf#page=17) | **Officially confirmed:** application uploads include photo, signature, thumb impression, handwritten declaration, Class 10/equivalent certificate and, if applicable, the Clause J(ix) writing-limitation certificate; live photo is a separate portal capture. Annexure III gives JPG/JPEG photo 20-50 KB (200 x 230 px preferred), signature 10-20 KB (140 x 60 px preferred), thumb 20-50 KB (240 x 240 px at 200 DPI preferred), declaration 50-100 KB (800 x 400 px at 200 DPI preferred), and PDF/A4/<=500 KB for Class 10 and the conditional certificate. **Not independently verified:** exact byte interpretation and live-portal acceptance. |
| Banking | IBPS Clerk, CRP CSA-XVI, 2026 cycle | [Official notification, Clause M item 3, printed pp. 24-25](https://www.ibps.in/wp-content/uploads/Notification_CRP_CSA_XVI-Final.pdf#page=27); [Annexure IV, printed pp. 52-55](https://www.ibps.in/wp-content/uploads/Notification_CRP_CSA_XVI-Final.pdf#page=55); [Clause K(ix), printed p. 21](https://www.ibps.in/wp-content/uploads/Notification_CRP_CSA_XVI-Final.pdf#page=24) | **Officially confirmed:** photo, signature, thumb, declaration and Class 10 certificate are application uploads; live photo is a separate portal capture; the Clause K(ix) certificate is conditional. Annexure IV specifies JPG/JPEG photo 20-50 KB (200 x 230 px preferred), signature 10-20 KB (140 x 60 px preferred), thumb 20-50 KB (240 x 240 px at 200 DPI preferred), declaration 50-100 KB (800 x 400 px at 200 DPI preferred), and PDF/A4/<=500 KB for Class 10 and the conditional certificate. **Not independently verified:** exact byte interpretation and live-portal acceptance. |
| Banking | IBPS RRB Officer, CRP RRBs-XV, 2026 cycle | [Official notification, Clause M item 3, printed p. 32](https://www.ibps.in/wp-content/uploads/CRP-RRBs-XV-notification_Revised.pdf#page=33); [Annexure III, printed pp. 56-58](https://www.ibps.in/wp-content/uploads/CRP-RRBs-XV-notification_Revised.pdf#page=57); [Clause J(ix)-(x), printed p. 25](https://www.ibps.in/wp-content/uploads/CRP-RRBs-XV-notification_Revised.pdf#page=26) | **Officially confirmed:** photo, signature, thumb, declaration and Class 10 certificate are application uploads; live photo is a separate portal capture; Clause J(ix) benchmark-disability and J(x) writing-limitation certificates are conditional uploads explicitly listed in Clause M/Annexure III. Annexure III specifies photo 20-50 KB (200 x 230 px preferred), signature 10-20 KB (140 x 60 px preferred), thumb 20-50 KB (240 x 240 px at 200 DPI preferred), declaration 50-100 KB (800 x 400 px at 200 DPI preferred), and PDF/A4/<=500 KB certificates. Interview originals are later-stage, not extra application files. **Not independently verified:** exact byte interpretation and portal acceptance. |
| Banking | IBPS RRB Office Assistant, CRP RRBs-XV, 2026 cycle | [Official notification, Clause M item 3, printed p. 32](https://www.ibps.in/wp-content/uploads/CRP-RRBs-XV-notification_Revised.pdf#page=33); [Annexure III, printed pp. 56-58](https://www.ibps.in/wp-content/uploads/CRP-RRBs-XV-notification_Revised.pdf#page=57); [Clause J(ix)-(x), printed p. 25](https://www.ibps.in/wp-content/uploads/CRP-RRBs-XV-notification_Revised.pdf#page=26) | **Officially confirmed:** the same common notification's photo, signature, thumb, declaration and Class 10 application uploads; separate live photo capture; conditional disability/UDID and writing-limitation uploads when applicable. The common Annexure III limits are photo 20-50 KB (200 x 230 px preferred), signature 10-20 KB (140 x 60 px preferred), thumb 20-50 KB (240 x 240 px at 200 DPI preferred), declaration 50-100 KB (800 x 400 px at 200 DPI preferred) and PDF/A4/<=500 KB certificates. Interview originals are later-stage. **Not independently verified:** exact byte interpretation and portal acceptance. |
| Banking | SBI PO 2026, online application | [Official SBI advertisement, para 13(b), printed p. 9](https://sbi.bank.in/documents/77530/57941/18062026_1_Detailed_Adv.2026.pdf/1f1a9532-8a2f-6e59-08a0-616d62a497b1#page=9); [Annexure II, printed p. 14](https://sbi.bank.in/documents/77530/57941/18062026_1_Detailed_Adv.2026.pdf/1f1a9532-8a2f-6e59-08a0-616d62a497b1#page=14) | **Officially confirmed:** scanned photo, signature, thumb impression and handwritten declaration plus separate live-photo capture. Annexure II gives JPG/JPEG photo 20-50 KB (200 x 230 px preferred), signature 10-20 KB (140 x 60 px preferred), thumb 20-50 KB (240 x 240 px at 200 DPI preferred), and declaration 50-100 KB (800 x 400 px at 200 DPI preferred). These dimensions are preferred, not mandatory. **Not independently verified:** portal acceptance and exact byte interpretation; later interview documents are not application uploads. |
| Banking | SBI Clerk (Junior Associates) 2026, online application | [Official SBI Junior Associate FAQ](https://sbi.bank.in/web/careers/junior-associate); [official 2026 detailed advertisement, Annexure II, printed pp. 13-14](https://sbi.bank.in/documents/77530/57941334/21082026_JA+2026+-+Detailed+Ad+-+Hindi.pdf/935be45b-8796-77d0-0701-eecc6ba02abe#page=13) | **Officially confirmed by FAQ only:** photo 20-50 KB, preferred 200 x 230 px; signature 10-20 KB, preferred 140 x 60 px. The detailed advertisement separately confirms live-photo capture, JPG/JPEG image handling, thumb 20-50 KB (240 x 240 px at 200 DPI preferred) and handwritten declaration 50-100 KB (800 x 400 px at 200 DPI preferred). These are required application images; no additional certificate upload is established. Do not attribute thumb/declaration limits to the FAQ. The inspected detailed PDF is the official Hindi edition; its English edition was not independently rechecked. **Not independently verified:** exact byte interpretation and portal acceptance. |
| Railways | RRB ALP, CEN 01/2026, online application | [Official detailed CEN, para 13.4, printed p. 16](https://www.rrbcdg.gov.in/uploads/2026/01-ALP/012026ALP-CEN.pdf#page=16); [paras 13.5.1-13.5.2, printed p. 17](https://www.rrbcdg.gov.in/uploads/2026/01-ALP/012026ALP-CEN.pdf#page=17); [Annexure IX photo-mismatch branch](https://www.rrbcdg.gov.in/uploads/2026/01-ALP/012026ALP-CEN.pdf) | **Officially confirmed:** live photo is captured on the RRB portal; if photo matching fails, the portal-generated Annexure IX is a conditional identity proof, not a universal upload. Signature is JPG/JPEG, 30-49 KB, minimum 140 x 60 px and minimum 100 DPI. The SC/ST free-travel certificate is conditional and PDF “less than 400 KB”; preserve the strict wording, without a byte conversion or inclusive boundary. **Not independently verified:** exact byte interpretation and portal acceptance. |
| Other Government Exams | DSSSB Advertisement 06/2026, JE/MTS application | [Official advertisement, §2, printed p. 12](https://dsssb.delhi.gov.in/sites/default/files/DSSSB/circulars-orders/final_advt_06_2026_j_e_electrical_mts_1.pdf#page=12); [§9(viii), printed pp. 20-21](https://dsssb.delhi.gov.in/sites/default/files/DSSSB/circulars-orders/final_advt_06_2026_j_e_electrical_mts_1.pdf#page=21); [Annexure II items 3 and 12-13, printed p. 26](https://dsssb.delhi.gov.in/sites/default/files/DSSSB/circulars-orders/final_advt_06_2026_j_e_electrical_mts_1.pdf#page=27) | **Officially confirmed:** shared photo/signature instructions apply to the two post-code applications, but the notice gives no photo/signature format, file size, pixel dimensions or DPI. A photo-ID JPG/JPEG with printed 15-60 KB limits is conditional OARS registration evidence for a new registrant using a non-Aadhaar ID, not a universal post application upload. The passport pixel pair is printed without a separator. **Not specified by the notice / not independently verified:** current JE/MTS portal upload limits and exact ID byte interpretation. Later e-dossier proofs are not application uploads. |
| State PSC | APPSC Group-I 2026, Notification 07/2026, online application | [Official Notification 07/2026, Annexure III A.4, D.4 and D.9(b)](https://psc.ap.gov.in/Documents/NotificationDocuments/Group_I_07_2026.pdf) | **Officially confirmed:** own scanned photo and signature must be JPG; a disability-percentage certificate is a conditional upload only for a scribe request. The notice gives no photo/signature sizes or dimensions and no format/size for the scribe certificate. Other eligibility certificates are for later verification, not general application uploads. **Not independently verified:** printed page number for these clauses was not captured in the source record; no missing value is inferred. |

**Remaining Phase 1 blockers:** (1) resolve or explicitly exclude every unsupported published claim before enabling a checklist: portal-side byte interpretation and acceptance for JEE, UPSC, IBPS, SBI, SSC and RRB; (2) retain, without choosing a dimension, the official signature conflicts in SSC CGL, CHSL, Selection Post Phase XIV, Combined Hindi Translators and CPO; (3) obtain or record official portal evidence for UPSC upload limits, DSSSB photo/signature controls and other portal-only fields; (4) keep APPSC photo/signature dimensions and scribe-certificate file settings unspecified; (5) verify the SBI Clerk English advertisement edition if it is needed for publication; and (6) add the APPSC printed-page locator when independently extracted. The 19-profile catalogue remains unchanged; NEET, Other Entrance, CLAT and JEE Advanced remain outside this authorized scope.

| Category | Exact starting scope or official lead | Evidence status |
|---|---|---|
| JEE | JEE Main 2027 Session 1, online application; [reviewed draft and specification](#jee-main-2027-session-1-evidence-pilot-2026-12-05) | Only structured exam-specific implementation draft in this repository: six file slots, two portal steps, three conditional files; published formats supported. Exact byte conversion, endpoint behavior and rounding unresolved; no imported/active profile or ready ZIP shown. |
| NEET | [NEET UG NTA portal](https://neet.nta.nic.in/) | No 2027 application bulletin located. 2026 bulletin is historical only; checklist and photo/signature/finger scans differ from JEE. Its finger/thumb size ranges disagree (10–200 kb vs 50–300 kb); do not enforce either. |
| SSC | [CGL 2026 notice](https://ssc.gov.in/api/attachment/uploads/masterData/NoticeBoards/Notice_of_adv_cgl_2026.pdf#page=18), online application | Source-reviewed draft: live photo, scanned signature, PwD(VH) thumb-impression alternative and conditional disability certificate. Signature `10 to 20 KB` is printed consistently, but `6.0 x 2.0 cm` (pp. 18/52) conflicts with `4.0 x 2.0 cm` (p. 71). No automatic size or dimension rule. See the evidence below. |
| UPSC | [CDS I 2027, notice 04/2027](https://www.upsc.gov.in/uploads/2026/09/Notif-CDSE-I-27-Engl-02122027.pdf#page=12) | Partial source-backed draft: CAF photo/signature uploads and live capture; one photo ID's details in Universal Registration. Exact upload specs and conditional supporting documents not verified; older portal guides not used. |
| Banking | [IBPS CRP CSA-XVI](https://www.ibps.in/index.php/clerical-cadre-xvi/), 2026 online application for 2027–28 vacancies | Source-reviewed draft: five standard uploads (photo, signature, thumb impression, declaration, Class 10/equivalent certificate), separate portal live photo, and one conditional Clause K(ix) certificate. September corrigendum changes vacancy Annexure I only; exact byte thresholds and portal behavior not verified. |
| Railways | [RRB NTPC Undergraduate CEN 07/2025, online application, §§14.4–14.5.2](https://www.rrbcdg.gov.in/uploads/2025/07-NTPCUG/072025NTPCUG-CEN.pdf#page=22) | Historical, source-backed draft: live photo is portal-only; no pre-existing photo upload. Required JPG/JPEG signature: 30–49 KB, minimum 140 px width × 60 px height; minimum 100 DPI is a scan instruction, not verified by the browser. SC/ST certificate PDF under 400 KB only if requesting free rail travel. Exact KB conversion and signature endpoint inclusion unverified. [Corrigendum 1](https://www.rrbcdg.gov.in/uploads/2025/07-NTPCUG/072025NTPCUG-Corrigendum1.pdf#page=1) moved the application close to 4 Dec 2025 and changed timelines, not upload specs. No carry-over or activation. [ALP CEN 01/2026](https://www.rrbcdg.gov.in/2026-01-alp.php) is a separate 2026 source-reviewed draft (see below), not a substitute for other CENs. RRB CEN 09/2026 (Isolated Categories) is a separate mirror-based draft below; direct official PDF verification is still pending. |
| State PSC | [TNPSC Departmental Examinations, Dec 2026, Notification 13/2026 / Advt 749](https://www.tnpsc.gov.in/Document/Department/English/1.%20Notification_ENGLISH_Dec26.pdf#page=2), online application and preceding departmental OTR | Source-reviewed draft: two required JPG/JPEG uploads, photo `165 x 125 pixels`, `30 kb` to `40 kb`; signature `80 x 125 pixels`, `20 kb` to `30 kb`. Conditional portal declarations and later-stage proofs reviewed below. Axes, exact byte thresholds and file acceptance still unverified; independent approval pending. |
| Other Government Exams | [DSSSB Combined Examinations 06/2026](https://dsssb.delhi.gov.in/sites/default/files/DSSSB/circulars-orders/final_advt_06_2026_j_e_electrical_mts_1.pdf#page=1), JE 809/26 and MTS 810/26 (including Aaya and General Duty) | Source-reviewed draft, separated by post and stage. Both post codes use the advertisement's photo/signature instructions and a conditional photo ID scan only for new OARS registration without Aadhaar as ID. JE qualification and experience vary by department; MTS generally requires matriculation/equivalent with a DUSIB ITI alternative. Eligibility proofs and preferences belong to the later e-dossier. Current photo/signature file specs and exact dossier fields are unresolved. |
| Other Entrance Exams | [CTET September 2026 bulletin](https://ctet.nic.in/document/ctet-sept-2026-information-bulletin/), 22nd edition, online application | Source-reviewed draft: only two established universal JPG/JPEG uploads: photo `10 to 100 KB`, `3.5 cm (width) x 4.5 cm (height)`; signature `3 KB to 30 KB`, `3.5 cm (length) x 1.5 cm (height)`. Exact bytes and digital dimension checks unresolved. Later notices moved the exam to 12–13 December without changing the upload rules. |

**Railways evidence check: RRB Assistant Loco Pilot CEN 01/2026 (6 Dec 2026).** Separate online application scope; the [official cycle index](https://www.rrbcdg.gov.in/2026-01-alp.php) lists applications from 15 May to 14 June 2026, the detailed notice and the FAQ. It is not a current application opening. No transfer to NTPC, Station Master or another CEN.

- [Detailed notice, sections 13.3-13.5, pp. 17-19](https://www.rrbcdg.gov.in/uploads/2026/01-ALP/012026ALP-CEN.pdf#page=17): live photo is captured on the portal, not a pre-existing upload or ZIP file. Under section 13.4, only when the photo fails the match, confirm the declarations and obtain the portal-generated Annexure IX, get a Class-I Gazetted Officer's signature, and submit the official form as proof of identity. [FAQ Q46-47, p. 5](https://www.rrbcdg.gov.in/uploads/2026/01-ALP/012026ALP-Application_FAQs.pdf#page=5) corroborates the mismatch branch; its file format/size are not established.
- Section 13.5.1: required clear running-hand signature in black ink on white, JPG/JPEG, 30-49 KB, minimum 140 px width by 60 px height. The 100 DPI scan instruction and 35 x 20 mm scan box are preparation directions, not separate digital output checks. Exact byte conversion, rounding and endpoint acceptance are unverified.
- Section 13.5.2: valid legible SC/ST certificate as PDF under 400 KB only for applicants requesting free rail travel. Exact byte conversion is unverified. Section 13.2 identity verification and section 13.3(j) medical self-declaration are portal steps. The generated medical report is signed by the required practitioners and produced at CBAT, not an initial upload. Sections 12.4 and 18 cover later document verification; do not include those materials in the initial ZIP.

**Status:** source-reviewed draft only; independent approval pending. No profile implementation, import or activation.

**Railways evidence check: RRB CEN 09/2026, Isolated Categories (6 Dec 2026).** Draft only; not independently verified, approved, active or ready for import. Keep this cycle separate from NTPC UG 07/2025, ALP 01/2026 and Station Master 08/2026.

**Source integrity:** [Unified official RRB site](https://rrb.indianrailways.gov.in/) and [official RRB-hosted detailed English PDF lead](https://rrb.indianrailways.gov.in/-/image/1793876199488CEN_09-2026_English_Version_05_11_2026_%2816-23-PM%29.pdf/examsDocuments); the official PDF could not be fetched directly in earlier research. The following are provisional readings of the [third-party mirror of the detailed CEN](https://files.govtjobsalert.in/2026/11/rrb-isolated-categories-recruitment-2026-cen-09-2026-revised-detailed-notification-faqs-out-notification-2.pdf) and [third-party mirror of the cycle FAQ](https://modelexam.in/government-exams/pdf/FAQs_Isolated_CategoriesCEN_09_2026_English.pdf), not confirmation that these match the current RRB-hosted originals or subsequent amendments.

- **Application uploads:** The [mirrored CEN, section 14.5.1, pp. 22-23](https://files.govtjobsalert.in/2026/11/rrb-isolated-categories-recruitment-2026-cen-09-2026-revised-detailed-notification-faqs-out-notification-2.pdf#page=22) describes the applicant's running-hand signature in black ink on white, JPG/JPEG, stated 30-49 KB and minimum 140 px width by 60 px height. It gives a minimum 100 DPI scan instruction and a 35 x 20 mm scan box; do not treat that box as a digital output dimension.
- **Live application portal actions:** The [mirrored CEN, section 14.4, p. 22](https://files.govtjobsalert.in/2026/11/rrb-isolated-categories-recruitment-2026-cen-09-2026-revised-detailed-notification-faqs-out-notification-2.pdf#page=22) describes live photo capture through the [official application portal](https://www.rrbapply.gov.in/), not a pre-existing photograph upload or ZIP file. Account/identity verification, completing the form and submission also belong to the portal; live portal behavior was not tested.
- **Conditional requirements:** The [mirrored CEN, sections 14.4 and 14.5.1-14.5.2, pp. 22-23](https://files.govtjobsalert.in/2026/11/rrb-isolated-categories-recruitment-2026-cen-09-2026-revised-detailed-notification-faqs-out-notification-2.pdf#page=22) describes portal-generated Annexure VIII, signed by a Gazetted Officer, only for a photo/ID mismatch; a fingerprint alternative only for eligible PwBD applicants unable to sign; and a legible, current SC/ST certificate PDF under 400 KB only if requesting free train travel. The [scribe provisions, section 14.6, pp. 24-25](https://files.govtjobsalert.in/2026/11/rrb-isolated-categories-recruitment-2026-cen-09-2026-revised-detailed-notification-faqs-out-notification-2.pdf#page=24) distinguish portal selection and scribe registration from applicable annexures presented at the exam and DV. None of these is a universal upload.
- **Later-stage Document Verification (DV) / medical:** The [mirrored CEN, sections 13.3 and 20, and Annexure A](https://files.govtjobsalert.in/2026/11/rrb-isolated-categories-recruitment-2026-cen-09-2026-revised-detailed-notification-faqs-out-notification-2.pdf#page=27) distinguishes later originals for eligibility claims (age, education and applicable category or service proofs), address proof under section 14.5.3, and post-specific Railway medical fitness. Use the exact post and DV call for the document list and medical standard. Do not include these proofs in the initial ZIP.

**Unresolved:** No authoritative byte conversion, rounding or endpoint behavior for 30-49 KB; exact byte interpretation of under 400 KB, separate file limits for the permitted fingerprint and Annexure VIII uploads, live-screen enforcement and the effect of any superseding notices remain unverified. Do not implement validation from these mirror-only readings or carry limits forward from other cycles.

**Banking evidence check: IBPS CRP CSA-XVI (2026-12-05).** Exact scope: Customer Service Associate, cycle XVI, online application dated 1 August 2026 for vacancies of 2027–28. [IBPS's cycle index](https://www.ibps.in/index.php/clerical-cadre-xvi/) supplies the detailed notice and initial window notice. [29 September 2026 corrigendum](https://www.ibps.in/wp-content/uploads/Corrigendum-CRP-CSA_XVI_29.09.2026.pdf) updates Annexure I vacancies and leaves other terms unchanged. No upload-rule amendment was found in the official cycle records checked. No CSA-XV or calendar rules used. **Source-reviewed draft; not independently approved, implemented, imported or active.**

| Requirement and applicability | Source-backed preparation / handling | Official source (printed page; link opens PDF page) |
|---|---|---|
| Scanned photograph (required) | JPG/JPEG; recent recognizable colour passport-style photo, light preferably white background. Official physical description `4.5cm × 3.5cm`; `200 x 230 pixels` preferred, not mandatory. Printed `20kb–50 kb`, not more than 50 kb. Local preparation file for the IBPS upload slot. | [Annexure IV, p. 52](https://www.ibps.in/wp-content/uploads/Notification_CRP_CSA_XVI-Final.pdf#page=55) and [scanning instructions, pp. 54–55](https://www.ibps.in/wp-content/uploads/Notification_CRP_CSA_XVI-Final.pdf#page=57) |
| Scanned signature (required) | JPG/JPEG; candidate signs on white paper with black ink, legible and not all capitals. `140 x 60 pixels` preferred. Printed `10kb – 20kb`, not more than 20kb. Local preparation file. | [Annexure IV, pp. 53–54](https://www.ibps.in/wp-content/uploads/Notification_CRP_CSA_XVI-Final.pdf#page=56) |
| Thumb impression (required, with specified fallback) | Prefer left thumb; black or blue ink on white paper. JPG/JPEG; `20 KB – 50 KB`; `240 x 240 pixels` at `200 DPI` preferred; the printed approximation is `3 cm × 3 cm (Width × Height)`. If the left thumb is missing, use right thumb; then first available finger beginning at the left forefinger, then right forefinger; if no fingers, left toe. Identify the substituted finger, hand or toe in the uploaded document as instructed. One slot, not additional impression files. | [Annexure IV, p. 53](https://www.ibps.in/wp-content/uploads/Notification_CRP_CSA_XVI-Final.pdf#page=56) |
| Handwritten declaration (required; accessibility exception) | JPG/JPEG; candidate follows IBPS's exact declaration text in their own handwriting in English, black ink on white paper, not all capitals. `50 KB – 100 KB`; `800 x 400 pixels` at `200 DPI` preferred, printed `10 cm × 5 cm (Width × Height)`. For someone who cannot write, IBPS permits typed text and explicitly mentions a left thumb impression below it if the candidate also cannot sign; do not infer other accommodations or automate acceptance of a typed-only copy. The Toolkit can guide preparation, not manufacture handwriting or attest truth. | [General Instructions (23), p. 30](https://www.ibps.in/wp-content/uploads/Notification_CRP_CSA_XVI-Final.pdf#page=33); [Annexure IV, pp. 53–54](https://www.ibps.in/wp-content/uploads/Notification_CRP_CSA_XVI-Final.pdf#page=56) |
| SSC/SSLC/10th Standard or Equivalent Certificate (required) | One certificate/equivalent slot, PDF, A4, clear and readable, not exceeding `500 KB`. This is specifically a school-level certificate, not a general graduation-certificate upload and not automatically a marksheet substitute. No page-count rule established. | [How to Apply, item (3), pp. 24–25](https://www.ibps.in/wp-content/uploads/Notification_CRP_CSA_XVI-Final.pdf#page=27); [Annexure IV, pp. 54–55](https://www.ibps.in/wp-content/uploads/Notification_CRP_CSA_XVI-Final.pdf#page=57) |
| Clause K(ix) / Appendix I medical certificate (conditional) | For a person covered under Section 2(s) but not Section 2(r) of the RPwD Act, with less than 40% disability and difficulty writing, for whom a scribe is essential. Obtain Appendix I certificate from the competent authority of a government health institution. Clear/readable PDF, A4, not exceeding `500 KB`; no page count established. Upload where applicable; separate exam-time production under the applicable scribe rules. Not a blanket PwBD/UDID, caste, income or other certificate-upload slot. | [Clause K(ix), p. 21](https://www.ibps.in/wp-content/uploads/Notification_CRP_CSA_XVI-Final.pdf#page=24); [scribe rules, p. 8](https://www.ibps.in/wp-content/uploads/Notification_CRP_CSA_XVI-Final.pdf#page=11); [Annexure IV, pp. 54–55](https://www.ibps.in/wp-content/uploads/Notification_CRP_CSA_XVI-Final.pdf#page=57) |
| Live photograph (required; separate from scanned photograph) | Capture on IBPS registration via webcam or phone/QR. IBPS handles the resulting upload. Portal-only; no Toolkit camera capture, file slot or ZIP entry. Scanned photo specifications are not assigned to this action. | [How to Apply, item (3), pp. 24–25](https://www.ibps.in/wp-content/uploads/Notification_CRP_CSA_XVI-Final.pdf#page=27); [Annexure IV, pp. 52–53](https://www.ibps.in/wp-content/uploads/Notification_CRP_CSA_XVI-Final.pdf#page=55) |
| Optional DigiLocker access and application declarations | Voluntary access to specified identity and educational credentials, not a mandatory Toolkit upload or proven substitute for the Class 10 slot. Applicant enters graduation and other eligibility details in the form. | [How to Apply, item (6), p. 25](https://www.ibps.in/wp-content/uploads/Notification_CRP_CSA_XVI-Final.pdf#page=28); [Eligibility B.IV, pp. 10–11](https://www.ibps.in/wp-content/uploads/Notification_CRP_CSA_XVI-Final.pdf#page=13) |
| Exam admission and later bank verification | Exam call letters, identity proof/original plus copy, and matching photographs follow exam-stage instructions. Graduation marksheets/certificate, DOB and identity, plus applicable language-study proof, category/EWS/PwBD/ESM/DESM, NOC, age-relaxation and other evidence are produced for joining/document verification as applicable. Local-language proof may exempt from LLPT. These are not extra universal application uploads, and this notice places verification at joining with the allottee bank, not a generic interview stage. | [H. LLPT, p. 17](https://www.ibps.in/wp-content/uploads/Notification_CRP_CSA_XVI-Final.pdf#page=20); [K. joining/document verification, pp. 20–22](https://www.ibps.in/wp-content/uploads/Notification_CRP_CSA_XVI-Final.pdf#page=23); [L. exam identification, pp. 22–24](https://www.ibps.in/wp-content/uploads/Notification_CRP_CSA_XVI-Final.pdf#page=25) |

**Validation limitations:** Keep literal `kb` and `KB` spellings. The notice explicitly caps the two image files at their stated maxima and says the PDFs must not exceed `500 KB`, but no authoritative byte multiplier, exact lower-bound inclusivity, rounding, or actual portal equivalence was established. A4 is documented for PDF, not a page count. Preferred image measurements are guidance. The general minimum scanner setting of 200 dpi is scan-process guidance, not evidence that the Toolkit can measure the effective scan resolution, a guaranteed uploaded-file DPI requirement, or permission to enforce the preferred pixel counts. Do not bind unlabeled pixel axes, infer DPI from dimensions, or machine-approve authorship, clarity, signature content, or the applicant's medical eligibility. Scoped PDF and image formats are established; automated numeric/complete readiness remains open. No candidate login or upload test.

**Coverage / next:** Five standard files, one conditional certificate, and the separate live photo are documented for this cycle. Keep the rollout gate open pending independent review and verified portal limits. Next recommended review: **CTET September 2026** (Other Entrance Exams), whose official bulletin is already linked in the rollout and has not yet been reviewed here.

**State PSC evidence check (2026-12-05):** Departmental Examinations, December 2026 only, Notification 13/2026 / Advertisement 749 (25 November 2026). [TNPSC's December 2026 listing](https://tnpsc.gov.in/english/DNotification.aspx) links the notification and Annexure I; no upload-spec amendment was located. **Source-reviewed draft; application-document coverage confirmed in the public notice, but not complete for automated validation or profile approval.** No general TNPSC or other-cycle rules carried over.

| Requirement | Who / stage | Official evidence and Toolkit treatment |
|---|---|---|
| Recent passport-size photograph | All online applicants; prepare before departmental OTR and upload to the official application | JPG/JPEG; printed `165 x 125 pixels` and `30 kb` to `40 kb`. Clear, no more than three months old, blue or white background; selfies and Polaroids are not accepted. Candidate can use a previously scanned compliant image; no live-capture requirement established. Local preparation slot, with recency, background and clarity as applicant checks. [Notification General Information 7–9, pp. 2–3](https://www.tnpsc.gov.in/Document/Department/English/1.%20Notification_ENGLISH_Dec26.pdf#page=2) · [Annexure I IV.4–7, pp. 2–3](https://www.tnpsc.gov.in/Document/Department/English/5.%20ANNEXURE%20-%201%20-%20Instructions%20to%20candidates%20-%20Dec26.pdf#page=2) · [IV.16, p. 6](https://www.tnpsc.gov.in/Document/Department/English/5.%20ANNEXURE%20-%201%20-%20Instructions%20to%20candidates%20-%20Dec26.pdf#page=6) |
| Scanned signature | All online applicants; prepare before OTR and upload to the official application | JPG/JPEG; printed `80 x 125 pixels` and `20 kb` to `30 kb`; reasonably clear. Local preparation slot; do not infer ink colour or a fixed DPI. [Notification General Information 7–9, pp. 2–3](https://www.tnpsc.gov.in/Document/Department/English/1.%20Notification_ENGLISH_Dec26.pdf#page=2) · [Annexure I IV.4–7](https://www.tnpsc.gov.in/Document/Department/English/5.%20ANNEXURE%20-%201%20-%20Instructions%20to%20candidates%20-%20Dec26.pdf#page=2) · [IV.16, p. 6](https://www.tnpsc.gov.in/Document/Department/English/5.%20ANNEXURE%20-%201%20-%20Instructions%20to%20candidates%20-%20Dec26.pdf#page=6) |
| Departmental OTR/dashboard, Aadhaar link, email and mobile | All; before application | Official portal steps, not Toolkit file uploads. TNPSC requires Aadhaar linked to departmental OTR and an active email/mobile; the separate application follows OTR. No Aadhaar file upload or verification by the Toolkit is established. [Notification p. 1](https://www.tnpsc.gov.in/Document/Department/English/1.%20Notification_ENGLISH_Dec26.pdf#page=1) · [Annexure I IV.2, 8–10, pp. 2–4](https://www.tnpsc.gov.in/Document/Department/English/5.%20ANNEXURE%20-%201%20-%20Instructions%20to%20candidates%20-%20Dec26.pdf#page=2) · [Official OTR entry](https://apply.tnpscexams.in/public/dept-exam-otr?app_id=UElZMDAwMDAwMQ%3D%3D) |
| Application details and retained copy | All submit the exam application; employee number and working details are for government employees; language-test fields apply to applicants selecting those tests | Official portal fields and declaration, not uploads of employment evidence. Retain the downloaded application. [Notification General Information 3, 5, p. 2](https://www.tnpsc.gov.in/Document/Department/English/1.%20Notification_ENGLISH_Dec26.pdf#page=2) · [Annexure I IV.14–16, pp. 5–6](https://www.tnpsc.gov.in/Document/Department/English/5.%20ANNEXURE%20-%201%20-%20Instructions%20to%20candidates%20-%20Dec26.pdf#page=5) |
| Disability declaration and proof | Candidates with disabilities; declaration during application, proof at the examination hall | Declare disability in the TNPSC form and produce the relevant evidence at the venue. No general disability certificate upload or image/PDF limits established for the online application. [Notification General Information 10, p. 3](https://www.tnpsc.gov.in/Document/Department/English/1.%20Notification_ENGLISH_Dec26.pdf#page=3) · [Annexure I XII(i), p. 17](https://www.tnpsc.gov.in/Document/Department/English/5.%20ANNEXURE%20-%201%20-%20Instructions%20to%20candidates%20-%20Dec26.pdf#page=17) |
| Certificate of physical limitation to write | Other benchmark-disability categories requesting a scribe, as specified by TNPSC; different branch for blindness, both-arms-affected locomotor disability, or cerebral palsy | Use Appendix I as applicable with certification from the specified government health authority. The named categories can request a scribe under the separate rule; do not require this certificate of everyone. Treat as evidence to produce for the accommodation, not a verified application upload. Scribe dictation acknowledgment is an exam-stage signature/thumb impression, not an alternate online signature file. [Notification General Information 11 and Appendix I, pp. 3 and 5](https://www.tnpsc.gov.in/Document/Department/English/1.%20Notification_ENGLISH_Dec26.pdf#page=3) · [Annexure I XII(ii), (iv)–(v), pp. 17–18](https://www.tnpsc.gov.in/Document/Department/English/5.%20ANNEXURE%20-%201%20-%20Instructions%20to%20candidates%20-%20Dec26.pdf#page=17) |
| Head-of-Department eligibility certificate | Only applicable candidates taking the General Educational Test (S.S.L.C. Standard) | Obtain the attested official form and hand it to the invigilator on exam day. Not a general application upload; use the official class/issuing-authority table and form. [Annexure I X, pp. 13–15](https://www.tnpsc.gov.in/Document/Department/English/5.%20ANNEXURE%20-%201%20-%20Instructions%20to%20candidates%20-%20Dec26.pdf#page=13) |
| Language-test documents | Relevant language-test candidates only | For the applicable Second Class language route, submit a copy of SSLC mark list or transfer certificate at viva voce. Applicants for the specified II / II Class Part-D or III Class tests (codes 019, 201–207) must separately send the downloaded application to TNPSC's office. The specified Third Class applicants state employment details in the application. No blanket uploads or file constraints established. [Annexure I XI(i), (ii), (iv), pp. 16–17](https://www.tnpsc.gov.in/Document/Department/English/5.%20ANNEXURE%20-%201%20-%20Instructions%20to%20candidates%20-%20Dec26.pdf#page=16) |
| Memorandum of Admission (hall ticket) | Exam admission, after application | Download and retain from TNPSC when issued, using the official application details. It is not a file to upload or prepare for the application. [Notification General Information 14, p. 4](https://www.tnpsc.gov.in/Document/Department/English/1.%20Notification_ENGLISH_Dec26.pdf#page=4) · [Annexure I instructions for applying, item 7, p. 9](https://www.tnpsc.gov.in/Document/Department/English/5.%20ANNEXURE%20-%201%20-%20Instructions%20to%20candidates%20-%20Dec26.pdf#page=9) |

**Numeric evidence decision:** The notice and Annexure I agree on the printed JPEG size/dimension pairs; no conflict was found in those two sources. Neither labels which number is width or height for this cycle, defines exact bytes per printed `kb`, specifies endpoint inclusion or rounding, or requires a fixed DPI. Annexure I IV.7 recommends scanner adjustments; it does not establish a DPI rule. Do not infer orientation from photograph conventions, transpose dimensions, or infer decimal/binary byte limits. Keep the printed text for guidance and block automatic numeric PASS/ready export on the unresolved mandatory checks.

**Portal check and remaining gap:** The official Apply Online link reaches the departmental OTR entry. Its public new-registration screen showed a login-ID input and CAPTCHA, not cycle-specific upload fields; no sign-in, CAPTCHA solving, account creation, applicant data or upload was attempted. The authoritative missing evidence is a December 2026 TNPSC upload instruction or clarification labeling the axes and defining accepted byte boundaries/rounding. Only the two application photo/signature slots are supported by the reviewed public documents; no profile import or activation and no implementation.

#### SSC CGL 2026 evidence review (2026-12-05)

**Exact scope:** Staff Selection Commission, Combined Graduate Level Examination 2026, **online application** (notice dated 21 May 2026). One-Time Registration (OTR), exam admission/scribe workflow and Document Verification (DV) are adjacent stages, not application ZIP items. **Source-reviewed draft only; not independently approved, implemented as a profile, or active.** No carry-over to any other SSC exam or cycle.

| Requirement / applicability | Source-backed fact and Toolkit treatment | Official evidence |
|---|---|---|
| Live photograph — standard application | Capture on the SSC application portal via webcam/mobile; use good light and plain background, camera at eye level, frontal view with full face in frame, no cap, mask or glasses. Do not substitute a saved photo. Portal-only, not a Toolkit upload or ZIP entry; no standalone format, size, pixels or DPI established. | [§§9.4–9.5, p. 18](https://ssc.gov.in/api/attachment/uploads/masterData/NoticeBoards/Notice_of_adv_cgl_2026.pdf#page=18); [Annexure IV 1(a), p. 71](https://ssc.gov.in/api/attachment/uploads/masterData/NoticeBoards/Notice_of_adv_cgl_2026.pdf#page=71) |
| Scanned signature — standard application | Toolkit file preparation candidate; final upload is to SSC. JPEG/JPG and printed `10 to 20 KB`; legible, not blurred or miniature. Confirmed format only is a potential machine check. Height is consistently **about** 2.0 cm; inconsistent width (see below), tolerance, resolution/DPI, exact bytes, rounding and endpoint inclusion unresolved. Neither width nor approximate height becomes a numeric test. | [§9.6, pp. 18–19](https://ssc.gov.in/api/attachment/uploads/masterData/NoticeBoards/Notice_of_adv_cgl_2026.pdf#page=18); [Important Instructions (o), p. 52](https://ssc.gov.in/api/attachment/uploads/masterData/NoticeBoards/Notice_of_adv_cgl_2026.pdf#page=52); [Annexure IV 1(b), p. 71](https://ssc.gov.in/api/attachment/uploads/masterData/NoticeBoards/Notice_of_adv_cgl_2026.pdf#page=71); [steps 23–24, p. 73](https://ssc.gov.in/api/attachment/uploads/masterData/NoticeBoards/Notice_of_adv_cgl_2026.pdf#page=73) |
| Thumb impression — PwD(VH) | SSC permits this as an alternative under the signature instructions, not an additional universal file. No separate thumb-specific format, size, DPI, dimensions, or hand/finger established. Do not copy the signature rules to it or force a signature if this alternative applies. | [Annexure IV 1(b), p. 71](https://ssc.gov.in/api/attachment/uploads/masterData/NoticeBoards/Notice_of_adv_cgl_2026.pdf#page=71) |
| Certificate of Disability — PwBD/PwD claiming applicable reservation or scribe benefit, or both | Required **conditional application upload** where §9.7 applies; use whichever of Annexure I, IA, XII or XIII SSC specifies for the applicant. Candidate prepares the official proof; Toolkit must not generate or certify the underlying document. No verified portal file format, size, page-count or dimension constraints. If unsure, consult SSC; do not mark ready. | [§9.7, p. 19](https://ssc.gov.in/api/attachment/uploads/masterData/NoticeBoards/Notice_of_adv_cgl_2026.pdf#page=19) |
| Aadhaar authentication — optional method with exceptions | Portal-only/authentication, no Toolkit collection or upload. §§9.3, 9.5–9.6 protect Aadhaar-authenticated applications from rejection on specified photo/signature grounds, not from having to supply those items. Important Instructions (d) describes alternate Aadhaar verification (e.g., OTP) for VH applicants exempted from face authentication. | [§§9.3–9.6, pp. 18–19](https://ssc.gov.in/api/attachment/uploads/masterData/NoticeBoards/Notice_of_adv_cgl_2026.pdf#page=18); [Important Instructions (d), pp. 49–50](https://ssc.gov.in/api/attachment/uploads/masterData/NoticeBoards/Notice_of_adv_cgl_2026.pdf#page=49) |
| Alternate OTR proofs — candidates unable to Aadhaar-authenticate as specified | **OTR only**, not a CGL application file requirement. SSC lists name, DOB, address and gender evidence plus a photograph, with accepted examples by claim. Annexure III describes the no-Aadhaar case explicitly. Do not turn these into five mandatory CGL uploads or reuse live-photo/signature specs for them; exact OTR file mechanics are unverified. | [Important Instructions (d), p. 49](https://ssc.gov.in/api/attachment/uploads/masterData/NoticeBoards/Notice_of_adv_cgl_2026.pdf#page=49); [Annexure III 6(b), p. 60](https://ssc.gov.in/api/attachment/uploads/masterData/NoticeBoards/Notice_of_adv_cgl_2026.pdf#page=60) |
| Application data and declaration — all applicants, with claim-specific fields | SSC form inputs, not Toolkit files: qualification, applicable ESM/age relaxation/disability selections, review and declaration checkbox/CAPTCHA. Category or qualification fields alone are not evidence of general certificate uploads at application. | [Annexure IV steps 4–22, pp. 71–73](https://ssc.gov.in/api/attachment/uploads/masterData/NoticeBoards/Notice_of_adv_cgl_2026.pdf#page=71); [steps 25–27, p. 73](https://ssc.gov.in/api/attachment/uploads/masterData/NoticeBoards/Notice_of_adv_cgl_2026.pdf#page=73) |
| Own scribe and later documents — conditional where applicable | Own-scribe OTR/details and Annexure II/IIA with ID proof follow the separate SSC scribe/admission workflow; the scribe produces original ID at examination. For candidates called for DV, §15.10 requires two recent passport photos and original photo ID; §15.11 lists matriculation and education evidence and applicable reservation, disability, ESM, age-relaxation, employment/NOC and name-change proofs. These are later-stage items, not blanket application uploads. Exam-entry ID/photos follow §14.7 and the §9.3 Aadhaar exception. | [§§7.6–7.7, pp. 13–14](https://ssc.gov.in/api/attachment/uploads/masterData/NoticeBoards/Notice_of_adv_cgl_2026.pdf#page=13); [§§14.7–14.8, p. 38](https://ssc.gov.in/api/attachment/uploads/masterData/NoticeBoards/Notice_of_adv_cgl_2026.pdf#page=38); [§§15.10–15.12, pp. 40–41](https://ssc.gov.in/api/attachment/uploads/masterData/NoticeBoards/Notice_of_adv_cgl_2026.pdf#page=40) |

**Conflict decision:** [§9.6](https://ssc.gov.in/api/attachment/uploads/masterData/NoticeBoards/Notice_of_adv_cgl_2026.pdf#page=18) and [Important Instructions (o)](https://ssc.gov.in/api/attachment/uploads/masterData/NoticeBoards/Notice_of_adv_cgl_2026.pdf#page=52) say about `6.0 cm (width) x 2.0 cm (height)`; [the same notice's application instructions, Annexure IV 1(b)](https://ssc.gov.in/api/attachment/uploads/masterData/NoticeBoards/Notice_of_adv_cgl_2026.pdf#page=71) say about `4.0 cm (Width) x 2.0 cm (Height)`. Annexure IV step 24 expressly refers to 1(b). No applicable SSC clarification/corrigendum or publicly verifiable CGL 2026 upload field establishing precedence was located in the official notice/index search. Preserve both sources; no choice by majority, exact height enforcement, pixel conversion, inferred DPI, byte rule, ready status or new preset. Do not generalize the Aadhaar rejection exception into proof of an upload bypass. Reopen on explicit 2026-cycle SSC clarification or an official candidate-free upload specification. No sign-in or applicant data used.

**Coverage / next:** standard application and explicitly cited conditional branches documented; production validation remains partial. Next recommended evidence review: **TNPSC Departmental Examinations, December 2026 (State PSC)**, where the notice and Annexure I already corroborate exact-scope photo and signature requirements but axes and byte interpretation need independent review. This does not alter the TNPSC checklist.

**Other Entrance evidence check: CTET September 2026 (2026-12-05).** CBSE's 22nd edition only, both Paper I and Paper II application routes as applicable. Use the [CTET Documents index](https://ctet.nic.in/documents/) and the bulletin cover/visible text for scope; its internal PDF metadata title refers to an older edition, but the cover and instructions expressly identify September 2026. Same edition was later scheduled for December. **Source-reviewed draft only; not independently approved, activated, or ready for automated validation.**

| Requirement and applicability | Official evidence and Toolkit treatment |
|---|---|
| Latest scanned photograph — all applicants | JPG/JPEG; printed `10 to 100 KB` and `3.5 cm (width) x 4.5 cm (height)`. These are stated dimensions, not labeled preferred. Candidate can prepare the photo locally for the official upload. No separate live photograph step, pixel size, DPI, fixed background, or age-in-months rule established by the upload instructions. [Registration §2(c), PDF p. 3](https://cdnbbsr.s3waas.gov.in/s3443dec3062d0286986e21dc0631734c9/uploads/2026/05/202605111250310617.pdf#page=3) · [Submission §5, printed p. 2 / PDF p. 8](https://cdnbbsr.s3waas.gov.in/s3443dec3062d0286986e21dc0631734c9/uploads/2026/05/202605111250310617.pdf#page=8) |
| Scanned signature — all applicants | JPG/JPEG; printed `3 KB to 30 KB` and `3.5 cm (length) x 1.5 cm (height)`. Candidate can prepare it locally for CTET. No official pixel dimensions, DPI, ink requirement, or separate thumb-impression alternative established. [Registration §2(c), PDF p. 3](https://cdnbbsr.s3waas.gov.in/s3443dec3062d0286986e21dc0631734c9/uploads/2026/05/202605111250310617.pdf#page=3) · [Submission §5, PDF p. 8](https://cdnbbsr.s3waas.gov.in/s3443dec3062d0286986e21dc0631734c9/uploads/2026/05/202605111250310617.pdf#page=8) |
| Identity and Class X particulars — all applicants as applicable | Choose the applicable ID type in the CTET authentication form and enter name, parents' names and DOB matching the Class X certificate. These are form inputs, not evidence of an ID or Class X upload. Keep the confirmation page after payment, for the applicant; do not send it to CTET. [Registration §2(a–b), PDF p. 3](https://cdnbbsr.s3waas.gov.in/s3443dec3062d0286986e21dc0631734c9/uploads/2026/05/202605111250310617.pdf#page=3) · [§§2(e), 4–5, PDF p. 4](https://cdnbbsr.s3waas.gov.in/s3443dec3062d0286986e21dc0631734c9/uploads/2026/05/202605111250310617.pdf#page=4) |
| Qualifications and category claims — relevant to the selected paper or applicant category | Check eligibility and fill the relevant form particulars. The recruiting or appointing authority verifies eligibility later. The two-file application list does not establish a qualification, caste, income, or general disability certificate upload. Do not infer an application file from the corresponding eligibility or fee categories. [§5, PDF p. 8](https://cdnbbsr.s3waas.gov.in/s3443dec3062d0286986e21dc0631734c9/uploads/2026/05/202605111250310617.pdf#page=8) · [§16, printed p. 6 / PDF p. 12](https://cdnbbsr.s3waas.gov.in/s3443dec3062d0286986e21dc0631734c9/uploads/2026/05/202605111250310617.pdf#page=12) |
| Disability/UDID and writing-limitation evidence — conditional accommodation, exam day | For the specified blindness, both-arms-affected locomotor disability or cerebral palsy categories claiming a scribe/reader/lab assistant or compensatory time, show the applicable original disability certificate or UDID to the Centre Superintendent. Applicants in the other applicable disability categories with a writing limitation show the original disability certificate or UDID plus the prescribed writing-limitation certificate. These are venue checks, not established application uploads; no application file limits assigned. [§19, printed p. 6 / PDF p. 12](https://cdnbbsr.s3waas.gov.in/s3443dec3062d0286986e21dc0631734c9/uploads/2026/05/202605111250310617.pdf#page=12) |
| Admit card and photo ID — exam admission | Download the official admit card and follow the venue's photo-ID instructions. These are later exam-entry documents, not application uploads or Toolkit ZIP entries. [Bulletin §7, PDF p. 5](https://cdnbbsr.s3waas.gov.in/s3443dec3062d0286986e21dc0631734c9/uploads/2026/05/202605111250310617.pdf#page=5) · [Appendix II, PDF p. 23](https://cdnbbsr.s3waas.gov.in/s3443dec3062d0286986e21dc0631734c9/uploads/2026/05/202605111250310617.pdf#page=23) · [Revised exam-date notice](https://cdnbbsr.s3waas.gov.in/s3443dec3062d0286986e21dc0631734c9/uploads/2026/09/20260914325514446.pdf) |

**Superseding notices reviewed:** [8 May initial public notice](https://cdnbbsr.s3waas.gov.in/s3443dec3062d0286986e21dc0631734c9/uploads/2026/05/2026051163782266.pdf) and the bulletin identify the original May 11–June 10 window and September schedule. The [12 June correction notice](https://cdnbbsr.s3waas.gov.in/s3443dec3062d0286986e21dc0631734c9/uploads/2026/06/202606151389616278.pdf) allowed corrections June 15–18. The [25 August reopening](https://cdnbbsr.s3waas.gov.in/s3443dec3062d0286986e21dc0631734c9/uploads/2026/08/20260825641447501.pdf) allowed fresh applications August 25–September 1 and said successful earlier applicants need not reapply. The [7 September correction notice](https://cdnbbsr.s3waas.gov.in/s3443dec3062d0286986e21dc0631734c9/uploads/2026/09/20260907461266783.pdf) opened September 7–10 for eligible corrections, including earlier applicants; it did not specify a different upload rule or guarantee which upload fields could be changed. The [14 September exam-date notice](https://cdnbbsr.s3waas.gov.in/s3443dec3062d0286986e21dc0631734c9/uploads/2026/09/20260914325514446.pdf) sets **12–13 December 2026** for this same 22nd edition and changes the city/admit-card timetable; [27 November city information](https://ctet.nic.in/view-centre-city-for-ctet-dec-2026/) is exam logistics. None of the reviewed notices supersedes the photo/signature specifications. Do not treat the old bulletin exam date as current or assume the December sitting is a separate requirements profile.

**Validation limitations and next:** The physical dimensions are explicit, but no authoritative pixel conversion, DPI, tolerance, exact byte conversion, endpoint inclusivity, rounding, or live validation behavior was established. Keep both printed physical axes and original `KB`; only machine-check what is evidenced, and do not claim ready on unresolved mandatory numeric constraints. Reviewed official public instructions only, without candidate sign-in/uploads. Next recommended review: **DSSSB Combined Examinations 06/2026**, the remaining source lead for Other Government Exams; separate JE and MTS branches if the official instructions differ.

**Other Government evidence check: DSSSB Advertisement 06/2026 (2026-12-05).** Reviewed the [32-page English advertisement](https://dsssb.delhi.gov.in/sites/default/files/DSSSB/circulars-orders/final_advt_06_2026_j_e_electrical_mts_1.pdf#page=1) dated 6 November 2026, including Annexures I-VI. Its [official landing page](https://dsssb.delhi.gov.in/dsssb/vacancy-notice-advertisement-no-062026-combined-examinations-2026-post-junior-engineer) links this version. The notice lists JE 809/26 and MTS 810/26 separately. The published application window is 12 November at noon to 11 December 2026 at 11:59 PM; qualification, age and experience use 11 December as the cut-off ([pp. 1-2](https://dsssb.delhi.gov.in/sites/default/files/DSSSB/circulars-orders/final_advt_06_2026_j_e_electrical_mts_1.pdf#page=1) and [section 1, p. 12](https://dsssb.delhi.gov.in/sites/default/files/DSSSB/circulars-orders/final_advt_06_2026_j_e_electrical_mts_1.pdf#page=12)). **Source-reviewed draft only; not approved, imported, active or ready for automated validation.**\n\n| Initial stage and applicability | Official evidence and Toolkit treatment |\n|---|---|\n| JE 809/26 application | One post-code application online after one-time OARS registration. Shared section 9(viii) specifies a recent, clear colour photograph, plain white/off-white background, full front-facing face, eyes open; unclear photo or signature can cause rejection. Record photo and legible signature as initial file-preparation items. No JE-specific additional initial evidence files, live photo, alternate-thumb rule, file formats, size limits, pixels or DPI established. [Section 2, pp. 12-13](https://dsssb.delhi.gov.in/sites/default/files/DSSSB/circulars-orders/final_advt_06_2026_j_e_electrical_mts_1.pdf#page=12); [section 9(i), (vii)-(ix), p. 21](https://dsssb.delhi.gov.in/sites/default/files/DSSSB/circulars-orders/final_advt_06_2026_j_e_electrical_mts_1.pdf#page=21). |\n| MTS 810/26 application, including Aaya and General Duty | The same advertised photo and signature instructions apply to this separate post-code application. No variant-specific application file, live photo, thumb rule, format, size, pixel or DPI requirement established. Do not collect a Class X or other eligibility certificate as a universal initial application upload. [Section 2, pp. 12-13](https://dsssb.delhi.gov.in/sites/default/files/DSSSB/circulars-orders/final_advt_06_2026_j_e_electrical_mts_1.pdf#page=12); [section 9(i), (vii)-(ix), p. 21](https://dsssb.delhi.gov.in/sites/default/files/DSSSB/circulars-orders/final_advt_06_2026_j_e_electrical_mts_1.pdf#page=21). |\n| New OARS registration with non-Aadhaar ID, either post code | Separate conditional registration upload, not a per-post application file: one clear scanned photo ID (PAN card, voter ID, driving licence or passport) in JPG/JPEG. The printed limits are not less than `15 kb` and not more than `60 KB`; minimum resolution listed in width-height order: PAN/driving licence 300 x 200 px, voter ID 200 x 300 px, passport printed `450 350 pixels` (separator absent; preserve the printed pair and stated order). Do not assume how OARS converts units or rounds. If Aadhaar number is used as identity proof, no scan is required; existing registrants reuse OARS. Keep sensitive ID material out of a per-post application ZIP. [Section 2(i), p. 12](https://dsssb.delhi.gov.in/sites/default/files/DSSSB/circulars-orders/final_advt_06_2026_j_e_electrical_mts_1.pdf#page=12); [Annexure II items 3, 12-13, p. 26](https://dsssb.delhi.gov.in/sites/default/files/DSSSB/circulars-orders/final_advt_06_2026_j_e_electrical_mts_1.pdf#page=26); [public OARS new-registration form](https://dsssbonline.nic.in/Registration_NewForm.aspx). |\n| Portal-only actions and personal records, either post code | New OARS users enter Class X particulars, identity and active contact information and verify through OARS; these are not universal document uploads. In the post application enter accurate eligibility/contact data, choose the applicable category, pay through SBI e-pay if not exempt, review before final submission, and keep a copy for personal records. Do not collect credentials, OTPs, or fees. Printed photo matching the upload when requested and reuse of the registered photo ID for exam/dossier checks are not extra application ZIP files. [Sections 2-3, pp. 12-13](https://dsssb.delhi.gov.in/sites/default/files/DSSSB/circulars-orders/final_advt_06_2026_j_e_electrical_mts_1.pdf#page=12); [section 7(i), p. 18](https://dsssb.delhi.gov.in/sites/default/files/DSSSB/circulars-orders/final_advt_06_2026_j_e_electrical_mts_1.pdf#page=18); [section 9(v), (viii)-(x), p. 21](https://dsssb.delhi.gov.in/sites/default/files/DSSSB/circulars-orders/final_advt_06_2026_j_e_electrical_mts_1.pdf#page=21); [Annexure II items 5-17, pp. 26-27](https://dsssb.delhi.gov.in/sites/default/files/DSSSB/circulars-orders/final_advt_06_2026_j_e_electrical_mts_1.pdf#page=26). |\n\n**JE 809/26: education and experience for later evidence.** Do not treat a common post code as common eligibility. Prepare qualification proof for the route claimed and experience proof only if the selected department requires it (no certificate template, file settings or upload fields for this post code established by the advertisement).\n\n| JE department | Qualification/experience to substantiate later |\n|---|---|\n| New Delhi Municipal Council | Electrical Engineering degree from a Central Government-recognized institute **or** corresponding diploma from such an institute plus two years' professional electrical-engineering experience. [JE row 1, p. 4](https://dsssb.delhi.gov.in/sites/default/files/DSSSB/circulars-orders/final_advt_06_2026_j_e_electrical_mts_1.pdf#page=4). |\n| Delhi Agricultural Marketing Board | Recognized Electrical Engineering diploma or equivalent **and** two years in electrical installation/maintenance. [JE row 2, p. 5](https://dsssb.delhi.gov.in/sites/default/files/DSSSB/circulars-orders/final_advt_06_2026_j_e_electrical_mts_1.pdf#page=5). |\n| Municipal Corporation of Delhi | Recognized Electrical Engineering degree or equivalent **or** recognized diploma/equivalent plus two years as an Electrical Engineer counted from completion of the qualifying diploma examination. [JE row 3, pp. 5-6](https://dsssb.delhi.gov.in/sites/default/files/DSSSB/circulars-orders/final_advt_06_2026_j_e_electrical_mts_1.pdf#page=5). |\n| Delhi Transco Limited | Electrical Engineering degree **or** diploma; no essential experience stated. [JE row 4, p. 6](https://dsssb.delhi.gov.in/sites/default/files/DSSSB/circulars-orders/final_advt_06_2026_j_e_electrical_mts_1.pdf#page=6). |\n| Delhi Urban Shelter Improvement Board (DUSIB) | Recognized Electrical Engineering diploma or equivalent; no essential experience stated. [JE row 5, pp. 6-7](https://dsssb.delhi.gov.in/sites/default/files/DSSSB/circulars-orders/final_advt_06_2026_j_e_electrical_mts_1.pdf#page=6). |\n\n**MTS 810/26: education and experience for later evidence.** General Duty (Directorate of Education) and Aaya (Female, Directorate of Education) each require matriculation or equivalent from a Central/State Government-recognized university/board; the female-only restriction is specific to Aaya, with no separate initial file specified. Department of Trade & Taxes, Directorate of Higher Education, Weights and Measures, Principal Accounts Office, Land & Building and Chief Electoral Officer use matriculation/equivalent per their respective rows. DUSIB allows a recognized Class X pass **or** a recognized ITI pass; its induction training is during probation, not application evidence. No essential experience is listed for the nine MTS rows. [MTS rows 1-3, pp. 7-9](https://dsssb.delhi.gov.in/sites/default/files/DSSSB/circulars-orders/final_advt_06_2026_j_e_electrical_mts_1.pdf#page=7); [row 4, p. 9](https://dsssb.delhi.gov.in/sites/default/files/DSSSB/circulars-orders/final_advt_06_2026_j_e_electrical_mts_1.pdf#page=9); [rows 5-9, pp. 10-12](https://dsssb.delhi.gov.in/sites/default/files/DSSSB/circulars-orders/final_advt_06_2026_j_e_electrical_mts_1.pdf#page=10). The Class X registration particulars and an accepted DUSIB qualification route are separate; no ITI-based registration exception was established.\n\n**Later e-dossier / document verification (both post codes).** Only shortlisted applicants follow the post-code call in OARS and submit supporting documents and at least one department/post preference there; preferences are final when confirmed. JE qualification and experience evidence follows the selected department/route above; MTS qualification evidence follows the selected variant/department. The user department checks eligibility. The [general e-dossier help, pp. 2-3](https://dsssb.delhi.gov.in/sites/default/files/DSSSB/important-news/e_dossier_help_file.pdf#page=2) illustrates a filled dossier form in PDF, education and mandatory sections, reserved-category documentation and miscellaneous attachments; it does not establish a closed 809/26 or 810/26 inventory or exact file rules. No dossier document is an initial application ZIP entry. [Section 5, p. 16](https://dsssb.delhi.gov.in/sites/default/files/DSSSB/circulars-orders/final_advt_06_2026_j_e_electrical_mts_1.pdf#page=16); [section 6(ix), p. 18](https://dsssb.delhi.gov.in/sites/default/files/DSSSB/circulars-orders/final_advt_06_2026_j_e_electrical_mts_1.pdf#page=18); [section 9(i)-(ii), p. 21](https://dsssb.delhi.gov.in/sites/default/files/DSSSB/circulars-orders/final_advt_06_2026_j_e_electrical_mts_1.pdf#page=21).\n\n**Conditional claims, not universal initial files.** Enter the actual claim in OARS at application; keep evidence for later when applicable to the department/post. Sections 7-8 cover SC/ST, Delhi OBC, EWS, PwBD, ex-servicemen and other relaxation claims. EWS requires an Income and Asset Certificate valid for FY 2026-27 based on FY 2025-26 income. Eligible Delhi OBC claimants must hold an accepted OBC certificate by 11 December and a non-creamy-layer certificate issued 1 April through 11 December 2026; section 7(vi) specifies the qualifying Delhi and limited outside-issued certificate routes, further explained by Annexures IV-VI. Check department-specific disability suitability/vacancies and applicable proof; do not infer a scribe, disability or thumb upload merely from mentions of a category. MTS is Group C: its applicable sports, disabled-defence-service and widow/divorce/judicial-separation concessions do not carry over to JE Group B. Same-department contract age relaxation is listed for JE NDMC/MCD/DUSIB and MTS Directorate of Education General Duty/Aaya and DUSIB; Annexure I explains the department-issued age-relaxation certificate. No specified initial file sizes or formats for these claim proofs. [Sections 7-8, pp. 18-20](https://dsssb.delhi.gov.in/sites/default/files/DSSSB/circulars-orders/final_advt_06_2026_j_e_electrical_mts_1.pdf#page=18); [JE/MTS department rows, pp. 4-9](https://dsssb.delhi.gov.in/sites/default/files/DSSSB/circulars-orders/final_advt_06_2026_j_e_electrical_mts_1.pdf#page=4); [Annexure I, pp. 24-25](https://dsssb.delhi.gov.in/sites/default/files/DSSSB/circulars-orders/final_advt_06_2026_j_e_electrical_mts_1.pdf#page=24); [Annexures IV-VI, pp. 29-32](https://dsssb.delhi.gov.in/sites/default/files/DSSSB/circulars-orders/final_advt_06_2026_j_e_electrical_mts_1.pdf#page=29). [Annexure III, p. 28](https://dsssb.delhi.gov.in/sites/default/files/DSSSB/circulars-orders/final_advt_06_2026_j_e_electrical_mts_1.pdf#page=28) is exam-score normalization, not a document instruction.\n\n**Amendments checked and remaining gaps.** [Vacancies](https://dsssb.delhi.gov.in/dsssb-vacancies?page=0), [Notifications](https://dsssb.delhi.gov.in/notifications), [Exam notices](https://dsssb.delhi.gov.in/notice-of-exam) and targeted searches for both post codes surfaced no amendment or e-dossier call for 06/2026 in the material checked. The 30 November corrigendum is for 04/2026, not this recruitment. The [public OARS home](https://dsssbonline.nic.in/) displayed both codes; the [official FAQ, upload question](https://dsssb.delhi.gov.in/hi/faqs/692) points to the application upload screen for current specifications. The publicly reachable [older OARS example, pp. 3, 5, 8](https://dsssbonline.nic.in/AdvtDetailFiles/doc_dsssb_english.pdf#page=5) illustrates a 2014 LDC post and gives differing photo/signature limits between prose and screenshots; none was adopted for 06/2026. Current JE/MTS upload panels were not verified behind sign-in. Do not invent photo/signature format, size, dimensions, DPI, active thumb/certificate fields, exact ID byte rules or dossier schemas; confirm with the actual post-code screen or a DSSSB post-code notice. No sign-in, upload or candidate data used. Next recommended coverage review: Railways, using a current exact-cycle RRB notice instead of carrying forward the historical CEN 07/2025 checklist.\n\nUse official evidence and independent review per exact scope. Keep required and conditional uploads, portal actions and later-stage originals separate. These are draft evidence, not production rules. No application code, database, publication or activation changes.

Launch preparation (2026-12-06): sitemap.xml, robots.txt, meta/OG tags, per-page titles and vercel.json added with placeholder domain; see docs/LAUNCH_RUNBOOK.md. No deployment performed.

JEE Main requirements page + Prepare & Download workspace (2026-12-06): The JEE Main 2027 Session 1 research recorded above (evidence pilot and draft validation specification, 2026-12-05) is now rendered by the website as static, research-backed frontend pages, built on the existing offline draft `docs/jee-main-2027-session-1.draft.json`. New: `frontend/src/modelB/jeeMainProfile.ts` adapts that draft into the existing Model B `ActiveProfile` shape (same preparationMethod mapping as the existing JEE test fixture); `frontend/src/pages/JeeMainRequirements.tsx` (route `/exams/jee-main/requirements`) shows the exact requirements in plain English — scanned photo JPG/JPEG 10–200 kB, signature JPG/JPEG 10–100 kB, Class 10 certificate OR marksheet PDF 50–300 kB, and the three conditional PDFs (disability/UDID, writing-limitation certificate, non-Indian passport) at 50–300 kB, each with its official bulletin/FAQ source link — with the two portal-only steps (live photo, category details) shown separately; `frontend/src/pages/JeeMainWorkspace.tsx` (route `/exams/jee-main/prepare`) implements the owner-approved (2026-12-06) Prepare & Download design: one card per document, condition questions with Applies / Doesn't apply / Not sure, the existing Photo/Signature tools opened pre-set with the printed size range (additive `preset`/`minKb`/`maxKb` query support in `ImageToolPage.tsx`, with an on-page note that the authority has not confirmed exact byte limits and that tool width/height are generic defaults, not JEE values), PDF documents linked to the existing PDF Tools, format validation and applicant confirmations via the shared `modelB/policy.ts` engine, individual downloads, and a sticky Download All bar. Homepage gains a featured JEE Main link and the JEE category page links to the requirements page; the static routes take precedence over the gated dynamic requirements route for this exam only. **Unresolved, unchanged:** the mandatory file-size checks remain UNRESOLVED (value null) exactly as researched — NTA has not confirmed byte multiplier, endpoint inclusion or rounding — so the shared policy engine never marks a JEE file fully Ready and **Download All stays disabled for this scope with the reason shown on the page**; no numeric byte bound was invented and no pixel dimensions were added (the research states none). This is NOT a Model B activation: no profile was imported, approved or activated, the `VITE_MODEL_B_PUBLIC_ENABLED` gate is untouched, no backend or database change was made, and both pages label the content as a reviewed draft from the official bulletin. Remove the static routes when a real Model B profile for this scope is activated. Verification (this machine, 2026-12-06): `npm test` 121/121 passed across 13 suites (117 existing + 4 new in `frontend/src/pages/JeeMainPages.test.tsx`, covering data fidelity to the draft, the fail-closed ZIP gate, and both pages' rendering); `npm run build` passed; `git diff --check` clean. No deployment, migration or push performed.

2026-12-06 — JEE Main Option B (owner decision): printed bulletin size ranges now enforced in the workspace (kB read literally as 1,000 bytes); files in the 1,000/1,024 ambiguity band show a boundary warning; Download All (ZIP) enabled when all mandatory checks pass. The byte-definition question remains recorded as unresolved in the research.

2026-12-06 — One-page exam flow (owner feedback): requirements and preparation merged into a single page per exam; clicking an exam lands directly on it. The page is data-driven from requirement profiles, so every section gets the same page automatically when its verified profile is added; JEE Main is currently the only exam with researched requirement data.

2026-12-07 — Five more exam sections wired into the one-page flow: SSC CGL 2026, UPSC CDS (I) 2027, IBPS PO/MT-XVI, DSSSB Advertisement 06/2026 and APPSC Group-I (Notification No. 07/2026) now render the same combined requirements + preparation page as JEE Main, built from the researched draft files in docs/ (ssc-cgl-2026-draft.json, upsc-cds-1-2027-draft.json, ibps-po-crp-po-mt-xvi-draft.json, dsssb-06-2026-draft.json, appsc-group-1-2026-draft.json) through the new general adapter frontend/src/modelB/draftProfile.ts, with registry entries in frontend/src/modelB/profiles.ts and category-page links derived from the registry. Per the owner's instruction to finish all sections the same way, the Option B size enforcement approved for JEE Main on 2026-12-06 is generalized to these sections: printed size ranges are enforced literally (1 kB = 1,000 bytes) with the same boundary warning, max-only printed limits ("not exceeding 500 KB") are enforced as caps, and any printed limit that cannot be parsed stays UNRESOLVED — nothing is invented. Three sections are NOT wired: NEET UG (NTA has not yet published the NEET UG 2027 Information Bulletin), Railways (the official RRB CEN 09/2026 PDF could not be fetched, and third-party mirror sources were not used), and CLAT 2027 (a draft was researched, but the cycle closed on 2026-12-06 and its official pages print no size limits; held for the next cycle). These remain researched drafts rendered as static frontend data, not Model B activations.

## SSC section research and wiring (2026-12-07)

The remaining SSC examinations were researched the same way as SSC CGL 2026 — from the official notification PDF on ssc.gov.in only, title page verified (notice date and F. No. recorded in each draft's evidence) — and wired into the same one-page flow through `frontend/src/modelB/draftProfile.ts` and registry entries in `frontend/src/modelB/profiles.ts`. The SSC category page now lists all nine SSC exams: seven with researched requirement pages, and two in an honest "not published yet" state with no requirements and no page. All six new notices share the SSC pattern: the photograph is a live capture on the SSC portal (portal-only, never a Toolkit upload), and the one Toolkit file is the scanned signature. Option B size enforcement applies to the printed signature range exactly as for CGL. These remain researched drafts rendered as static frontend data, not Model B activations.

| Exam | Official notification (ssc.gov.in) | Extracted application-stage requirements | Source limitations |
|---|---|---|---|
| SSC CHSL 2026 | Notice dated 07.09.2026, F. No. HQ-C1102/5/2026-C-1 — [Notice_of_adv_chsl_2026.pdf](https://ssc.gov.in/api/attachment/uploads/masterData/NoticeBoards/Notice_of_adv_chsl_2026.pdf) | Live photograph (portal capture, §§9.4–9.5); scanned signature JPEG/JPG, printed `10 to 20 KB`; conditional Certificate of Disability upload (§9.7, no format/size printed) | Signature width conflicts inside the notice: about 6.0 cm × 2.0 cm (§9.6) vs about 4.0 cm × 2.0 cm (Annexure-IV Part-II) — both preserved, neither enforced. No thumb-impression alternative is printed in this notice (unlike CGL). Exact bytes/endpoint inclusion unresolved, as for CGL. |
| SSC Selection Post Phase-XIV 2026 | Notice dated 13.04.2026, Advt. No. Phase-XIV/2026/Selection Posts, F. No. HQ-RHQS015/1/2026/C-4 — [Notice_of_RHQ_2026_phase_xiv.pdf](https://ssc.gov.in/api/attachment/uploads/masterData/NoticeBoards/Notice_of_RHQ_2026_phase_xiv.pdf) | Live photograph (portal capture, §§11.7–11.9); scanned signature JPEG/JPG, printed `10 to 20 KB`; conditional Certificate of Disability upload for scribe facility (§§9.1–9.3, no format/size printed); conditional thumb impression for PwD(VH) instead of signature (no separate specs printed) | Same internal signature-width conflict (6.0 cm vs 4.0 cm) and size-semantics limitation as CGL. Post-specific documents are called for only at scrutiny/DV stage, so they are not application uploads and are not recorded. |
| SSC Stenographer Grade C & D 2026 | Notice dated 24.04.2026, F. No. E/13/2026-C-2 SECTION — [Notice_of_adv_steno_2026.pdf](https://ssc.gov.in/api/attachment/uploads/masterData/NoticeBoards/Notice_of_adv_steno_2026.pdf) | Live photograph (portal capture, §§9.6–9.7); scanned signature JPEG/JPG, printed `10 to 20 KB`, about 6.0 cm × 2.0 cm; conditional Certificate of Disability upload (§9.10, no format/size printed); conditional thumb impression for PwD(VH) (no separate specs printed) | No signature-dimension conflict in this notice — all three locations print 6.0 cm × 2.0 cm consistently. Size-semantics limitation as for CGL. Scribe proforma/ID is an examination-time item, not an application upload. |
| SSC JE 2026 | Notice dated 02.09.2026, F. No. HQ-C-3019/1/2026-C-3 — [Notice_of_adv_je_2026.pdf](https://ssc.gov.in/api/attachment/uploads/masterData/NoticeBoards/Notice_of_adv_je_2026.pdf) | Live photograph (portal capture, §§10.4–10.5); scanned signature JPEG/JPG, printed `10 to 20 KB`, about 6.0 cm × 2.0 cm; conditional Certificate of Disability upload (§10.7 and §§9.1–9.3, no format/size printed) | No signature-dimension conflict (all locations agree on 6.0 cm × 2.0 cm); only wording varies ("JPEG" vs "JPEG/JPG"). No thumb-impression alternative is printed in this notice. Size-semantics limitation as for CGL. |
| SSC Combined Hindi Translators (JHT) 2026 | Notice dated 23.04.2026, F. No. HQ-C11017/1/2026-C-1 — [Notice_of_adv_CHT_2026.pdf](https://ssc.gov.in/api/attachment/uploads/masterData/NoticeBoards/Notice_of_adv_CHT_2026.pdf) | Live photograph (portal capture, §§8.4–8.5); scanned signature JPEG/JPG, printed `10 to 20 KB`; conditional Certificate of Disability upload (§8.8, no format/size printed); conditional thumb impression for PwD(VH) instead of signature (no separate specs printed) | Signature width conflicts inside the notice: about 6.0 cm × 2.0 cm (§8.7) vs about 4.0 cm × 2.0 cm (Annexure-IV Part-II) — both preserved. Size-semantics limitation as for CGL. |
| SSC CPO 2026 (Sub-Inspector in Delhi Police & CAPFs) | Notice dated 10.09.2026, F. No. E/37/2026-C-2 — [Notice_of_adv_capf_2026.pdf](https://ssc.gov.in/api/attachment/uploads/masterData/NoticeBoards/Notice_of_adv_capf_2026.pdf) | Live photograph (portal capture, §§8.4–8.5); scanned signature JPEG, printed `10 to 20 KB` | Signature width conflicts (6.0 cm vs 4.0 cm) and format wording varies ("JPEG" vs "JPEG/JPG") — both recorded. Unlike CGL, this notice prints NO application-time Certificate of Disability upload (certificates are sought at Document Verification) and no thumb-impression alternative, so no such rules were created. Size-semantics limitation as for CGL. |
| SSC MTS & Havaldar 2026 | **Not published yet** (verified 2026-12-07) | — | No MTS & Havaldar 2026 notice exists on ssc.gov.in as of 2026-12-07 (the tentative calendar window passed without a notice; the latest MTS notice on the board is the 2025 cycle). No draft was written — the 2025 notice was not substituted. The SSC category page names the exam with an honest "not published yet" note, no requirements and no page. Re-run the research when SSC publishes the notice. |
| SSC GD Constable 2027 | **Not published yet** (verified 2026-12-07) | — | The SSC calendar lists the 2027 examination only as a tentative entry (advertisement expected September 2026, since delayed); no notice is on ssc.gov.in as of 2026-12-07 and the last GD notice is the 2026 cycle dated 01.12.2025. No draft was written — no earlier cycle was substituted. Same honest pending state on the SSC category page as MTS. Re-run when the 2027 notice is published. |

Verification (this machine, 2026-12-07): `npm run build` passed; `npm test` 170/170 passed across 16 suites (including new registry-fidelity coverage for all six drafts, Option B conversion of every new SSC signature range, the SSC category listing test covering all nine exams, and a CHSL combined-page render test); `git diff --check` clean. No deployment, migration or push performed.

## Banking section research and wiring (2026-12-07)

The remaining Banking examinations were researched from the official notification PDF on the authority's own site only (ibps.in for IBPS, sbi.bank.in for SBI, rbi.org.in for RBI) and wired into the same one-page flow through `frontend/src/modelB/draftProfile.ts` and registry entries in `frontend/src/modelB/profiles.ts`, alongside the already-wired IBPS PO/MT-XVI. The Banking category page now lists eight exams: six with researched requirement pages, and the two RBI exams in an honest "not yet verified" state with no requirements and no page. All five newly wired notifications share the IBPS/SBI upload pattern (scanned photograph, signature, left thumb impression, hand-written declaration, plus a live photograph captured on the portal); printed size ranges stay UNRESOLVED in the drafts and are enforced through the Option B adapter exactly as for IBPS PO. These remain researched drafts rendered as static frontend data, not Model B activations.

| Exam | Official notification | Extracted application-stage requirements | Source limitations |
|---|---|---|---|
| IBPS Clerk (CRP CSA-XVI) | Detailed notification dated 01.08.2026 (ibps.in); corrigendum dated 29.09.2026 updates vacancies only | Photograph JPG/JPEG, printed `20kb–50 kb`; signature JPG/JPEG, `10kb – 20kb`; left thumb impression jpg/jpeg, `20 KB – 50 KB`; hand-written declaration jpg/jpeg, `50 KB – 100 KB`; live photograph (portal capture); SSC/SSLC/10th certificate PDF, not exceeding 500 KB; conditional Clause K(ix) certificate PDF, not exceeding 500 KB | Research draft used non-standard document keys (photograph, left-thumb-impression, live-photograph, class-10-certificate) — normalized at wiring time to the adapter/IBPS PO conventions (photo, thumb-impression, live-photo, class10-certificate); certificate size wording normalized to `not exceeding 500 KB` (the notification's full sentence is preserved in the evidence excerpts) so the Option B cap applies as for IBPS PO. Pixel dimensions are printed as preferred values only. Exact bytes/endpoint inclusion unresolved, as for IBPS PO. |
| IBPS RRB Officer (CRP RRBs-XV) | Detailed notification dated 01.09.2026, revised PDF (ibps.in); corrigenda 09/15/21/25.09.2026 touch vacancies and the registration window only | Same five uploads as IBPS Clerk above, plus SSC/SSLC/10th certificate PDF ≤500 KB; conditional Clause J(ix) benchmark-disability certificate / UDID PDF ≤500 KB; conditional Clause J(x) specified-disability certificate PDF ≤500 KB | One common notification covers Officers and Office Assistants; the Officer and Office Assistant drafts were researched separately from it and agree on the upload set. The two drafts' internal cycle keys differ (`crp-rrb-xv` vs `crp-rrbs-xv`) — recorded as researched, not harmonized. Dimensions preferred-only; size semantics unresolved, as above. |
| IBPS RRB Office Assistant (CRP RRBs-XV) | Same common CRP RRBs-XV notification dated 01.09.2026 (ibps.in) | Same upload set as RRB Officer; the benchmark-disability rule is keyed `disability-certificate-udid` in this draft (vs `benchmark-disability-certificate` in the Officer draft) — both wired with their own condition prompts | Same limitations as RRB Officer. |
| SBI PO 2026 | Advertisement No. CRPD/PO/2026-27/09 dated 18.06.2026 (sbi.bank.in); corrigendum dated 01.07.2026 removed the CIBIL clause only | Photograph JPG/JPEG `20kb–50 kb`; signature JPG/JPEG `10kb to 20kb`; left-hand thumb impression jpg/jpeg `20 kb- 50 kb`; hand-written declaration jpg/jpeg `50 kb- 100 kb`; live photograph (portal capture). NO certificate upload at application stage (certificates only at interview/DV) | All pixel dimensions printed as "(preferred)" — recorded UNRESOLVED, never enforced. Size semantics unresolved, as above. |
| SBI Clerk (Junior Associates) 2026 | Advertisement No. CRPD/CR/2026-27/17 dated 11.08.2026 (sbi.bank.in) | Same five uploads as SBI PO (photo `20kb-50 kb`, signature `10kb - 20kb`, thumb `20 KB - 50 KB`, declaration `50 KB - 100 KB`, live photograph portal capture); no certificate upload at application stage | Research was read from the official Hindi-edition PDF of the same advertisement (the English edition is the same advertisement). Dimensions preferred-only; size semantics unresolved, as above. |
| RBI Assistant | **Not yet verified** (checked 2026-12-07) | — | A current advertisement exists ("Assistant – Panel Year 2025", 650 posts, applications 16 Feb–10 Mar 2026), but opportunities.rbi.org.in serves a JavaScript human-verification page and no official PDF could be read, so no specs were extracted and no draft was written. The Banking category page names the exam with an honest "not yet verified" note, no requirements and no page. Re-run when the official PDF can be read. Note: the current cycle is designated Panel Year 2025, not 2026. |
| RBI Grade B (DR) | **Not yet verified** (checked 2026-12-07) | — | Advertisement No. RBISB/DA/01/2026-27 dated 29.04.2026 (Panel Year 2026) exists and its official PDF was located on rbidocs.rbi.org.in, but the same human-verification challenge blocked reading it. No draft was written. Same honest pending state on the Banking category page as RBI Assistant. |

Verification (this machine, 2026-12-07): `npm run build` passed; `npm test` 178/178 passed across 16 suites (including registry-fidelity coverage for all five new drafts, preparation-method checks for the normalized IBPS Clerk keys, Option B conversion of every banking range and IBPS certificate cap, and the Banking category listing test); `git diff --check` clean. No deployment, migration or push performed.

## Railways section research and wiring (2026-12-07)

The Railway examinations were researched from official RRB sources only (rrbcdg.gov.in and official regional RRB sites), under the standing rule for this section: no profile is wired unless the official detailed CEN PDF itself is fetched and verified from an official RRB domain — mirror and coaching-site readings are never implemented. Only one of the five researched examinations met that bar. The Railways category page now lists five exams: RRB ALP with a researched requirement page, and four in an honest "not yet verified" state with no requirements and no page. The wired profile remains a researched draft rendered as static frontend data, not a Model B activation.

| Exam | Official notification | Extracted application-stage requirements | Source limitations |
|---|---|---|---|
| RRB ALP (Assistant Loco Pilot) | Detailed CEN No. 01/2026, fetched and verified from the official RRB Chandigarh site (rrbcdg.gov.in); indicative notice 21.03.2026; applications 15.05.2026–14.06.2026 | Live photograph (portal capture, §13.4); scanned signature JPG/JPEG only, printed 30–49 KB, minimum 140×60 px, 100 DPI (§13.5.1); conditional SC/ST certificate PDF, "less than 400 KB", only for candidates requesting a free train travel pass (§13.5.2); conditional Annexure-IX upload when the live photograph is not matched (§13.4, no format/size printed) | The signature size check's printed wording was normalized at wiring time from "Between 30 KB and 49 KB" to "30 KB – 49 KB" so the Option B adapter enforces the printed endpoints (the CEN's verbatim wording is preserved in the evidence excerpt and rule instructions). The SC/ST certificate's "less than 400 KB" is a strict bound the adapter's inclusive cap cannot express, so that check stays UNRESOLVED rather than being enforced loosely. A Corrigendum No. 1 dated 10.11.2026 (vacancies only) was reported in secondary coverage but not itself fetched from an official RRB site; no upload rule relies on it. Exact bytes/endpoint inclusion unresolved, as for other sections. |
| RRB NTPC | **Not yet verified** (checked 2026-12-07) | — | The current cycle was identified as CEN 06/2026 (Graduate, detailed CEN dated 07.10.2026) and CEN 07/2026 (Undergraduate, dated 14.10.2026), corroborated by an official PIB press release (PRID 2321873, 11.10.2026), but the detailed CEN PDFs could not be fetched from any official RRB site (the unified portal renders as a JavaScript page with no CEN links in fetched text; regional RRB homepages were stale crawls predating the CENs). Specs visible only in third-party mirrors were not used. No draft was written. Re-run when the official PDFs can be fetched (a live-browser session on rrb.indianrailways.gov.in is the likely route). The earlier source-reviewed NTPC UG CEN 07/2025 readings in this file remain research-only and were not wired. |
| RRB Group D (Level 1) | **Not yet verified** (checked 2026-12-07) | — | The current cycle is CEN 09/2025 (Level 1), published 31.01.2026 (confirmed via official RRB Ajmer / WCR corrigenda, which changed vacancies only), but the detailed CEN PDF could not be fetched — the fetch service returned upstream 429 errors on official RRB domains. Specs visible only in third-party mirrors were not used. No draft was written. Same honest pending state on the Railways category page. |
| RRB Junior Engineer | **Not yet verified** (checked 2026-12-07) | — | Third-party sources consistently name a Detailed CEN No. 04/2026 (JE/DMS/CMA; applications Aug–Sep 2026), and an official notification link for it exists on rrb.indianrailways.gov.in, but every official fetch failed or returned a stale crawl, and third-party summaries of its upload specs conflict with each other (signature reported as both 30–49 KB and 30–70 KB). No draft was written — nothing was taken from the conflicting summaries. Same honest pending state. |
| RRB CEN 09/2026 (Isolated Categories) | **Not yet verified** (checked 2026-12-07) | — | Per the standing instruction in this file, the earlier research for this CEN is draft-only because the official RRB PDF could not be fetched directly and some readings came from third-party copies; a fresh verification attempt in this run also failed (network error on the recorded official lead URL, then fetch-service 429s). Nothing from the mirror-based research was implemented. Same honest pending state. Re-run when the official PDF is fetched from an official RRB domain. |

Verification (this machine, 2026-12-07): `npm run build` passed; `npm test` 185/185 passed across 16 suites (including registry-fidelity coverage for the ALP draft, Option B conversion of the ALP signature range, the deliberate non-conversion of the strict SC/ST certificate bound, and the Railways category listing test); `git diff --check` clean. No deployment, migration or push performed.

## UPSC section research and wiring (2026-12-07)

The remaining UPSC examinations were researched from upsc.gov.in only, alongside the already-wired CDS (I) 2027. One further examination had a verified current official notice and was wired into the same one-page flow through `frontend/src/modelB/draftProfile.ts` and a registry entry in `frontend/src/modelB/profiles.ts`; the rest are unpublished or unverifiable and appear on the UPSC category page in honest pending states (with their UPSC-calendar notification dates where the calendar prints them), with no requirements and no page. The wired profile remains a researched draft rendered as static frontend data, not a Model B activation.

| Exam | Official notification (upsc.gov.in) | Extracted application-stage requirements | Source limitations |
|---|---|---|---|
| UPSC NDA & NA (I) 2027 | Examination Notice No. 3/2027 NDA-I, dated 02.12.2026 (F. No. 7/2/2026-E.1(B)) | Photograph upload in the Common Application Form (CAF) — no format, size or dimensions printed; signature sheet upload (three signatures, one below the other, black ink on plain white paper) — no format, size or dimensions printed; live photograph capture in the CAF (portal); photo-ID details entered in the URN Profile (details only, no ID-copy upload) | The notice refers applicants to separate document-upload instructions on the application portal for the photo/signature specifications, so both uploads' format/size checks stay UNRESOLVED — nothing was borrowed from older UPSC portal guides. The notice is internally inconsistent about certificates (§5(a) vs Note-9); no certificate rule was created, and the conflict is recorded in the draft's issues. One evidence URL as recorded by the research carries a file name ending "02122027.pdf" although the notice is dated 02.12.2026 — recorded as researched, flagged for a future link check. |
| CISF AC (Exe) LDCE 2027 | **Not yet verified** (checked 2026-12-07) | — | The examination is published (notification 25.11.2026; examination 14.03.2027; applications close 15.12.2026, 18:00) per the official listing, but fetches of upsc.gov.in hit upstream 429 errors and the notice PDF could not be read, so no specs were extracted and no draft was written. The UPSC category page names it with an honest "not yet verified" note. Re-run when the official PDF can be read. |
| Civil Services Examination 2027 | **Not published yet** (verified 2026-12-07) | — | No notification exists on upsc.gov.in yet; the official UPSC calendar schedules the common CSE/IFoS notification for 12 January 2027 (examination 22 May 2027). No draft was written — no earlier cycle was substituted. The UPSC category page names it with the scheduled date. |
| Indian Forest Service 2027 | **Not published yet** (verified 2026-12-07) | — | Published with the common CSE notification, scheduled 12 January 2027. Same treatment as CSE 2027. |
| IES / ISS 2027 | **Not published yet** (verified 2026-12-07) | — | No 2027 notice on upsc.gov.in (only the 2026 cycle); the UPSC Annual Calendar 2027 schedules the notification for 10 February 2027 (examination from 18 June 2027). Same honest pending state. |
| Combined Medical Services 2027 | **Not published yet** (verified 2026-12-07) | — | Notification date 03.03.2027 per the official Annual Calendar 2027 (Sl. No. 16). Same honest pending state. |
| CDS (II) 2027 | **Not published yet** (verified 2026-12-07) | — | Notification date 12.05.2027 per the official Annual Calendar 2027 (Sl. No. 21). Same honest pending state — the wired CDS (I) 2027 profile was not reused for it. |

Verification (this machine, 2026-12-07): `npm run build` passed; `npm test` 185/185 passed across 16 suites (including registry-fidelity coverage for the NDA draft, assertions that the NDA photo/signature sizes stay UNRESOLVED, and the UPSC category listing test); `git diff --check` clean. No deployment, migration or push performed.

## Thank-you page after Download All (2026-12-08)

Owner addition, 2026-12-08: after a Download All ZIP is built and handed to the browser from an exam requirements page, the applicant is taken to a dedicated thank-you page (`/thank-you`, `frontend/src/pages/ThankYouPage.tsx`). The navigation happens only on success — the flow was factored into an injectable `downloadAllZip` helper in `ExamProfilePage.tsx` (same pattern as `downloadReadyZip` in `modelB/policy.ts`): build → save → navigate; if the build throws, the applicant stays on the exam page with the existing fallback note and never sees the thank-you page. Option B validation and ZIP behaviour are unchanged.

The page follows the site's clean pattern (one centred card, one small line under the heading): a thank-you line with one emoji, then a "Share with your friends" section — a Share button using the Web Share API where available (falling back to copying the link), fallback share links for WhatsApp, Telegram and X, and a Copy Link button. The shared URL is the site's own runtime origin (`window.location.origin`), never a hard-coded domain, since hosting/domain are not final. Verification (this machine, 2026-12-08): `npm run build` passed; `npm test` 192/192 passed across 17 suites, including 7 new tests covering the page content (exactly one emoji), the share-target construction, and the download-flow behaviour (save before navigate; failure never navigates).

## Download + drafts layer (2026-12-09)

Built 2026-12-09 per the owner's 2026-12-08 directions (notebook findings and the My Drafts demo), on the combined exam page (`frontend/src/pages/ExamProfilePage.tsx`, every wired exam). Nothing about official specifications or validation outcomes changed.

Downloads: partial downloads are now allowed — the Download button builds a ZIP from every currently-eligible file (`buildEligibleZip` in `modelB/policy.ts`, an explicit-list builder reusing the same entry-safety checks: extension whitelist, non-empty, per-file and total size caps, safe names) instead of requiring every required document to be Ready. `buildReadyZip`'s strict all-ready contract is unchanged, so the legacy Dashboard behaves exactly as before. The button states the count: "Download all {N} documents" when every required upload document is Ready, "Download {N} ready documents" when only some are, and it stays disabled as "Download All (ZIP)" with the note "Add a document above to download." when none are. Portal-step documents are never ZIP items and never counted. A failed build stays on the exam page with the existing error note; success still goes to the thank-you page. File names are meaningful everywhere in this flow: individual downloads and ZIP entries are "{exam-slug}-{document-key}.{ext}" (e.g. "jee-main-photo.jpg"); the ZIP file keeps its per-exam "{exam-slug}-documents.zip" name.

Checklist report: after a Download All, the thank-you page (`/thank-you`) also shows a short checklist — one row per required upload document of that exam, "✓ {label} — Done" for the ones in the ZIP and "✕ {label} — Pending" for the rest. The exam page passes it in the router navigation state and stores it in sessionStorage as a fallback (read once and cleared by the thank-you page). A direct visit to /thank-you without that data shows the plain thank-you content, unchanged, including the ☺️ heading and share buttons.

Drafts: an applicant can save the documents they have prepared so far and return later without re-uploading. Drafts are stored locally in the browser in IndexedDB (raw wrapper, no new dependency — `frontend/src/drafts/drafts.ts`), keyed by exam slug: one draft per exam, saving again replaces it (never duplicates). A draft holds the exam slug and label, the save time, the uploaded files (Blob + file name) and the confirmation state. The exam page has an always-visible "Save Draft" button in the download bar, shows "Unsaved changes" when the page differs from the last save, restores a saved draft automatically on open ("Draft restored — saved {date}.") and re-validates restored files through the normal validation path — a draft never fakes a Ready state. Leaving safeguards: a best-effort `beforeunload` warning on tab close and a confirmation on in-app link clicks while dirty (react-router's `useBlocker` is not available — the app uses BrowserRouter, not a data router — so internal link clicks are intercepted directly); every prompt lets the applicant leave and discard. The new My Drafts page (`/drafts`, linked from the exam page and the footer Product column) shows one card per draft — exam label, "{done} of {total} documents" progress against the exam's required upload documents, saved date, expiry date, Resume and Delete (with confirmation), plus Delete all drafts (with confirmation). Drafts expire 30 days after saving: expired drafts are deleted when My Drafts or an exam page loads, cards show the expiry date, and at 3 days or fewer remaining a card warns "Expires in {X} days — save again to keep it."; saving again refreshes the 30 days.

Stated limitations (shown on the My Drafts page, and in short form beside Save Draft): drafts live only in this browser on this device; clearing browser data deletes them; private browsing may not keep them; storage space varies by browser and device; drafts do not sync to other devices; drafts are deleted automatically after 30 days; nothing is uploaded to any server — the drafts layer makes no network calls.

Verification (this machine, 2026-12-09): `npm run build` passed; `npm test` 209/209 passed across 19 suites (baseline 192/192), including new coverage for the partial ZIP and public file naming in `policy.test.ts`, the dynamic button wording, the checklist report (and its absence on a plain visit), the drafts logic against an in-memory store (one-draft-per-exam upsert, 30-day expiry and deletion on load, the 3-day expiring-soon threshold, progress counting), and the My Drafts card rendering.

## Final Phase 1 verification of exam requirements (2026-12-10)

Independent final verification of all 19 wired exam profiles: every requirement displayed to applicants was extracted from the profile definitions and matched against the official notice/bulletin it cites (18 of 19 cited PDFs opened and read in this pass; the SBI Clerk Hindi-edition PDF was opened and its Annexure-II read from the rendered pages, because its font encoding defeats text extraction). Full report: `PHASE1_VERIFICATION_REPORT.md` (delivered to the owner with this entry's patch; kept with the goal records). No new exams or categories were added, and the Notification Intelligence section is untouched.

Findings. The displayed checklists are accurate and officially supported: document identities, mandatory/conditional status, application-stage vs later-stage placement, formats and printed size ranges all matched the cited notices, and later-stage documents (SSC Selection Post experience certificates, CPO disability certificates, SBI certificates, DSSSB e-dossier documents, UPSC SSB/verification certificates) are correctly excluded everywhere. Conflicts inside official notices are recorded, not resolved by choosing one: the SSC signature-dimension conflict (6.0 cm vs 4.0 cm) is genuinely present in five SSC notices, and the UPSC §5(a) vs Note-9 certificate tension is recorded with no certificate rule created. The IBPS RRB open question is resolved in the profile's favour — the CRP RRBs-XV notification's own upload list includes the Clause J(ix) UDID card and Clause J(x) certificate, so both are application-stage uploads as shown.

Corrections applied with this entry (owner-approved 2026-12-10):
- **Preferred vs mandatory dimensions (banking).** In IBPS PO, IBPS Clerk, IBPS RRB PO, IBPS RRB Clerk, SBI PO and SBI Clerk, the notices print pixel dimensions as preferred values, but the drafts encoded them as UNRESOLVED mandatory checks, so a banking photo, signature, thumb impression or declaration could never reach Ready or enter the ZIP. The 48 width/height checks are now MACHINE checks with enforcement PREFERRED at the printed sizes (photo 200×230, signature 140×60, thumb 240×240, declaration 800×400): they are measured and reported as guidance, and a mismatch no longer blocks a document's mandatory readiness. The drafts' limitation notes were rewritten to say exactly this. DPI remains unverified — it is scanning guidance in the notices, and a displayed image cannot prove DPI.
- **RRB ALP mandatory minimum dimensions.** CEN 01/2026 §13.5.1 prints a mandatory minimum signature size of 140 × 60 px, previously left UNRESOLVED (the printed text lumps width and height together). The width and height checks are now MACHINE/MANDATORY minimum checks (≥140 px wide, ≥60 px high), so the ALP signature can reach Ready and a below-minimum signature now fails.
- **DSSSB identity-proof prompt narrowed.** The scanned photo-ID upload belongs to new OARS registration only, and only when Aadhaar is not used as ID (Advertisement 06/2026, Annexure-II). The condition prompt now asks: "Are you registering on the DSSSB OARS portal for the first time, without using Aadhaar as your identity proof?" The requirement, specs (jpg/jpeg, 15–60 KB, per-ID minimum resolutions, including the officially ambiguous "450 350" Passport figure) and conditional status were already accurate.
- **SBI Clerk sizes independently verified.** The four size ranges in the SBI Clerk profile (photo 20–50 KB, signature 10–20 KB, thumb impression 20–50 KB, handwritten declaration 50–100 KB) were read directly from Annexure-II of the official advertisement (Hindi edition, CRPD/CR/2026-27/17), where the numerals are printed in Latin digits on the rendered page; they match the profile exactly, as do the preferred dimensions. The evidence-edition limitation is closed for values; the draft's evidence summaries remain English summaries of the Hindi edition.
- **Byte-boundary behaviour (Option B) described as a convention.** Behaviour is unchanged — printed ranges are enforced at 1 kB = 1,000 bytes, endpoints inclusive, with the boundary warning in the 1,000/1,024 ambiguity band, and strictly worded bounds ("less than 400 KB") left unenforced — but the wording now names it as this page's checking convention rather than anything resembling an official rule: every profile's checks note now reads "Where a size is enforced, this page counts 1 kB as 1,000 bytes — that is this page's checking convention, not an official acceptance rule, because the {bulletin/notice/notification/advertisement} does not define the byte count", and the exam-page footer says the same. No authority defines the byte multiplier, endpoint inclusion or rounding, so exact byte-boundary enforcement remains a toolkit convention, disclosed to applicants, not an officially established acceptance rule.

Remaining limitations after this pass: (1) the UPSC portal's own "Instructions and FAQs" upload specifications, to which both UPSC notices refer applicants, are not part of the cited evidence and were not opened — the UPSC profiles correctly attribute no format/size to the notices themselves and stay UNRESOLVED; (2) exact byte semantics under Option B remain undefined by every authority (see above); (3) the SBI Clerk evidence is the Hindi edition of the advertisement — all values are now verified from it, but no English edition was used; (4) JEE Main research scope was Session 1 while the page is labelled "JEE Main" (owner ruling 2026-12-07) — no requirement mismatch was found against the 2027 bulletin.

Verification (this machine, 2026-12-10): `npm run build` passed; `npm test` 214/214 passed across 19 suites, including two data tests asserting the banking dimensions are MACHINE/PREFERRED at the printed sizes for all six banking profiles and that the RRB ALP signature minimums are MACHINE/MANDATORY, plus three behavioral regression tests running real files through the wired rules: a banking photo at non-preferred dimensions still reaches Ready, a banking photo at the preferred dimensions passes the guidance checks, and an RRB ALP signature below the mandatory minimum cannot reach Ready while one exactly at the minimum can. No deployment or push performed — delivered to the owner as a patch, checked with `git apply --check` against a clean checkout at `892b1be`.

### Reconciliation of the earlier Phase 1 status with the final verification (2026-12-10)

The section research and wiring entries above (2026-12-05 to 2026-12-07) remain the historical record; the statements below are the ones the final verification and its corrections supersede or close, so the current status can be read without guessing which entry wins:

- **Banking dimensions (Banking section table, 2026-12-07).** The SBI PO cell's "recorded UNRESOLVED, never enforced" and the "Dimensions preferred-only" cells for IBPS Clerk, IBPS RRB and SBI Clerk described the pre-correction encoding, under which banking image documents could never reach Ready. Current status: the printed preferred dimensions are measured as MACHINE/PREFERRED guidance in all six banking profiles; a mismatch is flagged but does not block mandatory readiness. The notices still print them as preferred only — that part of the earlier entries stands.
- **Size semantics (all section tables, 2026-12-07).** "Exact bytes/endpoint inclusion unresolved" / "size semantics unresolved" remains true of the authorities — no notice defines the byte multiplier, endpoint inclusion or rounding. What changed is the handling and the wording: printed ranges are enforced under Option B (1 kB = 1,000 bytes, endpoints inclusive, boundary warning in the ambiguity band) and every applicant-facing note now calls that this page's checking convention, not an official acceptance rule. Strictly worded bounds (RRB ALP "less than 400 KB") remain UNRESOLVED and unenforced, as recorded.
- **SBI Clerk evidence (Banking section table, 2026-12-07).** "Research was read from the official Hindi-edition PDF" is now closed for values: all four size ranges and the preferred dimensions were independently read from Annexure-II of that Hindi edition and match the profile. The draft's evidence summaries remain English summaries of the Hindi edition; no English edition was used.
- **RRB ALP dimensions (Railways section table, 2026-12-07).** The cell printed the CEN's mandatory minimum signature size (140×60 px) without an encoding status; the checks were in fact UNRESOLVED, so the signature could never reach Ready. Current status: mandatory machine minimum checks (≥140 px wide, ≥60 px high). Everything else in that cell stands, including the UNRESOLVED strict certificate bound and the unfetched Corrigendum No. 1 note.
- **UPSC evidence link (UPSC section table, 2026-12-07).** The NDA cell's "flagged for a future link check" on the evidence URL ending "02122027.pdf" is closed: the final verification opened that URL and the document is the genuine Notice No. 3/2027 NDA-I dated 02.12.2026; the file name is the Commission's own. UPSC photo/signature format and size checks remain UNRESOLVED because the notices print none, exactly as recorded.
- **DSSSB identity proof (evidence check, 2026-12-05).** The research already scoped the scanned photo-ID upload to new OARS registration without Aadhaar as ID; only the wired page's condition prompt was broader than that scope. The prompt now matches the research. No DSSSB requirement, specification or stage placement changed.
- **IBPS RRB certificate stage (Banking section table, 2026-12-07).** The table's upload set for RRB Officer and Office Assistant is confirmed as application-stage: the CRP RRBs-XV notification's own upload list includes the Clause J(ix) certificate/UDID card and the Clause J(x) certificate. No change to the table; the open question from the draft research is closed in the profile's favour.
- **Overall status unchanged.** The final verification establishes that the 19 wired checklists accurately reflect their cited official notices. It does not change the activation state recorded throughout this file — the profiles remain researched drafts rendered as static frontend data, not Model B activations — nor the earlier audit figures (workflow capability vs launch readiness, verified exact-scope journeys), nor the deployment hold. Verification of checklist accuracy is not launch approval.

## Phase 2 Prompt 1 — navigation findings fixed (2026-12-10)

Read-only navigation audit delivered first (`PHASE2_PROMPT1_NAVIGATION_AUDIT.md` with the goal records): all nine categories and 19 profiles reachable and correct, pending exams honest, with seven findings D1–D7. Fixes applied the same day, on top of the Phase 1 corrections, in the same patch loop; no exam requirements, profile data, categories or Model B behaviour changed, and Model B stays disabled by default.

- **D1 scroll management** (`frontend/src/scrollManager.ts`, wired in `App.tsx`): forward navigation scrolls to top, Back/Forward restores the saved position per history entry (`history.scrollRestoration` set to manual), hash navigation (`/#faq`, including direct first load) scrolls the target into view. Focus is never moved. The policy is DOM-free and unit-tested with a fake scroll environment; interactive browser scrolling was not verified in a real browser in this pass.
- **D2 unknown URLs**: the catch-all route no longer renders the homepage; it shows a not-found page with links to `/exams` and home. All valid routes and redirects preserved and route-tested.
- **D3 sitemap**: no canonical production domain is verified (hosting/domain deferred, deployment held), so no domain was invented. The placeholder-domain URLs were removed from `sitemap.xml` (now intentionally empty with regeneration instructions), `robots.txt` (Sitemap line removed) and `index.html` (canonical/og:url removed). **Deployment-dependent:** when the production domain is verified, regenerate the sitemap with absolute URLs for the homepage, `/exams`, category listings, `/exams/neet`, every `/exams/<slug>` profile and the static/tool pages, and restore the robots Sitemap line and canonical/og:url tags with the same domain.
- **D4 duplicate JEE page**: `JeeMainRequirements.tsx` was a thin wrapper delegating to `ExamProfilePage`, imported only by its test; the served `/exams/jee-main` route already renders `ExamProfilePage` with the registry entry. The wrapper was deleted and `JeeMainPages.test.tsx` now renders exactly the served component with exactly the registry entry — same assertions, no coverage lost.
- **D5 tab titles**: derived from the registry — all 19 profiles get distinct titles naming the exam (`{examName} Documents — Requirements & Preparation — Exam Document Toolkit`) on canonical and historic URLs; category pages name the category; unknown paths get a Page Not Found title; other page titles unchanged.
- **D6 empty category**: Other Entrance Exams (no profiles, no named pending exams) renders muted with a "No checklists yet" line on home and directory, derived from registry/pending data via `categoryHasChecklists`, still linking to its honest availability page. No exams added or invented.
- **D7 unknown-category heading**: now "Examination category not found", with the directory recovery link retained.

Verification (this machine, 2026-12-10): focused navigation tests, full frontend suite, TypeScript check, production build and `git diff --check` — results recorded in the delivery report for this patch. No deployment or push performed.

## Phase 2 Prompt 2 — checklist audit findings fixed (2026-12-10)

Read-only requirements/checklist audit delivered first (`PHASE2_PROMPT2_REQUIREMENTS_AUDIT.md` with the goal records): all 19 profiles render their definitions, conditional questions and N/A counts behave correctly, preferred checks never block, portal steps are never uploads, and no later-stage requirement is presented as an application upload. Two findings fixed the same day under owner policy; no exams, categories, official requirement values, navigation behaviour or Model B state changed.

- **D-1 consistent handling of unspecified technical requirements.** The same evidence situation (notice requires an upload but prints no format/size) previously blocked readiness forever for UPSC photo/signature and the RRB ALP SC/ST certificate size, while 14 confirmation-only rules (SSC disability/thumb, DSSSB photo/signature, APPSC certificate, RRB Annexure-IX) could reach Ready. One policy now applies to all 21 affected rules (the 19 above plus APPSC photo/signature, whose size is unstated): a readable file can be ready after explicit confirmation that the applicant checked the official instructions; technical compliance is marked "not verified by this toolkit" on the card, in the ready status line and in Details; no format/size/dimension/DPI value is invented; genuinely specified mandatory checks still block on failure and preferred guidance still never blocks. Implementation: `technicalUnverifiedAspects` + `RuleResult.technicalUnverified` in `frontend/src/modelB/policy.ts` (UNRESOLVED checks no longer block; an unverified rule without a satisfied confirmation is not ready), disclosure/status wording in `frontend/src/pages/ExamProfilePage.tsx`, and the official-instructions confirmation clause added to the 21 rules' confirmation text in their `docs/*-draft.json` definitions. Partial-download and ZIP behaviour preserved; unverified-but-confirmed files are ZIP-eligible like any ready file, still never described as technically validated.
- **D-2 UPSC resizing wording.** Cards without a printed size range no longer say "Resize your photo here." — they say "Prepare your photo here." The Photo Maker remains linked, without implying a validated target the notice does not state.
- **Defect found by the new interaction tests:** choosing a file never stored its validation result (the completion guard read the stale `files` state captured before the file was added), so a first upload stayed "We could not check this file" until "Check all files" was clicked. Fixed with a latest-files ref in `ExamProfilePage.tsx`; replaced-file protection is unchanged.
- **Regression tests:** `frontend/src/pages/ExamProfilePage.checklist.test.tsx` (42 tests) — all 19 profiles render their definitions with portal/upload separation; every conditional question through unanswered/Applies/Doesn't apply/Not sure/change/clear with progress totals; D-1 disclosure, confirmation wording invariant across all 21 affected rules, UPSC and DSSSB end-to-end ready-but-not-verified, policy-level readiness/ZIP eligibility; mandatory failure still blocks; preferred failure never blocks (24 banking rules); portal tick updates counts. Three existing tests that asserted the old permanent-block behaviour were updated to the owner policy (`policy.test.ts`, `jeeSessionOne.test.tsx`).

Verification (this machine, 2026-12-10): full frontend suite 298/298 across 28 files, `tsc --noEmit` clean, production build passed, `git diff --check` clean. No live-browser verification in this pass (jsdom interaction tests with a stubbed image decoder; real decoding remains browser behaviour). No commit, push or deployment performed — delivered to the owner as a patch against `local-work-2026-12-10` at `879fd57`.

### Phase 2 Task 3 — document preparation tools audit and fixes (2026-12-10)

Audited the image preparation tools (Photo/Signature/Thumb/Declaration
makers, SpecForm, exam-preset hand-off), the shared crop/encode pipeline
(cropMath, renderCore, encodeRange, worker + main-thread paths) and the
PDF toolkit size check. No profile or official requirement data changed;
mandatory/preferred/not-verified distinctions preserved; no tool claims
official acceptance (validation disclaimer unchanged).

Defects fixed:

- **Byte-convention mismatch:** the tools converted KB at 1 KB = 1,024
  bytes while exam pages enforce and disclose 1 KB = 1,000 bytes
  (Option B), so a maker file could pass its own validation yet fail the
  checklist (e.g. 204,800 bytes against a printed 200 KB maximum).
  SpecForm, the exam-preset hand-off, PDF inspect and `formatBytes` now
  all use 1 KB = 1,000 bytes; SpecForm states the convention.
- **Stale requirement context:** editing dimensions in the requirements
  form did not move the tool's output size (initialised once at mount).
  Output width/height now follow the specification.
- **Stale prepared file:** changing crop/settings/specification after
  Prepare left the old file downloadable, no longer matching the preview.
  Any edit now clears the prepared result, its validation report and its
  dashboard registration; the applicant prepares again.
- **Retry:** choosing the same file again after an error did not fire
  (input value retained). The file input now resets after each choice.
- **Remove image** added (clears image, result, report and errors) for
  cancel/retry and to drop retained file data on request.
- **Specification form validation:** non-positive/non-numeric entries are
  treated as "not specified" (never a zero target); minimum larger than
  maximum shows an inline warning; empty-field meaning is stated.
- **Unconfirmed starting dimensions** disclaimer now appears on all four
  makers, not only Photo Maker — defaults are never presented as exam
  requirements.
- **Accessibility:** slider and output-size labels are associated with
  their inputs; the crop preview canvas and original image carry
  descriptive labels.
- **Minimum-only JPEG encoding** retries once at the highest quality
  before honestly reporting below-minimum; files are still never padded.

Follow-up review (same day) found the six slider labels' `htmlFor`
values carried a stray `$` (`tool-$zoom-…`) and did not match their
input ids; fixed, with a regression test asserting every slider label
resolves to its input and no label in the tool dangles. The same review
traced the preview/export pipeline: preview and Prepare both call the
shared painter (`renderCore.paintCropped`) with identical options
(target size, crop aspect, transform, flatten, brightness/contrast);
the preview copies that render to the visible canvas. A deterministic
jsdom test records the paint-operation sequence and dimensions issued
for the final preview render and for the prepared export under
non-default zoom/rotation/offset/brightness and asserts they are
identical. That verifies issued geometry, not rendered pixels.

Verified: 310/310 tests across 29 files (12 new in
`frontend/src/components/ImageTool.test.tsx`: requirement sync, preset
KB conversion, formatBytes convention, unconfirmed-defaults wording,
spec-form validation, stale-result clearing, reset/remove/retry,
PDF/unknown/oversized handling, crop geometry/aspect, encode byte
boundaries), `tsc --noEmit` clean, production build passed.

Limitations: tests stub canvas/Image primitives in jsdom. Tested:
issued crop geometry/dimensions/paint operations (preview vs export),
encode byte-boundary logic, label association, file-type/size guards.
Not verified and not claimed: real pixel-level output, EXIF orientation
handling, worker-vs-main-thread output equivalence, drag-and-drop, and
actual downloaded-file contents — these still need manual browser
testing on a real device.
Rotation is limited to ±45° (fine straightening); a sideways photo
relies on browser EXIF auto-orientation. Zoom is cover-crop only
(no fit-with-letterbox mode), by existing design.

### Phase 2 Prompt 4 — upload and technical validation (2026-12-10)

Audited the upload/validation workflow across all 19 profiles: per-card
file mapping, replacement, conditional applicability, policy validation
(format, exact byte boundaries at 1 kB = 1,000 bytes, dimensions,
readability, empty/corrupt/oversized handling), readiness/ZIP gating,
and local-only processing (no document upload path exists in the exam
page; drafts stay in IndexedDB on-device; ZIP/download names never use
the uploaded filename). Mandatory/preferred/conditional/not-verified
distinctions and the Prompt 2 confirmation policy are unchanged; no
official requirement data changed; validation is never presented as
official acceptance.

Issues found and fixed in `ExamProfilePage.tsx`:

- **No way to remove an uploaded file** — only replace. Added a
  per-card "Remove file" that clears the file, its validation result,
  its confirmations and readiness contribution.
- **No validating state** — while checks ran, the card read "We could
  not check this file", indistinguishable from failure. Cards now show
  "Checking your file…" until validation for the current file resolves.
- **Selected file not identified** — the card never showed which file
  was assigned, making wrong-card mistakes hard to spot. Cards now show
  "Selected: {name} ({size})".
- **Draft-restore race** — restored validations were written wholesale
  after an async gap and could overwrite the validation of a file the
  applicant chose during restore. Restore now merges only entries whose
  file is still current.
- **Rapid-replacement guard tightened** — a late-finishing older
  validation is discarded unless its file is still the card's current
  file (previously also accepted when it matched a stale stored result).
- **File-picker filter** — `accept` now derives from the verified
  FORMAT check where one exists; unspecified formats stay unfiltered.
  The picker also carries a per-requirement aria-label.

Verified: 324/324 tests across 30 files (14 new in
`frontend/src/pages/ExamProfilePage.upload.test.tsx`: card mapping and
multiple uploads, removal, replacement clearing confirmations, accept
filter, empty/corrupt/wrong-format, exact size boundaries
9,999/10,000/200,000/200,001 bytes, oversized-beyond-inspection-limit
not labelled an official failure, validating state, rapid-replacement
race, ZIP gating with individual-download preservation, conditional
change after upload, all-19-profiles evaluate not-ready with no files).
Focused test corrections (same day): the race test now holds the older
file's decoder unresolved with explicit deferred promises — both files
pass size checks, the newer validates first, the older then resolves
with failing dimensions and must not overwrite the newer result or leave
the validating state stuck; the conditional test uploads to the SSC CGL
thumb-impression requirement, verifies readiness contribution, removal
from the denominator when it no longer applies, and restoration when it
applies again (actual behaviour: the file is preserved across the answer
change, its confirmation is cleared, so it needs re-ticking before it is
ready again); a removal-during-validation test verifies a pending
result never reappears after the file is removed.
`tsc --noEmit` clean, production build passed, `git diff --check` clean.

Limitations: jsdom tests stub image decoding (`createImageBitmap`), so
real browser decoding, EXIF orientation, actual PDF parsing of real
certificates, drag-and-drop (not offered on exam cards), and object-URL
lifecycle in a real browser remain manual-verification items. Exam
cards create no object URLs; downloads revoke theirs after handoff.

### Phase 2 Prompt 5 — readiness calculation (2026-12-10)

Traced readiness from validation + conditional answers through
`evaluateChecklist` to the displayed progress count, card status text
and ZIP button, across all 19 profiles. Model confirmed: required
ready/blocked, conditional unanswered (stays in the denominator with
"Answer the question first" on its card — transparent, never silently
counted ready), not-applicable (excluded from the denominator),
technically unverified + applicant-confirmed (ready, labelled as not
verified), preferred guidance (never blocks). No OPTIONAL-requiredness
rules exist in the 19 profiles; "preferred" exists at check level
(banking dimensions). Partial-download behaviour unchanged; readiness
wording never implies official eligibility or acceptance (the
not-a-guarantee disclosure stays on every exam page).

Inconsistencies found and fixed:

- **Card/count/ZIP disagreement on preferred failures:** a banking
  document whose mandatory checks passed but whose preferred dimensions
  differed counted as ready and enabled the ZIP, yet its card read
  "Needs changes". `RuleResult` now carries `preferredWarning`, and a
  ready card reads "Ready — a preferred size differs. Open Details to
  see the guidance." The same applied to preferred checks that could
  not be checked, which previously fell through to "We could not check
  this file" on a ready document.
- **Optional-document ZIP gating:** ZIP eligibility for OPTIONAL rules
  required every check (including preferred) to pass, contradicting
  "preferred never blocks". It now gates on mandatory checks only. No
  current profile has OPTIONAL rules, so this is a latent-consistency
  fix with no visible change today.

Verified: 336/336 tests across 31 files (8 new in
`frontend/src/pages/ExamProfilePage.readiness.test.tsx`, asserting
displayed counts/status/ZIP state: all-19 initial denominator equals
rule count with zero ready and ZIP disabled; no-conditional profile
(SBI PO); preferred failure ready-with-warning + count + ZIP; mandatory
failure blocks card, count and ZIP together; unverified-confirmed
ready only after confirmation and un-readies immediately when cleared;
replacement with a failing file and removal both drop readiness
immediately; not-a-guarantee disclosure present), `tsc --noEmit`
clean, production build passed, `git diff --check` clean.

Focused corrections (same day): synthetic OPTIONAL-rule policy tests
cover the ZIP-gating branch no catalogue profile exercises (mandatory
pass + preferred failure stays ZIP-eligible and is not a blocker;
mandatory failure is not eligible). Preferred AWAITING_CONFIRMATION is
unreachable in the current catalogue — all 48 preferred checks are
banking WIDTH_PX/HEIGHT_PX machine guidance — but reachable in the
model via a preferred applicant-confirmation check; `preferredWarning`
now includes that outcome, with `preferredConfirmationOutstanding`
driving the specific card text "Ready — preferred guidance needs
confirmation. Open Details." instead of silently plain "Ready", covered
by synthetic policy and displayed-card tests. No OPTIONAL or preferred-
confirmation rules were added to the catalogue.

Limitations: jsdom stubs image decoding; real browser decoding and
actual ZIP file contents remain manual-verification items. Unanswered
conditional items remaining in the denominator is the existing
transparent behaviour, retained deliberately.

### Phase 2 Prompt 6 — individual & ZIP downloads (2026-12-10)

Audited individual downloads, ZIP assembly, filenames, readiness
consistency (Prompt 5 logic reused, no parallel calculation), and
object-URL cleanup. Confirmed already correct: individual downloads
hand over the exact uploaded bytes under "{exam-slug}-{document-key}"
names from the detected format; ZIP contains exactly the
readiness-eligible files (blocked/unconfirmed excluded, confirmed
technically-unverified included, preferred guidance never blocks),
with safe unique deterministic entry names, duplicate/unsafe-entry
rejection, per-file and total size caps, empty-ZIP prevention, and
predictable "{exam}-documents.zip" filenames; confirmations clear on
replace/remove; processing stays local, object URLs are revoked after
download handoff.

Finding fixed (low severity): when the detected format was unknown,
the individual-download fallback carried any extension from the
original filename onto the file (e.g. "jee-main-photo.exe").
Correction (same day, owner review): the extension is now derived
from the validated/detected MIME type via `downloadMimeFor`, which
detects the format from the file's actual bytes when no validated
result exists — the original filename and browser-supplied type are
never trusted, so JPEG bytes named scan.pdf download as .jpg and PDF
bytes named photo.jpg download as .pdf, bytes unchanged, and unknown
formats get no invented extension. Applied on the exam page and the
legacy applicant journey's ordinary downloads; ZIP behaviour
unchanged.

Verified: 344/344 tests across 32 files (8 new: policy-level ZIP
contents/extracted bytes identical to uploads, empty/duplicate/unsafe
ZIP rejection, unconfirmed-unverified excluded vs confirmed included;
page-level individual download exact bytes + safe name + object-URL
revocation, mislabelled-extension correction (JPEG-as-.pdf and
PDF-as-.jpg, bytes unchanged, unknown format gets no extension),
exam-page ZIP containing only the
ready document with the unconfirmed one excluded), `tsc --noEmit`
clean, production build passed, `git diff --check` clean.

Limitations: downloads are captured at the anchor/object-URL boundary
in jsdom and ZIP extraction is verified with JSZip in-process; a real
browser download and extraction with an OS archive tool remain manual
verification items.

### Phase 2 Prompt 7 — cross-device & accessibility (2026-12-10)

Audited responsive layout and accessibility across the shell, exam
pages, preparation tools and download actions. Already in place and
verified: 44px buttons/inputs/nav links, visible `:focus-visible`
outline, reduced-motion support, warning-text contrast correction,
labelled navigation landmarks, mobile menu with aria-expanded/controls,
heading hierarchy, labelled file inputs/sliders/selects, status text
never conveyed by colour alone.

Findings fixed:

- **Skip link** added ("Skip to main content", visible on focus) to the
  existing main landmark.
- **Touch targets:** chips (PDF-tool tabs, category filters) raised
  36px -> 44px; footer links given 44px targets; confirmation and
  portal-step checkbox labels given 44px rows with 20px checkboxes;
  range sliders and `details` summaries given 44px hit areas in the
  design system.
- **Mobile menu** closes on Escape from anywhere inside the header
  (menu button or a focused navigation link), returning focus to the
  menu button. Correction after owner review: the first version only
  handled Escape on the button itself; regression test opens the menu,
  focuses a link, dispatches Escape, and asserts the menu closes,
  `aria-expanded` is false, and focus returns to the button.
- **Progress bar** now carries `aria-valuetext` ("X of Y checklist
  items ready") so counts are announced, not just percentages.
- **Test hardening:** upload/readiness/checklist/download test helpers
  poll until validation settles instead of fixed sleeps, and the vitest
  timeout is raised to 20s: the default 5s timed out under parallel
  load and cascaded into following tests. Full suite green twice
  consecutively after the change.

Verified: 352/352 tests across 33 files (8 new in
`frontend/src/pages/accessibility.test.tsx`: skip link + landmarks,
mobile-menu aria state, accessible names on every button/link, heading
hierarchy, progressbar valuetext, labelled inputs with 44px targets,
design-system target/focus/reduced-motion rules), `tsc --noEmit`
clean, production build passed, `git diff --check` clean.

Limitations: structural/jsdom checks only. Real-device layout,
screen-reader announcements, keyboard-only completion in a real
browser, and zoom/reflow behaviour remain manual verification items
and are not claimed as verified.


### Phase 3 Prompt 1 — IndexedDB transaction reliability (2026-12-11)

Root cause of the false-success bug: draft writes resolved on
individual request success, not transaction commit. A request can
succeed and the transaction still abort (quota, commit failure), so
the page could report "Draft saved on this device." for a write that
never committed, and the connection closed before commit was known.

Fix in `frontend/src/drafts/drafts.ts`: `withStore` now settles with
the transaction — resolves on `tx.oncomplete`, rejects on
`tx.onerror`/`tx.onabort` with the actual `tx.error` propagated
(QuotaExceededError stays identifiable by name). Reads still return
their request result but reject on transaction failure instead of
silently returning. The database connection closes only after the
transaction settles. `createIndexedDbDraftStore` accepts an injectable
`openDb` (default unchanged) so tests can drive events
deterministically; the DraftStore interface is unchanged.

Review correction (same day): the request is now created
synchronously in the same task as the transaction, with no await
between transaction creation and request scheduling, so the
transaction cannot go inactive before the request is scheduled. The
result is captured from the request success event; the operation
still settles only on transaction completion; a request failure is
captured and rejects with the original request error once the
transaction settles, so the connection never closes mid-transaction.
`tx.onerror` likewise only captures: a request error bubbles through
the transaction before the abort event, so settling on `tx.onerror`
would close the connection early; only `oncomplete`/`onabort` settle.

Regression tests (8 new in `drafts.test.ts`, fake IndexedDB with
explicit event ordering): resolve only after commit (event order
asserted, close last); request-success-then-abort rejects; transaction
error rejects; QuotaExceededError propagates; delete and clear
failures reject; request failure rejects; database open failure
rejects for read and write. Event order asserted: request created
synchronously, then request success, transaction complete, close.

Remaining limitations: mocked-event tests only — real-browser
IndexedDB commit/quota/private-browsing behaviour is not verified.
Corrupt-record handling, conditional-answer persistence, and detailed
user-facing storage errors are later Phase 3 prompts, not done here.

### Phase 3 Prompt 2 — corrupt draft record validation (2026-12-11)

Audit finding: stored draft records were trusted as typed. A malformed
record (older schema, partial write, tampering) could crash My Drafts
rendering (`draftProgress`/`Object.keys` on missing `files`), be
silently ignored on restore, or never expire (non-numeric `savedAt`).

Fix: one shared runtime validator, `isValidDraftRecord` in
`drafts.ts`, applied on every read path (`loadDraft` for exam-page
restore, `listDrafts` for My Drafts — the only two consumers of
`get`/`all`). Rules: non-null non-array object; non-empty string
`slug`; string `label`; finite numeric `savedAt`; `files` a plain
object whose every entry has a real `Blob` and non-empty string
`name`; `confirmations` a plain object with boolean values only.

Policy: a corrupt record is never presented, never partially restored,
and is removed from storage so it cannot break future loads; other
valid drafts remain accessible. If removal fails, the failure is
logged (console.warn) and the record stays excluded — the page never
crashes and valid drafts are never deleted because another record is
corrupt. Malformed data is never converted into a valid-looking draft.

Tests: 24 new in `drafts.test.ts` (21 corrupt shapes, incl.
Date/Blob/Map as `files`/`confirmations` and out-of-range timestamp; rejected +
removed + not restored; valid-alongside-corrupt listing; removal
failure tolerated with warning; valid draft loads normally).
Prompt 1 transaction tests preserved.

Remaining limitations: synthetic fixtures against the in-memory store;
real-browser IndexedDB corruption behaviour not verified. Corrupt
records with missing or non-string slugs are excluded from results
but cannot be removed through the current key-based DraftStore API;
corrupt records with any string slug, including an empty string, have
cleanup attempted; cleanup failure does not prevent valid drafts from
being listed. Restore race and conditional-answer persistence remain
later prompts.

### Phase 3 Prompt 3 — draft restore race condition (2026-12-11)

Root cause (traced, real): the restore effect assigned restored files
wholesale — `filesRef.current = restoredFiles; setFiles(restoredFiles);
setConfirmations(draft.confirmations)` — when the async load
completed. A file chosen while the draft was still loading was
overwritten and lost; only validations were merged.

Fix in `ExamProfilePage.tsx`: restore now merges, guided by an
explicit touched-keys set recorded by the file choose/remove and
confirmation handlers since mount. Touched documents/confirmations
are newer than the restore and win; only untouched ones are restored.
Dirty is cleared only when nothing was touched, and validation runs
only for restored files that were actually kept. The page accepts an injectable `store` prop (default
the shared draft store) so restoration timing is testable
deterministically. No schema, transaction, or validation changes —
Prompt 1 and Prompt 2 behaviour intact.

Regression tests (7 new in `ExamProfilePage.restore.test.tsx`,
controlled-promise store, microtask-flush synchronization — no
sleeps): normal restore; file selected during restore wins; replacing
a file during restore keeps the replacement; partial interaction
(modified preserved, untouched restored); confirmation changed during
restore not overwritten by saved false; restore failure leaves user
files intact; repeated renders during restore do not duplicate or
overwrite.

Remaining limitations: jsdom with stubbed image decoding; real-browser
restore timing not verified. Conditional-answer persistence is
Prompt 4, not done here.

### Phase 3 Prompt 4 — persist conditional answers in drafts (2026-12-11)

Root cause: drafts stored files and confirmations only; conditional
answers (`Record<string, boolean | string>`, true/false or the exam's
not-sure sentinel) lived in page state and were lost on leaving.

Data model: `ExamDraft.answers?` added, optional for backward
compatibility — older drafts without answers load normally and restore
files/confirmations with default answer state. Explicit Save Draft
now stores the current answers with files and confirmations (same
transaction guarantees); one draft per exam unchanged; no autosave.

Validation policy: a malformed answers field (non-plain-object, or
values other than boolean / the '__not-sure__' sentinel shared by
every profile — arbitrary strings are malformed) is dropped on read by
`sanitizeDraftAnswers`, preserving valid files and confirmations;
malformed values are never treated as valid answers and never crash
restore or My Drafts. Core record validation (Prompt 2) unchanged.

Restore: answers merge per field; `answerQuestion` records
`answer:{key}` in the touched set, so an answer changed during
restoration wins and untouched answers restore. Dirty is not cleared
after user interaction. Restored answers drive conditional
requirements/readiness through the existing evaluation.

Tests: 4 new draft tests (persist/restore exact values + re-save
updates one draft; older draft without answers; boolean/sentinel
valid, unsupported string dropped; malformed answers dropped, other
drafts survive) and 4 new restore tests (saved answers update
requirements; changed answer wins while untouched restores;
answers-only draft restores; dirty remains set after interaction
during restoration, proven by the leave-confirmation prompt).
Deterministic, no sleeps.

Remaining limitations: jsdom with stubbed decoding; real-browser
IndexedDB round-trip not verified.

### Phase 3 Prompt 5 — storage error handling & save-state reliability (2026-12-11)

Issues confirmed: save had no in-progress state and no duplicate
guard (double-click ran concurrent writes); every save failure showed
one generic note; My Drafts load failure rendered as "No drafts yet";
delete/delete-all failures were unhandled rejections with no message.

Changes:
- `storageErrorMessage(error, action)` in `drafts.ts` classifies
  quota (storage full, free space, retry), unavailable/blocked
  (InvalidState/Security/NotSupported/open failure), and generic
  save/load/delete failures into safe actionable messages. Raw
  exception text never reaches the UI; originals are console-logged.
- Exam page save: "Saving draft…" note + disabled "Saving…" button
  while in flight, ref guard prevents concurrent saves, success only
  after commit (Prompt 1), failure keeps dirty + all work and allows
  retry.
- My Drafts: load failure shows an alert + Try again (never the empty
  state); failed delete/delete-all keeps drafts visible with an error;
  list updates only after deletion succeeds. Confirmation and focus
  behaviour unchanged.

Correction: a user-change revision counter (bumped by every
file/confirmation/answer handler) is captured at save start; success
clears dirty only if the revision is unchanged, so edits made during
an in-flight save keep the page dirty. Editing is not disabled while
saving.

Tests: error classification unit test; save progress/duplicate-block/
success-after-commit; quota failure keeps work, retry succeeds;
answer/file edit during in-flight save keeps dirty (leave prompt
fires), clean save clears it; My
Drafts load-failure-not-empty + retry, failed delete, failed
delete-all. Deterministic controlled promises, no sleeps.

Remaining limitations: mocked stores; real-browser quota/private-mode
behaviour not verified.

### Phase 3 Prompt 6 — IndexedDB lifecycle reliability (2026-12-11)

Inspection: every operation opened a fresh connection and closed it
after its transaction; `onblocked` and `onversionchange` were
unhandled, so a blocked open could wait forever with no feedback.

Changes in `drafts.ts`: `createDatabaseOpener` caches one shared
connection promise — concurrent callers share a single opening. A
blocked open rejects with `DraftStorageBlockedError` (identifiable by
name) and clears the cache, so retry after the blocking tab
closes/refreshes succeeds; the UI message says exactly that (Prompt 5
error handling, new blocked category). A failed open never leaves a
rejected promise cached. `onversionchange` closes the connection and
clears the cache; the next operation reopens. Schema/version
unchanged, no migrations. Transactions still settle per Prompt 1;
the connection now closes on versionchange rather than after each
operation, never mid-transaction.

Attempt identity guards the blocked race: rejecting the promise does
not cancel the underlying open request, so a late success from a
blocked attempt closes its connection immediately instead of leaking
an orphan, and late events never clear a newer retry's cache.

Tests: 6 new lifecycle tests (shared/cached opening; blocked rejects
+ retry succeeds; failed open not cached + retry; versionchange
closes + reopen; late success after blocked closes orphan, retry
unaffected; late error does not clear retry cache). Prompt 1 event-order tests updated for the cached
connection (no per-operation close).

Remaining limitations: fake request/connection tests; real multi-tab
blocked/versionchange behaviour not verified in a browser.

### Phase 3 Prompt 7 — unsaved-changes navigation protection (2026-12-11)

Root cause: the app used BrowserRouter (not a data router), so
useBlocker was unavailable; only beforeunload and anchor clicks were
guarded. Back/Forward and programmatic navigation could silently
discard unsaved work.

Approach: main.tsx now creates a data router
(createBrowserRouter with a catch-all route rendering App; the
existing Routes tree is unchanged). ExamProfilePage uses useBlocker
(dirty) when inside a data router — covering Back, Forward, links and
programmatic navigation through one mechanism — prompting with the
existing confirmation; Stay resets the blocker (page and work
intact), Leave proceeds exactly once. Anchor interception remains as
fallback outside a data router; beforeunload unchanged; dirty
mechanism unchanged (Prompt 5 revision behaviour preserved).

Tests: 5 new in ExamProfilePage.navigation.test.tsx through a real
createMemoryRouter data router (clean programmatic navigation without
prompt; dirty Back Stay/Leave; Forward/programmatic Stay/Leave; link
blocked on Stay; failed save keeps guard, successful save clears it).
A minimal Request stub works around jsdom/Node AbortSignal mismatch.

Remaining limitations: jsdom + memory history, not real-browser
history; production data-router behaviour needs manual browser
verification (Back/Forward buttons, refresh, deep links).

Review corrections (2026-12-11): blocker refactored into a
NavigationBlocker component rendered only inside a data router,
calling useBlocker unconditionally (no conditional hook, no lint
suppression). Forward test now uses a genuine history sequence
(future entry, Back clean, dirty, navigate(1) Stay, navigate(1)
Leave); programmatic navigation tested separately. Repeated-attempt
test: three cancelled navigations keep page/work, later Leave
proceeds, one Back returns (no duplicate entries). Note: native
window.confirm is synchronous/modal, so a second navigation attempt
while a confirmation is pending cannot occur in a real browser; the
router-level repeated-attempt behaviour above is the closest
meaningful coverage. 7 navigation tests.
Beforeunload regression test added: guard inactive when clean,
preventDefault while dirty, inactive again after successful save
(returnValue setter spy asserts '' plus defaultPrevented).
8 navigation tests.

## Phase 4 — Mobile-First (Prompt 1 baseline audit, 2026-12-11)

Audit only; no source changes. Inventory from code: 19 exam profiles
(each at /exams/<slug> plus /requirements and /prepare aliases),
NEET waiting page, tools: photo, signature, thumb, declaration,
PDF tools, custom spec; My Drafts, thank-you, static pages, admin.
Pages are lazy-loaded; shared: ExamProfilePage, ImageTool/SpecForm,
policy/validation, drafts store.

Measured baseline (production build, this machine): dist 1.6 MB;
main chunk index 616.84 kB (gzip 126.11 kB) loaded on every page;
es chunk 438.16 kB (gzip 181.20 kB); jszip 97.57 kB (gzip 30.33);
Admin 60.90 kB; ExamProfilePage 18.63 kB. No Lighthouse/CWV/device
measurements exist yet — LCP/INP/CLS targets are references only.

Findings (severity, confirmed/suspected):
- M1 High/Performance/confirmed: main chunk 617 kB on first load
  (all 19 profile JSONs + Home + directory + static pages eager in
  App.tsx). Mobile 4G parse cost; split profiles/static pages.
- M2 High/Performance/suspected: es chunk 438 kB — identify owner
  (likely PDF/validation deps) and ensure it is not on the critical
  path for exam pages that never open PDF tools.
- M3 Medium/Accessibility/confirmed: base font-size 14px and muted
  text #98a2b3 on light backgrounds (~2.9:1) below WCAG AA 4.5:1
  for small text; secondary #667085 borderline.
- M4 Medium/Mobile UX/suspected: no 100dvh/safe-area handling found;
  sticky bottom action bar may collide with mobile browser chrome /
  home indicator — needs device check.
- M5 Medium/Reliability/suspected: mobile download behaviour
  (iOS Safari blob downloads, ZIP save location) unverified on
  device; thank-you page assumes hand-off succeeded.
- M6 Low/Accessibility/confirmed: status text uses role=status in
  several places (good); no aria-live regions elsewhere; save/
  download announcements rely on visible text — screen-reader check
  still manual.
- M7 Low/Mobile UX/confirmed: touch targets fixed in Phase 2
  Prompt 7 (44px); inputs lack inputMode on applicant pages
  (only admin/notification picker) — numeric fields get full
  keyboard.
- M8 Low/Performance/confirmed: Inter variable font ships 7 subset
  woff2 files; browsers fetch only needed subsets, low impact.

Confirmed vs suspected: bundle sizes, contrast, font size, lazy
routes measured/read from source. Layout overflow, dvh/safe-area,
iOS downloads, INP on low-end Android: suspected, need device.
Manual testing still required: physical Android + iOS, screen
reader (TalkBack/VoiceOver), keyboard-only full workflow, 200%
zoom reflow, landscape.

Recommended order: Prompt 2 = M1/M2 bundle splitting (biggest
mobile win, measurable); Prompt 3 = M3/M7 readability + input modes
+ M4 safe-area; Prompt 4 = device verification pass (M5/M6) and
Lighthouse baseline on deployed URL.

Audit review corrections (evidence, 2026-12-11):
- M1 confirmed: App.tsx:11 imports EXAM_PROFILE_ENTRIES from
  modelB/profiles.ts, which statically imports 18 docs/*-draft.json
  (lines 1-18) + JEE profile; App also eager-imports Home,
  ExamDirectory, StaticPages, ThankYouPage, NeetPage. Initial load
  needs only slug/label/category metadata for routing/directory,
  not full requirement data. Safest split: metadata-only registry
  in main chunk, per-exam profile data lazy-loaded with
  ExamProfilePage route. Not implemented.
- M2 confirmed owner: es chunk (438.16 kB raw, 181.20 kB gzip)
  contains pdf-lib + fontkit (PDFDocument/fontkit markers in built
  chunk). Reached via processing/pdf.ts and validation/validate.ts;
  dist/index.html references only the main index chunk, so es is
  NOT in initial HTML; it loads with lazy routes that import PDF
  validation/processing (exam page validation, PdfTools). Exact
  per-route fetch timing needs browser network verification before
  optimizing.
- M3 corrected: 14px is body base (index.css:40), not a WCAG
  violation by itself — readability improvement only. Contrast
  calculated: #98a2b3 on #ffffff 2.58:1, on #f7f8fa ~2.44:1 —
  confirmed AA failure where used for small text (placeholder,
  muted labels). #667085 on #ffffff 4.97:1 (pass), on subtle
  backgrounds 4.43-4.72:1 (borderline/fail on tinted surfaces).
- M6 corrected: role=status on readiness summary, per-document
  status, selected-file line, applicability messages, save state,
  unsaved-changes and draft note (ExamProfilePage 689-902);
  role=alert for save errors; MyDrafts status lines. Not announced:
  ZIP/download completion (page navigation to thank-you instead),
  individual download, validation detail changes inside Details.
  Impact: SR users may miss download completion; manual SR testing
  still required.
- M7 corrected: applicant numeric fields are SpecForm width/height/
  min-KB/max-KB type=number inputs (SpecForm.tsx:87-102) — benefit
  from inputMode="numeric"; no telephone/text applicant fields
  exist. Touch targets: .btn-primary/.btn-secondary/.btn-ghost/
  .input/.chip all min-h-[44px] in index.css:110-160 (verified in
  source, attribution not assumed).
### Phase 4 Prompt 2 — bundle optimization (2026-12-11)

M1: new modelB/profileMeta.ts (slug/scopeLabel/examName/
categoryPath/sourceDescription for 19 exams, sync test vs full
profiles). App.tsx routes/titles and ExamDirectory use metadata;
ExamProfilePage takes slug and dynamic-imports profiles.ts only
when an exam opens (loading + failure states; entry prop kept for
tests). Measured: main chunk 616.84 kB/126.11 gzip ->
295.87 kB/92.52 gzip (-52% raw, -27% gzip). profiles chunk
321.00 kB/33.41 gzip now loads only on exam pages (all 19 profiles
together; per-exam splitting remains a future opportunity).
M2: pdf-lib already dynamic in validation/validate.ts:445 and
static only in lazy PdfTools route; es chunk (438.16/181.20 gzip)
not in initial HTML and not needed for ordinary exam browsing —
no change made, per evidence.
No LCP/INP/CLS claims without browser measurement.
Corrections: metadata labels verified literal '&' (no HTML
entities; guard test added). Unknown slug now shows not-found
state instead of indefinite loading; import failure shows same
clear message. Loading behaviour from build output only (browser
Network unverified): index.html loads main chunk only; exam page
adds ExamProfilePage + profiles chunks (all 19 profiles together,
321.00 kB/33.41 gzip); pdf-lib es chunk is dynamic-imported on PDF
validation and static in lazy PdfTools — not in initial HTML.
Import-rejection regression test added (controlled vi.doMock).
### Phase 4 Prompt 3 — mobile UX (2026-12-11)
Audit-backed fixes only: muted text #98a2b3 (2.58:1) -> #5f6b7a
(AA); inputs text-base on mobile (prevents iOS focus zoom), text-sm
from sm up; SpecForm numeric fields inputMode="numeric";
viewport-fit=cover + safe-area bottom padding on action bar.
Touch targets already 44px (index.css). No layout redesign.
Device verification (320-390px, iOS/Android) still manual.
Audit evidence (source/CSS inspection only; NO browser viewport
emulation or physical-device testing at 320/360/375/390px):
Home/directory (Home.tsx, ExamDirectory.tsx) no issue found;
exam profile/forms (ExamProfilePage) input zoom + safe-area fixed;
upload/selected-file no issue found; readiness/downloads no issue
found; MyDrafts no issue found; Image/PDF tools numeric keyboard
fixed; navigation/dialogs/sticky: bar desktop-sticky only, 44px
targets verified. Contrast: --color-text-muted #5f6b7a used for
input placeholders; 5.43:1 white, 5.11:1 subtle, 4.83:1 tinted —
AA on all actual backgrounds. SpecForm inputMode test added.

### Phase 4 Prompt 4 — accessibility (2026-12-11)
Audit (source inspection): focus-visible outline global
(index.css:44), main landmark + skip link, labelled navs/file
inputs, role=status readiness/save, role=alert errors, status not
colour-only (text labels). Finding (medium): individual download
completion was not announced. Fix: downloadNote role=status
message on individual download. ZIP navigates to thank-you page.
No WCAG compliance claimed; screen-reader/device testing manual.
Download announcement regression test added (downloads suite 6/6).
Announcement test refined: vi.waitFor, asserts document label.

### Phase 4 Prompt 5 — final regression (2026-12-11)
Verdict: PARTIALLY COMPLETE. No physical Android/iOS device,
TalkBack/VoiceOver, or Lighthouse measurement was available in
this environment — real-device, screen-reader and CWV criteria
are NOT verified and Phase 4 is not marked complete.
Verified: Prompt 2 lazy loading intact (main 295.87 kB/92.52
gzip, profiles chunk separate), Prompt 3 inputMode/safe-area/
contrast intact, Prompt 4 download announcement intact.
Automated regression: 431/431 tests (38 files) covering all 19
profiles (metadata sync + profile tests), drafts, downloads/ZIP,
PDF/image tools, navigation, accessibility; tsc clean; build OK.
Remaining: physical-device workflow pass, TalkBack, iOS
VoiceOver, Lighthouse on deployed URL.

## Milestone 2 — CORS hardening verification (2026-12-11)
CORS hardening implementation + automated verification: COMPLETED.
Focused: CorsSecurityTest 7 passed, CorsValidationTest 6 passed,
AdminSecurityTest included — 18 tests, 0 failures/errors/skipped.
Full backend suite: 83 run, 0 failures, 0 errors, 18 skipped,
BUILD SUCCESS. The 18 skipped are MySQL integration tests,
skipped in this run (previously passed 18/18 in the isolated
MySQL 8.0.44 run on 2026-12-11; not re-executed here).
Production deployment validation NOT performed — passing tests
do not prove production configuration. Docker build unverified.

## Post-Deployment Validation Task 3 (2026-12-11)
- Corrupt PDF root cause: pdf-lib parses lazily; corrupt files load, then
  throw raw errors on first page access. `loadPdf` in processing/pdf.ts now
  forces page-count validation and throws one friendly message for
  malformed/empty/encrypted PDFs across inspect/merge/extract/rotate/
  compress; corrupt images in Images-to-PDF also friendly.
- PDF outputs now use an explicit Download button with filename, size and
  page count in the note (previously silent auto-download).
- Signature drawing mode does not exist in source or spec; Task 1 report
  observation was erroneous. No feature added.
- Tests: 451/451 frontend (10 new), tsc clean, production build pass.
  Not deployed; awaiting owner review/push.
- Task 3 final hardening: output page-count validation runs BEFORE
  setResult for images/merge/split/rotate/compress; run() clears result
  on error, so no stale/apparent-success download. Post-load pdf-lib
  errors (copyPages/save) converted to friendly message via guardPdf,
  original logged to console for diagnostics. Tests added: truncated
  PDF, encryption-declaring PDF, no-Download-on-validation-failure
  component test. Encrypted fixture is a minimal /Encrypt-declaring
  PDF, not a real password-encrypted file (limitation).
- Error classification: only known pdf-lib parsing/structural/encryption
  errors become the friendly message; unexpected errors rethrow unchanged
  (UI shows generic failure, original logged). Encryption fixture
  exercises pdf-lib's encrypted-document rejection message path; it is
  not a real password-encrypted PDF.

## Antigravity Prompt 1 — Global Mobile Requirements UI (2026-12-12)
- Shared renderer is ExamProfilePage for all 19 profiles (no separate
  category renderers). Long instructions now summarised (first sentence /
  word-boundary, 180 chars) with full official text in Details; repeated
  unverified disclaimer compacted to one line, full text in Details;
  Required/Conditional/Optional badge; 44px Details summary; larger
  checkboxes. No data/logic changes. Tests 459/459, build pass.
  Not committed/pushed/deployed; awaiting owner review.
