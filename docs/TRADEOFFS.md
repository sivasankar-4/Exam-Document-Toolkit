# Technical Trade-offs

Decisions recorded per the blueprint (§16): if a requirement cannot be
implemented exactly as specified, the limitation, the alternative and the
reasoning live here — never as a silent substitution.

## T1. PDF compression is best-effort, not guaranteed

**Blueprint:** PDF compressor that reaches target maximum sizes / ranges
while preserving text, vectors and readability.

**Reality:** `pdf-lib` can copy, merge, split and rotate pages and embed
images, but it **cannot recompress the content streams of an arbitrary
existing PDF** — it has no engine for re-encoding embedded images in place or
subset-rebuilding a scanned PDF. No mature, license-clean, purely client-side
library does this for arbitrary PDFs either (WASM builds of Ghostscript /
qpdf are large, memory-heavy on low-end Android, and carry AGPL/licensing
questions that need a separate decision).

**Decision for this increment:** the PDF toolkit implements inspection,
image-to-PDF, merge, split and rotate with pdf-lib, and a **best-effort**
compressor that rebuilds a PDF page-by-page by rendering pages to images and
re-encoding them at a chosen quality. This genuinely reduces scanned-PDF
size but converts text pages to images (text is no longer selectable) — the
UI says so explicitly before running, and the original is never overwritten.
Files are **never padded** to fake a minimum size. If the target cannot be
reached, validation reports FAIL/REVIEW honestly instead of claiming success.

**Future options:** (a) server-side Ghostscript compression — rejected for
now because it breaks the no-document-upload privacy rule; (b) WASM qpdf —
revisit in Phase 7 with size/memory measurements on a low-end Android phone.

## T2. No fabricated exam presets — the catalogue starts empty

**Policy:** production data contains **no** exam specifications until an
administrator creates them from an official notification, records the source,
verifies them and publishes them. The Flyway migrations create schema only.
The frontend's offline fallback is synthetic **demonstration data**, visibly
badged on every item, and is never presented as an official preset.

## T3. Background "correction" is flattening, not AI removal

Signature/thumb/declaration tools flatten onto a white background and adjust
contrast/brightness with Canvas. There is **no** AI background removal and no
automatic background replacement for photographs — the blueprint forbids
replacing a photo background without preview, and forbids altering the shape
of a signature or fabricating fingerprints/handwriting. Photo background
handling is therefore: crop/resize/compress + an explicit warning when the
specification states a background rule (REVIEW state, human confirmation).

## T4. Stateless HTTP Basic for the admin API (this increment)

The admin UI is a same-origin SPA calling a stateless API; HTTP Basic over
HTTPS with credentials held only in `sessionStorage` is the simplest correct
option for a single-operator admin. Trade-off: no server-side session
revocation and no CSRF surface (no cookies). If the admin grows to multiple
operators, move to OIDC or session cookies + CSRF tokens (Phase 7).

## T5. H2 for tests, MySQL for everything else

Tests run on H2 in MySQL-compatibility mode so the suite needs no database
server. The same Flyway migrations run in both. Dialect differences are a
known risk; one integration run against real MySQL (docker compose) is part
of the Phase 7 QA gate.

## T6. Image processing: Web Worker with main-thread fallback (updated)

Originally crop/resize/encode ran on the main thread only. It now runs in
a Web Worker on an OffscreenCanvas (`src/processing/imageWorker.ts`,
bundled as a separate Vite worker chunk) whenever the browser provides
Worker + OffscreenCanvas + `convertToBlob` + `createImageBitmap`, and
automatically falls back to the main-thread implementation when any of
those is missing (older browsers, iOS Safari limits) or a worker request
fails. Both paths share the same crop math (`cropMath.ts`), painter
(`renderCore.ts`) and byte-range encoder (`encodeRange.ts`), so outputs
do not differ between paths. The live crop *preview* in ImageTool still
renders on the main thread (it is an interactive, per-slider-move render
bound to a visible canvas); only the Prepare pipeline is offloaded.
Capability detection is feature-based, not UA-based, so partial
OffscreenCanvas support in Safari selects the fallback rather than a
degraded worker path.
