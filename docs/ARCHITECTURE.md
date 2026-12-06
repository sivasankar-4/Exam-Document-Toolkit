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

## Model B: Versioned requirement profiles (final specification, 2026-12-04)

**Review only.** Architecture and security decisions approved; no implementation is authorized. This section is the proposed design, not deployed behavior. Read-only baseline: HEAD `e21f4bf`, 19 modified and 10 untracked paths before documentation changes; V1–V3 tracked and V4/V5 present as pending work. V1 uses signed BIGINT IDs for authority, examination, document type and admin user; Compose targets MySQL 8.0, local server binary identifies as 8.0.44, and the test profile uses H2 MySQL mode. The live server, schema and Flyway history were not queried. Use InnoDB and MySQL ≥8.0.16, and rehearse on 8.0.44. See [MySQL foreign keys](https://dev.mysql.com/doc/refman/8.0/en/create-table-foreign-keys.html), [CHECK constraints](https://dev.mysql.com/doc/refman/8.0/en/create-table-check-constraints.html) and [locking reads](https://dev.mysql.com/doc/refman/8.0/en/innodb-locking-reads.html).

Note (2026-12-06): Model B slices have since been implemented under separate authorizations and are documented below; activation remains ADMIN-only and gated, and no profile is active.

### ER diagram

```text
exam_category 1 ── * exam_catalog_entry * ── 1 exam_authority (existing)
examination (existing) 1 ── * catalog_legacy_map * ── 0..1 exam_catalog_entry
exam_catalog_entry 1 ── * requirement_profile [exam, cycle, session, stage]
requirement_profile 1 ── * rp_revision [immutable rules + citations + issues]
rp_revision 1 ── 0..1 rp_approval [review of these exact bytes]
rp_approval 1 ── 0..1 rp_version [sequential public version within the profile]
requirement_profile ── 0..1 active rp_version (must belong to this profile)
requirement_profile ── 0..1 working rp_revision (must belong to this profile)
requirement_profile 1 ── * rp_event [actor + revision/version where relevant]
```

### Proposed MySQL DDL (documentation only; do not execute)

Use UTC for all timestamp writes; DATETIME(6) values are supplied by the service in UTC. All key slugs are canonical lowercase ASCII, maximum lengths below; validate syntax `^[a-z0-9]+(-[a-z0-9]+)*$` after trimming and reject noncanonical request keys. Scope columns are immutable; reserved `none` means not applicable, never unknown. Category seeds are the nine approved categories only; never derive them from the legacy bucket. Rules/evidence are stored in one indivisible immutable JSON snapshot to prevent child rows being changed or appended after approval. IDs for the legacy reference tables match V1 signed BIGINT.

```sql
CREATE TABLE exam_category (
  id SMALLINT NOT NULL PRIMARY KEY,
  slug VARCHAR(48) CHARACTER SET ascii COLLATE ascii_bin NOT NULL UNIQUE,
  label VARCHAR(100) NOT NULL,
  sort_order SMALLINT NOT NULL UNIQUE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE exam_catalog_entry (
  id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  slug VARCHAR(80) CHARACTER SET ascii COLLATE ascii_bin NOT NULL UNIQUE,
  display_name VARCHAR(200) NOT NULL,
  category_id SMALLINT NOT NULL,
  authority_id BIGINT NOT NULL,
  created_by BIGINT NOT NULL,
  created_at DATETIME(6) NOT NULL,
  KEY ix_catalog_category (category_id, slug),
  FOREIGN KEY (category_id) REFERENCES exam_category(id),
  FOREIGN KEY (authority_id) REFERENCES exam_authority(id),
  FOREIGN KEY (created_by) REFERENCES admin_user(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE requirement_profile (
  id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  catalog_entry_id BIGINT NOT NULL,
  cycle_key VARCHAR(40) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  session_key VARCHAR(40) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  stage_key VARCHAR(40) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  working_revision BIGINT NULL,
  working_state ENUM('NONE','DRAFT','SUBMITTED','APPROVED','RETURNED') NOT NULL DEFAULT 'NONE',
  active_version_id BIGINT NULL,
  next_revision BIGINT NOT NULL DEFAULT 1,
  next_version_no BIGINT NOT NULL DEFAULT 1,
  lock_token BIGINT NOT NULL DEFAULT 0,
  created_by BIGINT NOT NULL,
  created_at DATETIME(6) NOT NULL,
  updated_at DATETIME(6) NOT NULL,
  UNIQUE KEY uq_rp_scope (catalog_entry_id, cycle_key, session_key, stage_key),
  CHECK (cycle_key NOT IN ('','none','unknown','latest') AND session_key <> '' AND stage_key <> ''),
  CHECK ((working_state = 'NONE' AND working_revision IS NULL)
      OR (working_state <> 'NONE' AND working_revision IS NOT NULL)),
  CHECK (next_revision > 0 AND next_version_no > 0 AND lock_token >= 0),
  FOREIGN KEY (catalog_entry_id) REFERENCES exam_catalog_entry(id),
  FOREIGN KEY (created_by) REFERENCES admin_user(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE rp_revision (
  profile_id BIGINT NOT NULL,
  revision_no BIGINT NOT NULL,
  from_revision BIGINT NULL,
  schema_version SMALLINT NOT NULL,
  snapshot JSON NOT NULL,
  snapshot_sha256 BINARY(32) NOT NULL,
  created_by BIGINT NOT NULL,
  created_at DATETIME(6) NOT NULL,
  PRIMARY KEY (profile_id, revision_no),
  UNIQUE KEY uq_rpr_editor (profile_id, revision_no, created_by),
  KEY ix_rpr_from (profile_id, from_revision),
  CHECK (revision_no > 0 AND schema_version > 0),
  CHECK (from_revision IS NULL OR from_revision < revision_no),
  CHECK (JSON_TYPE(snapshot) = 'OBJECT'),
  FOREIGN KEY (profile_id) REFERENCES requirement_profile(id),
  FOREIGN KEY (profile_id, from_revision) REFERENCES rp_revision(profile_id, revision_no),
  FOREIGN KEY (created_by) REFERENCES admin_user(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE rp_approval (
  profile_id BIGINT NOT NULL,
  revision_no BIGINT NOT NULL,
  revision_editor_id BIGINT NOT NULL,
  reviewer_id BIGINT NOT NULL,
  reviewer_label VARCHAR(100) NOT NULL,
  approved_at DATETIME(6) NOT NULL,
  public_limitation_keys JSON NOT NULL,
  PRIMARY KEY (profile_id, revision_no),
  CHECK (JSON_TYPE(public_limitation_keys) = 'ARRAY'),
  CONSTRAINT ck_rpa_independent CHECK (reviewer_id <> revision_editor_id),
  CONSTRAINT fk_rpa_exact_editor FOREIGN KEY (profile_id, revision_no, revision_editor_id)
    REFERENCES rp_revision(profile_id, revision_no, created_by),
  FOREIGN KEY (reviewer_id) REFERENCES admin_user(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE rp_version (
  id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  profile_id BIGINT NOT NULL,
  revision_no BIGINT NOT NULL,
  version_no BIGINT NOT NULL,
  activated_by BIGINT NOT NULL,
  activated_at DATETIME(6) NOT NULL,
  UNIQUE KEY uq_rpv_owner (profile_id, id),
  UNIQUE KEY uq_rpv_sequence (profile_id, version_no),
  UNIQUE KEY uq_rpv_revision (profile_id, revision_no),
  CHECK (version_no > 0),
  FOREIGN KEY (profile_id, revision_no) REFERENCES rp_approval(profile_id, revision_no),
  FOREIGN KEY (activated_by) REFERENCES admin_user(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

ALTER TABLE requirement_profile
  ADD KEY ix_rp_working (id, working_revision),
  ADD KEY ix_rp_active (id, active_version_id),
  ADD CONSTRAINT fk_rp_working FOREIGN KEY (id, working_revision)
    REFERENCES rp_revision(profile_id, revision_no),
  ADD CONSTRAINT fk_rp_active FOREIGN KEY (id, active_version_id)
    REFERENCES rp_version(profile_id, id);

CREATE TABLE rp_event (
  id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  profile_id BIGINT NOT NULL,
  revision_no BIGINT NULL,
  old_version_id BIGINT NULL,
  new_version_id BIGINT NULL,
  event_type ENUM('PROFILE_CREATED','DRAFT_CREATED','DRAFT_FORKED','EDITED',
    'APPROVAL_INVALIDATED','SUBMITTED','RETURNED','APPROVED',
    'ACTIVATION_REFUSED','ACTIVATED','REPLACED','WITHDRAWN') NOT NULL,
  actor_id BIGINT NOT NULL,
  actor_label VARCHAR(100) NOT NULL,
  reason VARCHAR(2000) NULL,
  request_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  occurred_at DATETIME(6) NOT NULL,
  KEY ix_rpe_timeline (profile_id, occurred_at, id),
  KEY ix_rpe_revision (profile_id, revision_no),
  KEY ix_rpe_old (profile_id, old_version_id),
  KEY ix_rpe_new (profile_id, new_version_id),
  KEY ix_rpe_request (request_id),
  CHECK (event_type NOT IN ('RETURNED','ACTIVATION_REFUSED','WITHDRAWN')
      OR (reason IS NOT NULL AND CHAR_LENGTH(TRIM(reason)) > 0)),
  FOREIGN KEY (profile_id) REFERENCES requirement_profile(id),
  FOREIGN KEY (profile_id, revision_no) REFERENCES rp_revision(profile_id, revision_no),
  FOREIGN KEY (profile_id, old_version_id) REFERENCES rp_version(profile_id, id),
  FOREIGN KEY (profile_id, new_version_id) REFERENCES rp_version(profile_id, id),
  FOREIGN KEY (actor_id) REFERENCES admin_user(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE catalog_legacy_map (
  id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  legacy_examination_id BIGINT NOT NULL,
  catalog_entry_id BIGINT NULL,
  decision ENUM('AMBIGUOUS','CONFIRMED','REJECTED','REVOKED') NOT NULL,
  rationale VARCHAR(2000) NOT NULL,
  evidence_url VARCHAR(2048) NULL,
  decided_by BIGINT NOT NULL,
  decided_at DATETIME(6) NOT NULL,
  confirmed_legacy_id BIGINT GENERATED ALWAYS AS
    (CASE WHEN decision = 'CONFIRMED' THEN legacy_examination_id ELSE NULL END) STORED,
  UNIQUE KEY uq_one_confirmed_mapping (confirmed_legacy_id),
  KEY ix_map_legacy (legacy_examination_id, decided_at, id),
  KEY ix_map_catalog (catalog_entry_id, decision),
  CHECK (decision <> 'CONFIRMED' OR
    (catalog_entry_id IS NOT NULL AND evidence_url IS NOT NULL)),
  FOREIGN KEY (legacy_examination_id) REFERENCES examination(id),
  FOREIGN KEY (catalog_entry_id) REFERENCES exam_catalog_entry(id),
  FOREIGN KEY (decided_by) REFERENCES admin_user(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
```

The generated nullable column deliberately implements a *conditional* mapping index; it is not an identity/scope key. Map review: lock the legacy exam by ID; append proposals/ambiguities; once reviewed, insert or explicitly revoke the prior confirmation before replacing it, within one transaction. Preserve the old row and its original IDs/evidence. Record revocation as a separate history row with old target and new actor/reason (update old decision to REVOKED only); restrict the runtime UPDATE grant on this table to `decision`. Only ADMIN confirms/revokes a mapping; EDITOR can investigate. No bucket conversion or automatic requirement import. Do not relabel or reassign legacy authorities. Existing IDs referenced by Model B must not be hard-deleted: restrictive FKs are intentional and require an explicit admin-facing conflict response and compatibility testing.

### Approved security contract and deployment gate

The product owner approved separate database privileges, independent verification, and ADMIN-only activation/withdrawal. The web application uses one configured datasource and disables startup Flyway and Hibernate schema creation. Its datasource must point at the authoritative MySQL primary; the application does not infer topology from successful identity and grant checks. The developer Compose file targets MySQL 8.0; isolated acceptance uses 8.0.44. Live endpoint, accounts, grants and Flyway history require separate deployment verification.

| MySQL identity | Allowed | Not allowed / isolation |
|---|---|---|
| Runtime application | SELECT on Model B tables; INSERT on `exam_catalog_entry`, `catalog_legacy_map`, `rp_revision`, `rp_approval`, `rp_version`, `rp_event`. For `requirement_profile`, grant INSERT only on `catalog_entry_id, cycle_key, session_key, stage_key, created_by, created_at, updated_at`; defaults initialize workflow columns. Grant UPDATE only on `working_revision, working_state, active_version_id, next_revision, next_version_no, lock_token, updated_at`. Grant mapping UPDATE only on `decision`; service permits only the audited revocation transition. Legacy tables keep only the table-specific DML required by verified legacy paths; legacy `audit_log` is SELECT/INSERT. Read-only access to the target schema history if used by the readiness check. | No writes on `exam_category`, no UPDATE/DELETE of the four immutable history/snapshot tables, no DELETE on Model B tables, no schema-history writes, schema-wide or global write grants, DDL (including DROP needed for TRUNCATE), GRANT OPTION, account/role administration, or elevated definer routines available to the runtime. Human ADMIN actions use this same restricted account and are gated by Spring Security. |
| Migration job | Target schema only: CREATE for the additive tables/history; ALTER, CREATE, INSERT on the profile table for the FK ALTER; REFERENCES on declared parent tables; INSERT for seed rows; SELECT for validation and schema history plus INSERT/UPDATE on schema history as required by the pinned Flyway version. For a separately approved pending V4/V5 upgrade, add only privileges required by its fixed scripts for that job; rehearse the exact allowlist. | No application traffic, secrets in the web environment, account administration, GRANT OPTION, or general DROP/repair access. Run once per release as a controlled job using a pinned artifact and short-lived secret; disable automatic baselining there. |
| DB operator | Named, separately authenticated operator for account/grant provisioning, backups, restore and explicitly approved recovery; grant recovery privileges only when needed for the target operation. | Never a runtime or ordinary migration login; restrict, log and review use. |

For Model B deployments the web process must set `spring.flyway.enabled=false` and receive only the runtime database secret. Verify the target schema/version, applied migration checksums and required indexes/constraints out of band. Validate the effective identity and roles (`CURRENT_USER()`, `CURRENT_ROLE()`, `SHOW GRANTS` with relevant inherited/default/mandatory roles) on real pooled connections, not merely config names. Verify foreign-key checks enabled on connections used by the service. In isolated MySQL, prove the approved writes and locking read succeed and that prohibited updates, deletes and DDL fail. Grant audits and DML probes use a production-equivalent account; do not run destructive probes on production. See [MySQL grants](https://dev.mysql.com/doc/refman/8.0/en/show-grants.html) and [ALTER privileges](https://dev.mysql.com/doc/refman/8.0/en/alter-table.html).

Model B is disabled by default. A missing, failed or unverified deployment check blocks Model B access, including status confirmation: return safe 503 STATUS_UNKNOWN for the pinned status endpoint and no write/snapshot results. Alert operations, keep legacy routes/tools when safe, and never fall back to an elevated web login. Revalidate after role/secret/schema changes before enabling, and disable on detected drift. This design does not make the ledger tamper-evident: MySQL privileges prevent normal runtime overwrites/deletes, but a compromised app can fabricate structurally valid inserts or misattribute actors, and a privileged operator can change data. Use restricted incident access, backups, monitored external log copies where appropriate, and investigate corroborating evidence rather than treating an insert as proof of identity.



### Lifecycle, permissions and transaction contract

```text
profile created [no versions] + revision 1 DRAFT (one transaction)
DRAFT ──submit exact revision──> SUBMITTED ──approve exact revision──> APPROVED
SUBMITTED ──return with reason──> RETURNED
DRAFT / SUBMITTED / APPROVED / RETURNED ──material edit──> new revision DRAFT
APPROVED ──activate──> new immutable public version + pointer moved + no working draft
ACTIVE ──fork──> new working revision DRAFT (active pointer unchanged)
ACTIVE ──replace when next draft approved──> next public version (old one historical)
ACTIVE ──withdraw with reason──> no active version (history and outstanding draft retained)
```

ADMIN and EDITOR can create scoped profiles, draft, fork, submit, return, approve, and read admin history. ADMIN alone activates/replaces/withdraws or confirms mappings. The authenticated principal is resolved to an enabled admin user and ID server-side; never accept actor identity from the request. Return 401 unauthenticated and 403 authenticated without permission. Keep legacy ADMIN/EDITOR rules unchanged. Draft writes on an existing profile require exact `expectedRevision` (null for fork with no working draft) and `expectedToken`; activation additionally requires `expectedActiveVersionId` (explicit null is valid) and exact approved revision; withdrawal requires a non-null expected active version and token, not a draft revision. Fork names the exact active version or, if withdrawn, an explicitly chosen historical source version from the same scope. One working draft per profile. After withdrawal an existing draft stays editable; activation requires a fresh review of a new revision before putting the scope back online (reject submission/approval of a pre-withdrawal working revision with 409, and require both revision creation and approval events to follow the latest withdrawal event by event ID before activation; an explicit rebase can create a fresh DRAFT with the same content when no edits are needed, but an ordinary no-op save cannot). Scope change creates/uses a distinct profile with revision 1 or next revision and fresh approval; no moving snapshots. Identical canonical content saves are no-ops and retain approval. A returned revision must be edited before resubmission. Submission, approval and returns do not allocate a new revision. Approval of a revision is never changed or deleted.

**Independent verification.** The immutable revision `created_by` is the last material editor. Creating, forking, explicitly rebasing or materially editing creates a new revision attributed to that actor; submitting, renaming an account or a canonical no-op does not change the editor. Resolve the verifier to an enabled, named admin-user ID from the authenticated principal, never from request data. ADMIN and EDITOR may verify only someone else's submitted revision. Under the profile lock, check the exact revision and token, then compare stable IDs: matching IDs return 403 with no approval, event or state change, without an ADMIN override. No independent reviewer means the draft stays unapproved and cannot be activated. The appended approval stores the bound editor and verifier IDs; the composite FK binds it to the exact revision/editor and a MySQL CHECK rejects equal IDs. Test both constraints on 8.0.44 with default restrictive FK actions (no cascading clauses). If the engine cannot enforce that combination, require an equivalent authoritative INSERT guard on the approval row and prove it in MySQL before enabling; do not silently weaken to application-only enforcement. Routine per-request checks are not a defense against arbitrary SQL issued by a compromised runtime. Existing legacy verification rules are untouched.

**Material changes.** A change to rules, conditions, instructions, sources, evidence or enforceable limits creates a new immutable DRAFT revision and writes an invalidation event when an approval existed. The old approval remains historical and cannot authorize the new revision. A canonical no-op preserves approval and editor identity. Re-review the entire new revision; an active version never changes during this process. A scope correction requires a different scoped profile, not an edit of the tuple.


**Version allocation:** allocate `next_version_no` only in the successful activation transaction; no number at draft, submit, review, or fork. Before commit it is provisional. Failed activation rolls back the per-profile sequence; gaps in global AUTO_INCREMENT IDs are fine. Never repoint to an old version (no resurrection); re-release only via a new reviewed version. Example: approved r4 edited into r5 leaves the r4 approval in history, emits invalidation, and cannot produce v1 until r5 is approved and activated. Forking v1 as r6 leaves v1 active. When r6 activates as v2, v1 stays readable only to admin history; withdrawal removes v2 from visibility, not storage.

**Transaction sequence:** one Spring service transaction per command, no outbound calls, use normal rollback for errors including checked failures. Acquire the profile row first with the SQL below, then check authorization-sensitive state and client preconditions against that locked row. Updates advance `lock_token` once per successful state change (including submit/review). Insert the new revision and all audit events then advance the working pointer on edit; on activation insert version and its event(s), move active pointer, clear draft and advance sequence in the same transaction. On withdrawal record the old active version and reason, then set the pointer to NULL and advance the token. An edit racing activation either invalidates the approval first or loses the stale precondition; two activations with the same token cannot both win. Do not retry a stale command with refreshed values automatically. Map duplicate scope to 409 by constraint name, not by a pre-insert lookup; concurrent inserts are serialized by the unique index. Map transient lock timeouts/deadlocks to retryable 503 after rollback unless the entire transaction can safely be retried with original preconditions. A deterministic activation refusal records one `ACTIVATION_REFUSED` event via a committed **audit-only** result under the same profile lock. Once token, working state, revision and active-version preconditions match, missing independent approval is a 422 after that commit; stale preconditions or pre-withdrawal event chronology still return 409 without writing a refusal. Activation binds the APPROVED event to the exact approval row's profile, revision and reviewer, and compares its event ID and the revision creation event ID with the latest same-profile WITHDRAWN event ID. A refusal never creates a version or advances state, pointers, tokens or counters. A failed audit insert or commit cannot produce 422. Activation and withdrawal explicitly roll back on checked exceptions; operational logs are not business audit events.

```sql
-- Bound placeholders; the calling service has opened a transaction.
SELECT id, working_revision, working_state, active_version_id, next_revision,
       next_version_no, lock_token
FROM requirement_profile WHERE id = ? FOR UPDATE;

-- Activation: after locked precondition and exact approval checks.
INSERT INTO rp_version
  (profile_id, revision_no, version_no, activated_by, activated_at)
VALUES (?, ?, ?, ?, UTC_TIMESTAMP(6));

-- Append ACTIVATED or REPLACED to rp_event using the new version ID now.
-- Require exactly one event row before updating the active pointer.
UPDATE requirement_profile
SET active_version_id = ?, working_revision = NULL, working_state = 'NONE',
    next_version_no = next_version_no + 1, lock_token = lock_token + 1,
    updated_at = UTC_TIMESTAMP(6)
WHERE id = ? AND lock_token = ?;

-- Withdrawal, a separate command using the same locked read:
-- Append WITHDRAWN to rp_event with the old version ID and reason first.
-- Require exactly one event row before clearing the active pointer.
UPDATE requirement_profile
SET active_version_id = NULL, lock_token = lock_token + 1,
    updated_at = UTC_TIMESTAMP(6)
WHERE id = ? AND lock_token = ? AND active_version_id = ?;
```

Require one affected row for either UPDATE; otherwise roll back. Insert the associated `rp_event` in the same transaction with profile/revision, old/new IDs, stable actor and request ID. Return 201 on profile creation/activation, 200 on other successful commands, 404 missing resource, 409 stale token/revision, wrong lifecycle state, or duplicate scope, 422 invalid content/refusal (use 400 for malformed input). State changes and audit must roll back together if any insert fails. The existing AuditService authenticates actor names and uses a Spring transaction, but some legacy audit calls run from controllers after mutations; do not copy that boundary. This module owns its atomic events in the service transaction; reuse principal resolution and logging conventions, not the legacy notification approval ledger.

**Concurrency outcomes.** All mutating workflow commands lock the same profile row before reading state; do not evaluate preconditions from a pre-lock snapshot. For activation require the exact reviewed revision, expected active version (explicit null allowed on first activation), and token. For withdrawal require the exact non-null expected active version and token. In both orders of a race using the same initial state, winner and all its audit events commit before the loser checks its now-stale token. If activation wins, withdrawal returns 409 and does not touch the replacement; a further withdrawal must explicitly name the replacement and fresh token. If withdrawal wins, activation returns 409, leaves the pointer null, creates no version, and any subsequent release needs a post-withdrawal revision and independent approval. Two simultaneous withdrawals produce one success and one 409, with one event. For edit vs. approve, if edit wins the old review returns 409; if approval wins, the stale edit gets 409 and an explicit retry against the new token creates a new unapproved revision, preserving the old approval only in history. A failed audit insert prevents the pointer write and rolls back any provisional version. A later failure, including a checked exception after the real pointer write, rolls back the version, audit, pointer, draft state, token and counters together. No audit write in a separate transaction for a successful state change.


### Evidence, rule and review contract

The versioned snapshot is canonical UTF-8 logical JSON, schema version 1. Compute SHA-256 over deterministic serialization of validated content (sorted object keys, canonical scalar forms, preserve display order); hash is a reproducibility check, not authentication. No mutable lookups may alter live semantics: store rule labels and document keys in the snapshot; a legacy document-type code is an optional tool hint, never resolved dynamically for readiness. Validate these required record shapes:

- Root: `scope={examSlug,cycleKey,sessionKey,stageKey}` must match parent; `rules[]`, `evidence[]`, `issues[]`. Stable `documentKey` and `checkKey` are unique in their respective scopes. Rule: `documentKey,label,requiredness,fulfillment,instructions,condition,checks[]`. Requiredness is REQUIRED/OPTIONAL/CONDITIONAL. CONDITIONAL supplies `{questionKey,operator:"EQ",value}` over an explicitly reviewed boolean or enumerated answer; otherwise condition is null. Fulfillment is TOOLKIT, EXTERNAL_FILE or OFFICIAL_PORTAL. An OFFICIAL_PORTAL step has no Toolkit file output or machine file checks. Condition, fulfillment and requiredness need their own field-level citations.
- Check: `checkKey,kind,field,enforcement,value,evidenceKeys[]`. Kind is MACHINE, APPLICANT_CONFIRMATION, PORTAL or UNRESOLVED; enforcement is MANDATORY or PREFERRED. Numeric MACHINE fields are FILE_BYTES, WIDTH_PX, HEIGHT_PX, DPI and PDF_PAGE_COUNT. Also supported: FORMAT (MIME allowlist) and reviewed textual/manual instructions. Preserve `sourceValueText` (including official wording, original units and axes) independently of the machine value. Never infer a unit or reuse another examination's rule.

**Numeric requirements (Slice 1.2):** `value={unit,min?,minInclusive?,max?,maxInclusive?}` uses explicit reviewed units: B, kB (1,000 bytes), MB (1,000,000 bytes), KiB (1,024 bytes) or MiB (1,048,576 bytes) for FILE_BYTES; px for dimensions; dpi for DPI; pages for PDF_PAGE_COUNT. Bare KB or ambiguous wording must not choose a convention automatically. Bounds are positive safe-integer numbers or exact plain decimal strings (up to 16 integer and 9 fractional digits); non-file fields require integral quantities. Supply a boolean for every present bound, never for an absent bound. Normalize unflagged null ends to omission for new snapshots. Compare integer observations against exact thresholds: inclusive minimum uses ceil, exclusive minimum floor + 1, inclusive maximum floor, exclusive maximum ceil - 1. No floating-point rounding or display conversion may decide pass/fail. Reject empty or conflicting mandatory machine intervals. Continue to use reviewed unresolved checks with no machine value for unsupported or ambiguous sources. On public reads, unsafe or unitless historical bounds become UNRESOLVED with the official wording still shown; do not rewrite historical snapshots. Browser inability to measure a field (including DPI) is `CHECK_OFFICIAL_INSTRUCTIONS`, not a pass. Mandatory unresolved or failed checks bar a ready ZIP; preferred uncertainties are shown separately and cannot alone block mandatory readiness. Unresolved optional files are omitted. Replacing a file invalidates its validation and confirmations.
- Evidence record: `key, profileId, revisionNo, url, title, editionOrCorrigendum, publicationDate, checkedAt, checkedByAdminId, locator, excerpt, supports[]`. Publication date may be null; require the official edition/corrigendum identifier or a reviewed explicit “not stated.” Locator is a page, section or uniquely identifiable paragraph. Supports entries name `documentKey` + exact field path or `checkKey`, with stance SUPPORTS or CONFLICTS. Validate referential consistency in both directions, HTTPS official source and the excerpt’s applicability; a URL alone does not support a numeric rule. Trusted service sets association/actor fields, not clients. Every approved evidence record has an exact-revision reviewer via its immutable `rp_approval.reviewer_id`; this can differ from the source checker. Before approval, reviewer is absent. Optionally capture source digest and legacy citation/notification IDs as provenance, never as an automatic lookup or a public eligibility dependency.
- Issue: `issueKey, affected checks/fields, evidenceKeys, category, disposition, privateRationale, publicExplanation`. Categories include CONFLICTING_SOURCES, AMBIGUOUS_CONSTRAINT, MISSING_EVIDENCE and SCOPE_CONFLICT. Explain which sources disagree, and what cannot be determined. Material completeness/scope conflicts block approval/activation; localized uncertainties may be approved with explicit issue keys in `rp_approval.public_limitation_keys`, mandatory unresolved checks still block readiness. Show only curated public explanations. Keep reviewer notes private. Withdrawal reason is mandatory in `rp_event`, including emergency action; public API uses generic wording, never the private reason.
- Edit/fork: copy evidence into the new immutable snapshot with reassigned revision association and original check dates/attribution intact; changed evidence requires an attributable new check. Do not copy approval; require review of the full new snapshot. Preserve old evidence bytes, dissenting sources and all reviews. Activation compares the exact locked current approval/revision and its limitations; do not substitute source records by URL or “latest.”

### Applicant catalogue and checklist API (Slice 2)

The applicant path is `/exams` → `/exams/category/:categorySlug` → `/exams/:examSlug/requirements` → choose the exact cycle/session/stage → prepare, validate, download. The chosen profile can be reopened inside the tab without a notification or recruitment step. With the public frontend opt-in on, the legacy examination list remains at `/exams/legacy`; its recruitment, notification, and toolkit routes and APIs stay intact.

| Read-only endpoint | Applicant-safe response |
|---|---|
| `GET /api/public/exam-categories` | Nine category records `{slug,label}` in approved order, including categories with no eligible exams. |
| `GET /api/public/exam-categories/{categorySlug}/exams` | `[{slug,displayName,availability}]` for explicitly eligible exam slugs in that category. Empty category means no supported exam is listed, not that no documents are required. |
| `GET /api/public/exam-catalog/{examSlug}/requirements` | `{slug,displayName,availability,scopes:[{profileId,versionId,scope}]}`. Only active scopes are selectable. Scope is the exact `{examSlug,cycleKey,sessionKey,stageKey}` tuple. |
| `GET /api/public/requirement-profiles/{profileId}/active` | `{profileId,versionId,scope,rules,sources,limitations}` for the active eligible profile only. Sources expose public reference metadata, not editorial excerpts/notes; limitations are approved explicit public explanations. Rules expose a preparation method for known independent tools, external preparation, or official portal only. |

V6 has no publication field on catalogue entries; explicit eligibility is therefore supplied by `MODEL_B_PUBLIC_EXAMS` (eligible to offer an active profile) and `MODEL_B_UNSUPPORTED_EXAMS` (intentionally visible as not supported, taking precedence if a slug appears in both). Both are empty-by-default comma-separated sets of existing stable slugs. An unlisted exam is private; a listed eligible exam without an active version is `NOT_YET_VERIFIED`; an explicitly unsupported entry is `NOT_SUPPORTED`; an eligible exam with an active version is `VERIFIED_SUPPORTED`. This is not an automatic import or publishing step. Profile/status lookups never depend on notification publication. IDs are decimal signed-BIGINT strings, all applicant reads are `no-store`, and the separate public feature gates default off. The backend projects only applicant-safe fields; it never returns the stored snapshot wholesale.

Existing browser tools open separately; users select the resulting file back into the pinned checklist for local validation. Guidance does not substitute invented dimensions or limits. Exact rule checks distinguish automatic matches, applicant confirmation, official-portal requirements and unresolved information. An unanswered condition, mandatory unresolved check (including DPI where density cannot be reliably measured), or required portal step blocks a full ready ZIP. Failed or unresolved optional files are excluded. Evidence references link to the official source; validation is not a guarantee of acceptance by the authority.

The pinned session keeps files in this tab's memory, not in storage or on the server. Replacement must be explicitly adopted for the same profile and scope; files remain downloadable, but old validation and confirmations do not carry over. Closing or reloading the tab clears its in-memory session. Repeated status checks and a final post-assembly check govern the ready download; ordinary copies are separate. The checklist never silently switches versions.

### Public pinned status API

`GET /api/public/requirement-profiles/{profileId}/versions/{versionId}/status`. Public, no credentials or uploaded files; IDs are positive decimal signed-BIGINT strings (JavaScript lossless) in request/response. Query the primary database with one fresh statement (read committed), keyed by `rp_version(profile_id,id)` joined to the matching profile and stable catalog; select only scope, active pointer and `UTC_TIMESTAMP(6)`. A known version is one that was activated, not an editable draft. Do not select snapshot/approval/history columns. Return JSON:

```json
{
  "profileId": "31",
  "requestedVersionId": "92",
  "currentActiveVersionId": "94",
  "scope": {"examSlug":"jee-main","cycleKey":"2027","sessionKey":"session-1","stageKey":"application"},
  "status": "REPLACED",
  "checkedAt": "2026-12-04T07:45:19.123456Z",
  "message": "A newer checklist is active. Review it and revalidate."
}
```

| Condition | HTTP / status | Payload rules |
|---|---|---|
| Requested version equals active pointer | 200 ACTIVE_UNCHANGED | Current ID equals requested; scope + DB check timestamp present; message “This checklist was active at the check time.” |
| Same scope has another active ID | 200 REPLACED | Current ID differs; scope + timestamp present; message as above. |
| Known pair, pointer is null | 200 WITHDRAWN | Current ID null; scope + timestamp present; “No checklist for this scope is currently active. Check official instructions.” |
| Bad path value, overflow, zero | 400 STATUS_UNKNOWN | Unparseable ID fields null; scope, active ID and checkedAt null. |
| No matching ever-activated pair (including wrong profile) | 404 STATUS_UNKNOWN | Valid request IDs echoed; scope, active ID and checkedAt null; indistinguishable missing cases. |
| Rate limit, unavailable DB or unexpected failure | 429, 503 or 500 STATUS_UNKNOWN | Safe generic message, echoed valid IDs if available, no scope/current ID/check time. Retry-After only when known. |

All responses: `Cache-Control: no-store`, no ETag/304, no CDN caching, no service-worker cache/fallback; client uses `cache:"no-store"`. Network drop, timeout, invalid JSON, inconsistent IDs/scope, unexpected status or unavailable endpoint map to STATUS_UNKNOWN locally. No internal reason, rule, notes, or snapshot included. Never use an earlier check to authorize a new guided ready download. Check immediately before handing the prepared export to the browser, after ZIP assembly, and display **“Confirmed active at [check time]”** only on confirmed ACTIVE_UNCHANGED, rendering timestamp in the applicant’s time zone. No guarantee after that instant. In REPLACED, WITHDRAWN or STATUS_UNKNOWN, preserve local files and suppress current ready labels/downloads. Replacement requires explicit adoption and revalidation; withdrawal/unknown can offer clearly separate ordinary exports. Existing notification-backed UI/API remains unchanged in this slice.

### Acceptance matrix (proposed; not executed)

Gates: U = unit (pure policy, no DB); I = integration (real MySQL 8.0.44, HTTP where applicable); S = security (real pooled runtime account or authenticated API); C = concurrency (two independent MySQL connections and barriers, not sleeps); B = real browser, later applicant gate. Keep all Model B features disabled until applicable gates pass. For every denied command assert no unexpected revision, token, pointer, counter or audit mutation. Use synthetic records, compare persisted state after commit from a separate connection, and check public responses for leaked draft data or private reviewer notes.

| ID | Given / when | Required outcome and evidence |
|---|---|---|
| U1 | Compare scope keys with absent, unknown, noncanonical and duplicate alternatives | Reject invalid keys; reserved none is explicit, not a wildcard. |
| U2 | Change a rule, condition, source, citation, instruction or enforceable limit; compare canonical equivalent input | Each material change creates a distinct snapshot. A no-op preserves snapshot, editor and review. |
| U3 | Mandatory unknown limit, optional unknown item, unresolved condition, applicant attestation, and live portal photo | Never pass mandatory unknown, distinguish applicant attestation from machine Pass, block full readiness for required portal work, and never generate a portal file. |
| U4 | Parse pinned status responses with mismatched IDs, scope, missing fields, unexpected state or invalid timestamp | Fail closed to STATUS_UNKNOWN; never reuse a previous confirmation. |
| I-LC1 | Approved r4; parameterized material edit across the fields in U2 | 200 with new DRAFT r5. Old approval remains linked to r4, audit records invalidation exactly once, active snapshot unchanged. |
| I-LC2 | r5 current, only r4 approved; try stale review and activation naming r4 or r5 | 409; no new approval/version and no pointer or sequence change. |
| I-LC4 | Active v1, fork with the exact pointer | 200; new draft contains provenance with fresh revision binding and forker ID, no copied approval; v1 still active and unchanged. |
| I-LC5 | Approved r4, canonical no-op save or distinct user submits an existing DRAFT (separate fixtures) | No-op leaves editor, revision, token, approval and event count intact. Submit advances workflow/token only; does not replace editor. |
| I-LC6 | Withdraw v1 with a pre-withdrawal draft; try late approval and activation | 409 on both attempts; neither pre-withdrawal content nor late approval reopens it. New post-withdrawal revision plus independent review can activate a new version. |
| I-LC7 | Activate a current APPROVED draft without its independent approval; repeat with an injected refusal audit failure. | First returns 422 only after commit, with one refusal event and unchanged release state; audit failure returns a technical error with no event or state change. |
| I-DB2 | Attempt to point P1 to a valid version of P2 using runtime's permitted pointer column | Rejected specifically by same-profile FK; P1 unchanged. |
| I-DB3 | Two distinct independently approved revisions, same requested version number | Unique sequence specifically rejects duplicate; one version row remains. |
| I-EV1 | Submit wrong profile/revision evidence, missing exact numeric support or URL-only citation | 422; no new revision or approval from invalid evidence. Stale review of the corrected revision returns 409. |
| I-EV2 | Conflicting source excerpts; try approved localized limitation and separately a material scope conflict | Preserve both excerpts. Localized unresolved constraint is publicly disclosed and cannot pass. Material conflict blocks approval/activation; no pointer advance. |
| I-EV4 | Withdraw with blank then valid emergency reason | 422 then 200. Exactly one event with actor, old version and private reason; public response generic. |
| I-MAP1 | Confirm official exam match | Legacy exam and authority IDs and relationship bytes unchanged; use a new mapping record. |
| I-MAP2 | Candidate has ambiguous authority/category | Record ambiguity only: no confirmed map, profile or public data. |
| I-MAP3 | Two reviewed cycle records map to one catalog exam; try additional confirmed mapping of one old row, then explicitly revoke/remap | Allow many-to-one; duplicate confirmation rejected; original IDs and attributable revocation/history intact. |
| I-MAP4 | Populated MySQL 8.0.44 V5 restore with verified and draft notifications, requirements, citations and V4 settings; apply the future Model B migration | Flyway validates V1–V5 with identical checksums; V6+ added in order; nine categories only, zero profiles; compare IDs, rows, FKs, notification visibility and legacy API payload/workflows; H2 cannot substitute. Also rehearse V3→V4→V5→Model B and a clean build. |
| I-ST0 | GET pinned v1 while v1 is active, without credentials | 200 ACTIVE_UNCHANGED, matching IDs, scope and fresh timestamp; no-store, no 304, no writes or data leaks. |
| I-ST-A | Replace a pinned version mid-preparation | 200 REPLACED, current v2; v1 preserved. |
| I-ST-B | Withdraw a pinned version mid-preparation | 200 WITHDRAWN, null pointer; history intact and no fallback. |
| I-ST-C | Request final status after withdrawal, on behalf of a client with an assembled ZIP | 200 WITHDRAWN even if a previous check passed; no second write. |
| I-ST-D | Break access to the authoritative DB for the final check | 503 STATUS_UNKNOWN; no check time, scope, current pointer, or reused confirmation. |
| I-ST-E | Replace after preparation but before final download check | 200 REPLACED; never ACTIVE_UNCHANGED for pinned v1. |
| I-ST-N | Foreign pair, unknown ID, draft probe, zero, overflow and malformed identifier | Unknown/foreign/draft indistinguishable 404; malformed 400; STATUS_UNKNOWN with no scope or active version. |
| S-AU1 | Separate named editor and ADMIN verifier; activate/withdraw as ADMIN | All valid independent actions work; asserted actor IDs and exact reviewed revision in history. |
| S-AU2 | EDITOR independently verifies a different editor's revision; then attempts activation and withdrawal against otherwise valid states | Allowed review, 403 on both release commands with no state change. |
| S-AU3 | Anonymous, unrelated-role and disabled users invoke Admin read/write endpoints | 401/403 according to auth state; disabled accounts rejected; no private payload or mutation. |
| S-SE1 | ADMIN or EDITOR is the last material editor; try to approve own revision, including after submit by another person, a rename or no-op | Parameterized 403, no approval/transition/event; independently authenticated distinct account succeeds. |
| S-SE2 | Runtime pool attempts an approval with matching editor/reviewer IDs, then an approval that lies about the editor | Same-ID rejected by CHECK or equivalent DB guard; forged editor rejected by FK; valid distinct pair accepted. |
| S-LC3 | Active v1; try editing through any exposed route and overwrite/delete through actual runtime SQL permissions | No mutable version API; SQL denied, snapshot hash/bytes and pointer unchanged. |
| S-EV3 | Runtime pool attempts update/delete on revision, approval, version and audit; also DDL including TRUNCATE on disposable fixtures | All denied by grants, not just service rules. Verify authorized inserts work. DB operator privilege is separately controlled. |
| S-DB1 | Production-equivalent pooled login, including inherited/default/mandatory roles; exercise the real lock, valid writes and scope/pointer guards | Correct principal, sufficient column-specific permissions and no broad grants, dangerous DDL or elevated routine; permissions backed by behavioral probes. |
| S-DB2 | Run controlled migration job and web app separately, then test missing separation, excessive grants, bad history and failed checks | Migration job only can migrate; web Flyway disabled, no migration secret, no schema history writes; any unsafe setup disables Model B, status 503 STATUS_UNKNOWN. Verify legacy remains available where safe. |
| C-DB1 | Simultaneous create for same tuple | 201 and 409; one profile and first revision, one creation trail, no orphan rows. |
| C-DB4 | Two activations with same token | 201 and 409; one version, one audit event and one increment. |
| C-AW1 | Activation commits first; concurrent withdrawal expected old version/token | Withdrawal 409; replacement remains active, no withdrawal event. Explicit fresh command is needed to withdraw it. |
| C-AW2 | Withdrawal commits first; concurrent activation expected old version/token | Activation 409; pointer remains null, no new version/event, sequence unchanged; only fresh revision/review can reopen it. |
| C-WW1 | Multiple ADMIN withdrawals on one expected version/token | Only one 200; every loser 409; one event and null pointer. |
| C-EA1 | Edit commits first, then approval of old revision locks row; repeat with approval first | Edit-first: review 409. Approval-first: stale edit 409; explicit fresh edit succeeds, preserves prior approval historically and creates an unapproved revision. |
| C-DB5 | Verify audit insert precedes pointer update in activation and withdrawal; inject audit failure before pointer update and checked failure after a real pointer update. Check state from outside the command transaction. | 500/503; previous pointer, draft, token, counters and event set survive, no orphan version or committed partial change. Also verify lock timeout fails safely. |
| C-MAP3 | Concurrent attempts to confirm incompatible identities for one legacy record | At most one confirmed mapping; stale/conflicting request 409, previous references untouched. |
| B-A | New version while preparing | Preserve actual local file bytes, previews and progress; remove ready state, offer explicit revalidation without re-upload. |
| B-B | Withdrawal while preparing | Preserve local file bytes and ordinary export, remove ready labels; no fallback, no source-rule autofill. |
| B-C | Withdraw after ZIP build but before download handoff | No ready ZIP download; separate unverified export works and kept file bytes match. |
| B-D | Timeout/offline/invalid status at download; then restore known active same version | No cached readiness, no ready export while unknown. Local files preserved; fresh valid check permits existing unchanged outputs. |
| B-E | Replace after all files prepared but before final check | No ready ZIP until explicit switch and revalidation; files reused and no loss across replacement. |
| B-VA1 | Mixed valid, failed, unresolved, conditional, optional and portal-only checklist | Inspect ZIP bytes and entries: omit failed/unresolved and portal-only files; no full ready ZIP with mandatory blockers. Show “Confirmed active at [check time]” only for confirmed current status. Verify no applicant file upload and real output download on mobile and desktop. |

### V4/V5 compatibility, recovery and approval gates

The checked-out Flyway directory contains tracked V1–V3 and pending V4 (source settings; disabled by default) then V5 (notification revision and verification history). Preserve their bytes, scope and ordering. Model B comes **after the verified V5 baseline**; V6 is only the candidate if still next at implementation. Before provisioning anything, reconcile deployed `flyway_schema_history` with reviewed artifacts including checksums, versions and successful status. Do not assume either pending migration ran. If V4/V5 are missing, plan their separately authorized completion and rollout first; history drift or partially applied SQL blocks the job. No edits to applied migrations, silent baseline or automatic repair.

Keep legacy tables/IDs, routes, notification visibility, document requirement APIs, citations, audits, and V4/V5 behavior. Reuse Spring security, identifiers and browser tools. No backend dual-write, bulk remap, seed import or automatic conversion of legacy constraints. When the applicant UI is authorized, use a narrow Model B snapshot → tool DTO adapter that preserves units, caveats and portal-only handling; standalone and legacy screens keep the existing adapter/DTO. Stable catalog mappings are explicit links only. Restrictive FKs may block legacy hard deletes for referenced entities; cover safe 409 conflict and deactivation guidance without changing unrelated legacy behavior.

Rehearse on a restored populated MySQL copy with the exact privilege model; validate after each stage, confirm backups/restoration and preserve evidence. Additive DDL is not one rollbackable transaction across statements. If a migration stops partway, disable Model B, quarantine the failed deploy, inspect actual objects/history and use an operator-approved forward repair or restore. Never blindly rerun, edit history or drop the new tables as a rollback. Once the schema is verified, reversal of user exposure means feature-off and rollback to the compatible prior app, retaining all old and new rows. No tests or migration ran for this documentation update.

**Owner approvals already recorded:** Model B, runtime privilege separation, independent verification, and ADMIN-only activation/withdrawal. **Outstanding:** explicit authorization for the first schema/admin implementation slice, approved V4/V5 baseline and MySQL rehearsal before rollout, reviewed pilot exam mappings/content, and separate applicant routes/activation/release approvals.


### Slice 3 deployment readiness gate (2026-12-04)

The earlier implementation approvals and local acceptance are not deployment authorization. Treat the checks in this section as separate rollout gates, not as conclusions inferred from the local MySQL fixture. Developer Compose and the Dockerfiles are not production deployment, ingress, or routing evidence.

- **Artifact and database:** Before any contemplated rollout, identify one reviewed immutable build, pin the migration runner, confirm the target's authoritative writer, and reconcile Flyway history with that build. A populated V6 upgrade requires successful, checksum-matching V1–V5 first; opted-in runtime requires the expected V1–V6 history and verified schema constraints. Review a V4/V5 upgrade separately if the real target is behind. At the assessed Git HEAD (`e21f4bf`), V4–V6 and Model B changes are working-tree work and not yet part of a reviewed immutable release artifact.
- **Release controls:** Repository defaults are off, but these are not an independent approval barrier. The backend public flag can enable catalogue API reads independently of the admin and frontend flags, provided the database gate passes. Explicit eligible slugs gate exam rows, and an activated pointer gates checklist access. Empty allowlists do not hide category metadata on an enabled backend. Require an external release-control decision and verify the effective flags and allowlists of the packaged frontend and running backend. A generic green health endpoint is insufficient.
- **Failure and recovery:** Use the existing controlled migration and recovery procedure in [SECURITY.md](SECURITY.md#slice-3-readiness-evidence-and-release-controls). Turning features off and reverting to a compatible app while retaining the schema is the first containment action. A pre-migration restore is data recovery, not an in-place down migration; reconcile any newer writes before a cutover. Do not drop V6 tables or rewrite history as a routine rollback.
- **Production evidence:** Require effective runtime grants on the app pool, independent writer-routing evidence, enforced ingress limits, uncached status through the real ingress, production readiness/rollback controls, and physical-device acceptance or an explicit waiver. Local fixture evidence does not close these gates.


### Slice 3.1 release-candidate integrity

At the reconciliation point, `main` and cached `origin/main` both pointed to `e21f4bfe9b232727ae07ab7655c92a7d1b7b9d0a`. The index was empty. That commit contains V1–V3, not V4–V6 or the untracked Model B files. The reviewed working-tree inputs and diagnostic build measurements are recorded in PROJECT_STATUS.md. These are not a candidate commit, endorsed release artifacts, or deployment approval.

The release unit must bind the reviewed V4 source-settings code, V5 review-revision code, V6 Model B code, tests, and supporting documents to one immutable commit. The V6 migration is applied from the separate `db/modelb` location only by the controlled migration job. Establish a successful checksum-matching V1–V5 baseline first, apply only the reviewed V6 on the approved target, then verify V1–V6 against the runtime integrity gate. Preserve historical migration bytes; do not rewrite baseline checksums. The isolated rehearsal describes recoverability, not production state.

Isolation here means exam catalogue eligibility and profile/cycle/session/stage integrity, not a tenant security boundary. Public reads must remain active-only and constrained by the same-profile keys. Status must use the exact activated profile/version pair and a fresh authoritative read. Rebuild and verify these boundaries from the approved commit; this assessment does not infer hosting behavior from the working tree.
