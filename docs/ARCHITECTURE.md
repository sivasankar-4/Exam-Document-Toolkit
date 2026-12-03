# Architecture

## Overview

The system is a **modular monolith** backend plus a browser-first frontend.
Applicant documents are processed on the user's device; the backend stores
only examination metadata and specifications.

```
USER DEVICE
  └─ React application
       ├─ Document processing (Canvas / pdf-lib, main thread + workers later)
       ├─ Validation engine (shared TypeScript module)
       └─ Local download
            │  (metadata only — never applicant documents)
            ▼
       Spring Boot API  →  Application services  →  Domain / repositories  →  MySQL 8
```

## Backend modules (package `com.examtoolkit`)

| Package         | Responsibility |
|-----------------|----------------|
| `authority`     | ExamAuthority CRUD and public reads |
| `examination`   | Examination CRUD and public reads |
| `recruitment`   | Recruitment CRUD and public reads |
| `notification`  | Notification lifecycle (DRAFT → VERIFIED → PUBLISHED → SUPERSEDED), OfficialSource |
| `specification` | DocumentType and DocumentRequirement management |
| `verification`  | VerificationRecord workflow (who verified what, when, against which source) |
| `admin`         | AdminUser / AdminRole / AdminPermission, audit log, security bootstrap |
| `common`        | Error handling, DTO helpers, security configuration |

Rules:

- Packages communicate through services, not by reaching into another
  package's repositories from controllers.
- Examination requirements are **data**, never code. A new examination is
  added through the admin platform, not by writing a new processor.
- Document processors (frontend) are independent of exam presets; they take a
  `DocumentRequirement`-shaped specification as input.

## Data hierarchy

```
ExamAuthority 1─* Examination 1─* Recruitment 1─* Notification 1─* DocumentRequirement *─1 DocumentType
Notification 1─* OfficialSource
Notification 1─* VerificationRecord
```

Notification lifecycle: `DRAFT → VERIFIED → PUBLISHED → SUPERSEDED`.
Only `PUBLISHED` notifications whose latest verification outcome is
`VERIFIED` are exposed through the public API. Historical versions are never
silently overwritten; a changed specification is a new notification version
and the old one is superseded.

## Frontend modules

- Exam discovery (search, categories, authority browse)
- Recruitment / notification selection
- Document dashboard (per-document checklist + status, kept in memory /
  local storage only — never sent to the backend)
- Image processing (shared `ImageTool` component: photo, signature, thumb
  impression, declaration variants)
- PDF processing (pdf-lib, fully client-side)
- Validation engine (`src/validation/validate.ts`)
- Admin interface (calls the backend API with HTTP Basic credentials held in
  `sessionStorage` only)

## Processing architecture

- Images: Canvas API decode → crop/zoom/rotate → exact pixel resize →
  quality-loop encoding to a target byte range → validation → download.
  Object URLs are revoked when processing ends.
- PDFs: pdf-lib for creation, merge, split, rotate and inspection.
  Compression is best-effort only — see `docs/TRADEOFFS.md`.
- Validation is shared: the same checks run after every tool, and the
  dashboard aggregates per-document PASS / REVIEW / FAIL results.

## Deployment

- Frontend: static hosting (the Vite build output).
- Backend: single containerised Spring Boot application.
- Database: managed or containerised MySQL 8, Flyway migrations on startup.
- Separate development and production environments; HTTPS everywhere.
- No microservices. No Redis unless a measured requirement justifies it.
