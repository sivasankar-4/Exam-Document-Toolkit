# Security & Privacy

Applicant documents are sensitive. The architecture treats them as such.

## Privacy by architecture

- **No applicant signup or login.** Ever.
- **No document storage by default.** Applicant files are processed in the
  browser (Canvas / pdf-lib) and never transmitted to the backend. The
  backend API accepts metadata only.
- **No external AI APIs and no third-party document transmission.**
- No document contents in logs, analytics or URLs. Prepared-file state lives
  in browser memory / object URLs and is cleared when processing ends.
- Before launch: audit actual network traffic, third-party dependencies,
  caching and browser storage to prove the above; assess DPDP Act
  obligations and CERT-In requirements.

## Input safety (client-side processing still needs limits)

- File-size limits, image pixel-count limits and PDF page-count limits are
  enforced before decoding.
- File type is determined by **magic bytes**, not by extension or the
  browser-reported MIME type; mismatches are validation FAILs.
- Malformed images/PDFs fail closed with a plain-language error; parsers run
  only on the user's own device.

## Admin / server security

- Spring Security with BCrypt password hashing; admin credentials are never
  seeded by default (bootstrap is opt-in via environment variables).
- RBAC: `ROLE_ADMIN` (full, including publish/supersede and user management)
  and `ROLE_EDITOR` (create/edit drafts, record verifications), enforced
  with `@PreAuthorize` on every admin endpoint.
- CSRF: the admin API is stateless HTTP Basic over HTTPS for this increment;
  if cookie sessions are introduced later, CSRF tokens become mandatory.
- Every admin mutation writes an `audit_log` row (actor, action, entity,
  entity id, timestamp, details without sensitive content).
- Security headers (CSP, X-Content-Type-Options, Referrer-Policy,
  frame denial) are set by Spring Security defaults plus the strict CSP in
  `SecurityConfig`.
- Rate limiting and account lockout are **known gaps** for this increment —
  they must be added before production (Phase 7/8).
- All secrets come from environment variables; `.env` is git-ignored.

## Dependency hygiene

- Pin versions through the Spring Boot parent / lockfiles.
- Review `npm audit` and Maven dependency reports each phase (Phase 7 gate).
