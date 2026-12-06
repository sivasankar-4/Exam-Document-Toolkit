-- Model B Slice 1. MySQL 8.0.16+ only: keep this location out of H2 and normal startup.
-- Include both classpath:db/migration and classpath:db/modelb in the controlled Flyway job.
-- Only nine reference categories are seeded; no catalog entries, profiles or legacy data are imported.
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

INSERT INTO exam_category (id, slug, label, sort_order) VALUES
  (1, 'ssc', 'SSC', 10),
  (2, 'upsc', 'UPSC', 20),
  (3, 'banking', 'Banking', 30),
  (4, 'railways', 'Railways', 40),
  (5, 'neet', 'NEET', 50),
  (6, 'jee', 'JEE', 60),
  (7, 'state-psc', 'State PSC', 70),
  (8, 'other-government-exams', 'Other Government Exams', 80),
  (9, 'other-entrance-exams', 'Other Entrance Exams', 90);
