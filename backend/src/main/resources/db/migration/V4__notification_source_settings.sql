-- Phase 1: admin source settings only. No seed data, checks, or polling jobs.
CREATE TABLE notification_source_setting (
    id BIGINT NOT NULL AUTO_INCREMENT,
    authority_id BIGINT NOT NULL,
    name VARCHAR(200) NOT NULL,
    url VARCHAR(500) NOT NULL,
    url_key CHAR(64) NOT NULL,
    source_type VARCHAR(10) NOT NULL,
    monitoring_enabled BOOLEAN NOT NULL DEFAULT FALSE,
    interval_minutes INT NOT NULL DEFAULT 1440,
    created_at DATETIME NOT NULL,
    updated_at DATETIME NOT NULL,
    PRIMARY KEY (id),
    CONSTRAINT fk_source_setting_authority FOREIGN KEY (authority_id) REFERENCES exam_authority (id),
    CONSTRAINT uk_source_setting_authority_url UNIQUE (authority_id, url_key),
    CONSTRAINT ck_source_setting_type CHECK (source_type IN ('HTML', 'PDF', 'RSS', 'ATOM', 'API')),
    CONSTRAINT ck_source_setting_interval CHECK (interval_minutes BETWEEN 60 AND 10080)
);
