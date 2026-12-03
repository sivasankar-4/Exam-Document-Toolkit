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
