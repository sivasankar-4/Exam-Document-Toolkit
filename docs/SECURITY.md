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

## Model B Slice 1 controlled database deployment

This runbook describes a future approved deploy; do not run it against the
workspace's existing live schema. Use a newly isolated synthetic/populated copy
for rehearsal. Normal web startup never applies schema updates by default.
The test profile explicitly enables legacy V1–V5 migrations on isolated H2, not
the MySQL-only Model B migration. No new public routes are enabled.

### Identities and migration job

1. An independently authenticated DB operator provisions three distinct accounts
   (runtime, migration, operator), restricts them to the applicable hosts, and
   records the effective account names privately. The web service receives only
   its runtime secret, not the migration or operator secrets. The operator, not
   the web or routine job, handles backups, restoration, account grants, and any
   explicitly approved repair.
2. Use a pinned Flyway CLI distribution compatible with the application's Flyway
   version, with the MySQL driver, and the migration files from a reviewed build.
   Inject `FLYWAY_URL`, `FLYWAY_USER`, `FLYWAY_PASSWORD`, and `FLYWAY_SCHEMAS`
   into this one job through the deployment secret store; never put secrets in
   the command line or commit them. Set `FLYWAY_CREATE_SCHEMAS=false` and
   `FLYWAY_BASELINE_ON_MIGRATE=false`. The operator creates the isolated schema
   first. Set `FLYWAY_LOCATIONS` to both filesystem locations in the reviewed
   checkout, for example, from the repository root:
   `filesystem:backend/src/main/resources/db/migration,filesystem:backend/src/main/resources/db/modelb`.
3. Back up and rehearse restoration first. Inspect `flyway info`, verify the
   expected successful V1–V5 history and checksums, then validate with explicit
   pending migration allowance for the reviewed V6. Run `flyway migrate` only
   after approval, then `flyway validate` and `flyway info` without ignoring
   failures. Never baseline an unknown populated schema. V6 creates only the
   new tables and seeds nine categories, not exams, rules or applicant data.
   Use a separately reviewed V4/V5 job if either of those migrations is not
   already applied. Additive DDL may partly commit on failure; leave Model B
   disabled, inspect actual objects/history, and use a reviewed repair or
   restore rather than blindly rerunning, rewriting checksums, or dropping rows.
4. The V6 migrator needs `CREATE` for new tables (and a new history table only on
   an approved clean setup), `ALTER, CREATE, INSERT` on the profile table for
   the FK alteration, `REFERENCES` on the declared parent tables and `INSERT`
   for category seeds. Give the job history `SELECT, INSERT, UPDATE` as needed
   and schema validation reads; verify the exact pinned runner in isolated
   MySQL. Do not give it global grants, account administration or runtime
   credentials. Do not label the web account as a second migrator.

### Runtime grant contract

Use direct table and column grants; the deployment gate intentionally rejects
all granted roles (including inactive assignments), mandatory roles, schema-wide
grants, other-schema grants, global grants beyond implicit `USAGE`, and any
grant option or elevated routine. Configure these grants after the approved
migration and before enabling the feature:

| Table(s) | Runtime privileges |
|---|---|
| `exam_category`, `flyway_schema_history` | SELECT only |
| `exam_catalog_entry`, `rp_revision`, `rp_approval`, `rp_version`, `rp_event` | SELECT, INSERT only |
| `catalog_legacy_map` | SELECT, INSERT, UPDATE (`decision`) only |
| `requirement_profile` | SELECT; INSERT (`catalog_entry_id, cycle_key, session_key, stage_key, created_by, created_at, updated_at`); UPDATE (`working_revision, working_state, active_version_id, next_revision, next_version_no, lock_token, updated_at`) |
| Existing legacy tables | Retain only explicit table-specific app DML required by its routes and bootstrap. `audit_log` and `verification_record` are SELECT/INSERT; role/permission tables need bootstrap access when not yet seeded. No DDL or deletion privilege over immutable Model B history. |

Start the web app with `spring.flyway.enabled=false` (now the default),
`MODEL_B_ADMIN_ENABLED=false`, and the runtime datasource secret. Keep the
feature off if company policy or host settings do not permit the grant
boundary. Verify the real pooled connection's `CURRENT_USER()`, `DATABASE()`,
`CURRENT_ROLE()`, mandatory roles and `SHOW GRANTS` privately. The account
must have no active role and no roles assigned. On disposable fixtures, prove
permitted writes work and forbidden UPDATE/DELETE/DDL fail. Do not run destructive
probes against a real deployment. Then set `MODEL_B_SCHEMA` to the exact target
schema and `MODEL_B_RUNTIME_ACCOUNT` to the exact `CURRENT_USER()` string
(MySQL account name plus host), and explicitly opt in with
`MODEL_B_ADMIN_ENABLED=true` only when authorized. This does not enable any
applicant functionality.

Each gated service operation checks the connection it uses, effective grants,
pinned V1–V6 migration names/checksums, InnoDB tables, and key integrity
constraints. Missing, excessive or unverifiable grants, switched role,
unexpected history or constraint drift fail with a generic 503. Leave Model B
off if verification fails; never elevate the web login as a workaround.
Legacy features remain available when their own prerequisites are met. Even
append-only grants cannot stop a compromised runtime from inserting fabricated
entries where it has INSERT access or prevent a privileged operator from
editing data; keep off-host incident evidence and restrict operator access.

## Model B Slice 2 public opt-in

- Keep `MODEL_B_PUBLIC_ENABLED=false` on the web backend and `VITE_MODEL_B_PUBLIC_ENABLED` unset/false at the frontend build until rollout is authorized. Public reads are separate from `MODEL_B_ADMIN_ENABLED`; they require the same verified runtime identity/grants, exact Flyway history and key constraints. Both public slug lists default empty. There are no new migrations, grants or accounts for Slice 2.
- Set `MODEL_B_PUBLIC_EXAMS` and `MODEL_B_UNSUPPORTED_EXAMS` only from a reviewed list of stable public catalog slugs. Unsupported wins overlaps. Unlisted or draft-only profile data is never exposed. Explicitly listed exam display metadata may be shown without an active checklist but is never labeled verified.
- Use the authoritative primary database for applicant status and do not cache the public Model B responses at proxies, CDNs, or service workers. The application sends `Cache-Control: no-store`; a production rate-limit policy, edge error format and real runtime grants/history still require verification. Do not treat live deployment as accepted on the basis of test fixtures.
- Applicant file data is held in browser memory and excluded from API requests. A final status check blocks a ready export after replacement, withdrawal or unknown status. Ordinary copies and standalone tools remain available; an exported copy is not an official approval.

### Local acceptance versus deployment readiness

A fresh MySQL volume is not ready for the web app merely because its server responds. Before starting the backend, provision the schema with the separately authorized migration account and verify Flyway history using the controlled procedure above. The developer Compose file starts the web app after MySQL health but does not apply migrations; do not use a first-run Compose health check as evidence of an initialized schema or turn Flyway back on in the web process.

Model B's gate runs on the request's pooled connection; a green general application health response is not proof that the gate has passed. Probe a harmless Model B endpoint with the reviewed opt-in and verify runtime account, schema history, fail-closed responses, the authoritative primary endpoint, and the edge configuration before rollout. Production rate limits are not provided by the application or developer Compose. Enforce and verify them at the approved ingress, including the documented no-store status error shape. No localhost acceptance result proves that a deployment proxy or CDN honors these controls.


### Slice 3 readiness evidence and release controls

**Release remains off.** The production target and ingress were not supplied or inspected for this assessment; do not request or record secret values in the checklist. Developer Compose has no migration job, production TLS/edge policy, rate limiter or feature-approval mechanism. Its MySQL health check proves the daemon is reachable, not that Flyway succeeded. A fresh database needs controlled schema provisioning first; only then start the restricted web runtime with Flyway and Hibernate schema creation disabled. Maintain separate application-health and Model B readiness evidence.

**Requested production evidence (read-only, authorized operator or nominated staging target, not executed in Slice 3):**

1. Identify the reviewed artifact by immutable revision/image digest and pin the exact compatible Flyway runner. The inspected local packaged application contains Flyway core and MySQL support 12.11.0. Provide sanitized `flyway info` and `flyway validate` output for both reviewed locations, distinguishing expected pending migrations from checksum/history drift. For a populated target, require successful V1–V5 before the V6 change; check the exact successful V1–V6 state afterward. Separate authorization is required for any `flyway migrate`, persistent grant change or production access.
2. From an actual production application pool connection (or a verified equivalent with the same identity and routing), privately collect `SELECT CURRENT_USER(), DATABASE(), CURRENT_ROLE(), @@GLOBAL.mandatory_roles, @@SESSION.foreign_key_checks, @@GLOBAL.read_only, @@GLOBAL.super_read_only, @@server_uuid;` and `SHOW GRANTS FOR CURRENT_USER();`. Reconcile with the direct table/column runtime matrix above, and compare the server identity against the provider/router writer record, including the failover path. Writable server variables alone do not prove authoritative routing. Do not exercise denied writes or DDL in production; rehearse the same effective grants on an isolated production-equivalent instance.
3. Export the effective ingress rules for `/api/public/exam-categories`, `/api/public/exam-categories/{category}/exams`, `/api/public/exam-catalog/{slug}/requirements`, `/api/public/requirement-profiles/{profileId}/active` and `/api/public/requirement-profiles/{profileId}/versions/{versionId}/status`. Obtain reviewed per-client and aggregate request budgets, the trusted-client-IP policy, non-cached 429 handling, and the agreed safe `STATUS_UNKNOWN` response shape for the status route (with `Retry-After` only when known). Confirm at an approved staging edge with bounded tests, not by load-testing production.
4. Show cache bypass at every CDN, reverse proxy and service-worker layer on these routes, including errors. At the approved edge, repeat status GETs with `If-None-Match: *` and `If-Modified-Since`: no cached response or 304 fallback, `Cache-Control: no-store` for success and error responses, and a fresh DB `checkedAt` only when status is known. Check explicit status transitions and absent/invalid IDs. An edge-generated error must not revive a previous status decision.
5. Identify the deployment-controller approval boundary, reviewed runtime flags, allowlists, frontend build flags, and opt-in/roll-back authority. Require an authenticated, documented release decision before a config change can enable public Model B. Verify off-by-default and safe 503 for a failing Model B gate while legacy remains available where safe. Physical-device acceptance remains open until actually exercised; viewport emulation is not a substitute.

**Recovery rehearsal design:** verify a consistent pre-change backup of a populated V5 baseline and keep it immutable; apply only V6 with restricted migration grants to a forward copy; validate exact history, constraints and data; restore the V5 backup into a separate disposable target and compare normalized logical contents. MySQL DDL can commit per statement, so a failed migration can leave some V6 objects even when history is incomplete. Quarantine, keep flags off, and inspect before operator-approved recovery. V2 replaces uniqueness on notification identifier with identifier/version; V5 intentionally resets certain unpublished review states and clears their dates, so neither older behavior should be assumed reversible by toggling a flag. On a real rollback, prevent or reconcile newer writes before a restore or cutover; the isolated rehearsal does not prove production RPO/RTO, retention, or restore access.

Local Slice 3 service-worker probe executed the checked-in fetch callback with all five Model B routes in same- and cross-origin request/navigation modes. All 20 API requests bypassed the worker, and a static control was intercepted. The production build registers the worker; confirm deployed versions and intermediary rules separately. See PROJECT_STATUS.md for the disposable recovery evidence and the remaining gates.


### Slice 3.1 candidate artifact controls

Do not publish or promote a diagnostic build made from an uncommitted tree. Review the exact Git inventory and explicitly approve the selected source for a clean commit before candidate construction. Build with the approved locked dependencies and pinned toolchain from a fresh checkout; attest the actual commit SHA and the exact hashes of backend, frontend and ordered migration payloads. Independently check that packaged SQL bytes match the reviewed files. A SHA-256 digest of a local file identifies those bytes; it does not prove they came from a commit or were reviewed. Signed Flyway CRC32 is a schema-history check, not an artifact signature.

The development Dockerfiles are not a reproducible release pipeline: base tags are not pinned by digest, the frontend uses `npm install`, and its `COPY . .` has no frontend `.dockerignore`. Do not build a container from the ordinary checkout or include ignored local configuration, existing dependencies, stale generated outputs, Git internals or secrets. Use an approved clean build context with deterministic dependency installation. Keep migration credentials out of the application runtime.

Candidate defaults must be disabled: web Flyway and Hibernate DDL off; `MODEL_B_ADMIN_ENABLED=false`, `MODEL_B_PUBLIC_ENABLED=false`, `VITE_MODEL_B_PUBLIC_ENABLED` unset/false, both Model B allowlists empty, starter-draft initialization off, and no production use of the `local` profile. The legacy starter-draft resource is not a migration and may be present in the application archive; it must not be executed. Require the reviewed runtime DB identity/schema, authoritative writer, exact CORS origins, and independent edge controls before any separate opt-in. Physical-device and production checks from Slice 3 remain open.

Pin the checkout byte policy as well as the toolchain. V3's current checkout uses mixed LF/CRLF: its raw SHA-256 differs from the HEAD blob, but LF-normalized text and the Flyway checksum match. Review and attest the actual extracted migration bytes from the clean candidate, rather than treating a working-tree SHA-256 as the expected digest on another platform.
