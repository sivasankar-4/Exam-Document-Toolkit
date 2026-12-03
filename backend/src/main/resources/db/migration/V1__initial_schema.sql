-- V1: Initial schema for the Universal Exam Document Toolkit.
-- Schema only. NO exam data is seeded here or anywhere else:
-- specifications enter the system only through the verified admin workflow.

CREATE TABLE exam_authority (
    id          BIGINT       NOT NULL AUTO_INCREMENT,
    name        VARCHAR(200) NOT NULL,
    short_name  VARCHAR(50)  NULL,
    website_url VARCHAR(500) NULL,
    description TEXT         NULL,
    created_at  DATETIME     NOT NULL,
    updated_at  DATETIME     NOT NULL,
    PRIMARY KEY (id),
    CONSTRAINT uk_authority_name UNIQUE (name)
);

CREATE TABLE examination (
    id           BIGINT       NOT NULL AUTO_INCREMENT,
    authority_id BIGINT       NOT NULL,
    name         VARCHAR(200) NOT NULL,
    code         VARCHAR(50)  NULL,
    category     VARCHAR(100) NOT NULL,
    description  TEXT         NULL,
    created_at   DATETIME     NOT NULL,
    updated_at   DATETIME     NOT NULL,
    PRIMARY KEY (id),
    CONSTRAINT fk_examination_authority FOREIGN KEY (authority_id) REFERENCES exam_authority (id),
    CONSTRAINT uk_examination_authority_name UNIQUE (authority_id, name)
);
CREATE INDEX idx_examination_category ON examination (category);
CREATE INDEX idx_examination_name ON examination (name);

CREATE TABLE recruitment (
    id             BIGINT       NOT NULL AUTO_INCREMENT,
    examination_id BIGINT       NOT NULL,
    name           VARCHAR(200) NOT NULL,
    exam_year      INT          NULL,
    description    TEXT         NULL,
    created_at     DATETIME     NOT NULL,
    updated_at     DATETIME     NOT NULL,
    PRIMARY KEY (id),
    CONSTRAINT fk_recruitment_examination FOREIGN KEY (examination_id) REFERENCES examination (id),
    CONSTRAINT uk_recruitment_exam_name UNIQUE (examination_id, name)
);

CREATE TABLE notification (
    id                 BIGINT       NOT NULL AUTO_INCREMENT,
    recruitment_id     BIGINT       NOT NULL,
    identifier         VARCHAR(100) NOT NULL,
    title              VARCHAR(300) NOT NULL,
    exam_year          INT          NULL,
    version            VARCHAR(30)  NOT NULL,
    status             VARCHAR(20)  NOT NULL DEFAULT 'DRAFT',
    publication_date   DATE         NULL,
    effective_from     DATE         NULL,
    effective_to       DATE         NULL,
    official_url       VARCHAR(500) NULL,
    last_reviewed_date DATE         NULL,
    created_at         DATETIME     NOT NULL,
    updated_at         DATETIME     NOT NULL,
    PRIMARY KEY (id),
    CONSTRAINT fk_notification_recruitment FOREIGN KEY (recruitment_id) REFERENCES recruitment (id),
    CONSTRAINT uk_notification_identifier UNIQUE (identifier)
);
CREATE INDEX idx_notification_status ON notification (status);

CREATE TABLE official_source (
    id                 BIGINT       NOT NULL AUTO_INCREMENT,
    notification_id    BIGINT       NOT NULL,
    source_type        VARCHAR(30)  NOT NULL,
    url                VARCHAR(500) NULL,
    document_reference VARCHAR(300) NULL,
    page_reference     VARCHAR(100) NULL,
    notes              TEXT         NULL,
    created_at         DATETIME     NOT NULL,
    PRIMARY KEY (id),
    CONSTRAINT fk_source_notification FOREIGN KEY (notification_id) REFERENCES notification (id)
);

CREATE TABLE document_type (
    id          BIGINT       NOT NULL AUTO_INCREMENT,
    code        VARCHAR(50)  NOT NULL,
    name        VARCHAR(150) NOT NULL,
    description TEXT         NULL,
    PRIMARY KEY (id),
    CONSTRAINT uk_document_type_code UNIQUE (code)
);

CREATE TABLE document_requirement (
    id                        BIGINT       NOT NULL AUTO_INCREMENT,
    notification_id           BIGINT       NOT NULL,
    document_type_id          BIGINT       NOT NULL,
    mandatory                 BOOLEAN      NOT NULL DEFAULT TRUE,
    -- Accepted input formats as a JSON array stored as text, e.g. ["JPEG","PNG"]
    accepted_input_formats    TEXT         NULL,
    output_format             VARCHAR(20)  NULL,
    min_size_bytes            BIGINT       NULL,
    max_size_bytes            BIGINT       NULL,
    width_px                  INT          NULL,
    height_px                 INT          NULL,
    min_width_px              INT          NULL,
    max_width_px              INT          NULL,
    min_height_px             INT          NULL,
    max_height_px             INT          NULL,
    aspect_ratio              VARCHAR(20)  NULL,
    background_rule           VARCHAR(300) NULL,
    additional_instructions   TEXT         NULL,
    source_reference          VARCHAR(300) NULL,
    needs_review              BOOLEAN      NOT NULL DEFAULT FALSE,
    display_order             INT          NOT NULL DEFAULT 0,
    created_at                DATETIME     NOT NULL,
    updated_at                DATETIME     NOT NULL,
    PRIMARY KEY (id),
    CONSTRAINT fk_requirement_notification FOREIGN KEY (notification_id) REFERENCES notification (id),
    CONSTRAINT fk_requirement_doctype FOREIGN KEY (document_type_id) REFERENCES document_type (id),
    CONSTRAINT uk_requirement_notification_type UNIQUE (notification_id, document_type_id)
);

CREATE TABLE verification_record (
    id              BIGINT       NOT NULL AUTO_INCREMENT,
    notification_id BIGINT       NOT NULL,
    verified_by     VARCHAR(100) NOT NULL,
    outcome         VARCHAR(20)  NOT NULL,
    notes           TEXT         NULL,
    verified_at     DATETIME     NOT NULL,
    PRIMARY KEY (id),
    CONSTRAINT fk_verification_notification FOREIGN KEY (notification_id) REFERENCES notification (id)
);
CREATE INDEX idx_verification_notification ON verification_record (notification_id, verified_at);

CREATE TABLE admin_permission (
    id          BIGINT       NOT NULL AUTO_INCREMENT,
    name        VARCHAR(100) NOT NULL,
    description VARCHAR(300) NULL,
    PRIMARY KEY (id),
    CONSTRAINT uk_permission_name UNIQUE (name)
);

CREATE TABLE admin_role (
    id          BIGINT       NOT NULL AUTO_INCREMENT,
    name        VARCHAR(50)  NOT NULL,
    description VARCHAR(300) NULL,
    PRIMARY KEY (id),
    CONSTRAINT uk_role_name UNIQUE (name)
);

CREATE TABLE admin_role_permission (
    role_id       BIGINT NOT NULL,
    permission_id BIGINT NOT NULL,
    PRIMARY KEY (role_id, permission_id),
    CONSTRAINT fk_rp_role FOREIGN KEY (role_id) REFERENCES admin_role (id),
    CONSTRAINT fk_rp_permission FOREIGN KEY (permission_id) REFERENCES admin_permission (id)
);

CREATE TABLE admin_user (
    id            BIGINT       NOT NULL AUTO_INCREMENT,
    username      VARCHAR(100) NOT NULL,
    password_hash VARCHAR(100) NOT NULL,
    display_name  VARCHAR(150) NULL,
    enabled       BOOLEAN      NOT NULL DEFAULT TRUE,
    created_at    DATETIME     NOT NULL,
    updated_at    DATETIME     NOT NULL,
    PRIMARY KEY (id),
    CONSTRAINT uk_admin_user_username UNIQUE (username)
);

CREATE TABLE admin_user_role (
    user_id BIGINT NOT NULL,
    role_id BIGINT NOT NULL,
    PRIMARY KEY (user_id, role_id),
    CONSTRAINT fk_ur_user FOREIGN KEY (user_id) REFERENCES admin_user (id),
    CONSTRAINT fk_ur_role FOREIGN KEY (role_id) REFERENCES admin_role (id)
);

CREATE TABLE audit_log (
    id          BIGINT       NOT NULL AUTO_INCREMENT,
    actor       VARCHAR(100) NOT NULL,
    action      VARCHAR(100) NOT NULL,
    entity_type VARCHAR(100) NOT NULL,
    entity_id   BIGINT       NULL,
    details     TEXT         NULL,
    created_at  DATETIME     NOT NULL,
    PRIMARY KEY (id)
);
CREATE INDEX idx_audit_created ON audit_log (created_at);
