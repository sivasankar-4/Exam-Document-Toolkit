-- Admin-only snapshot of exact PDF import evidence; never joined into the public catalogue.
CREATE TABLE notification_import_evidence (
    notification_id BIGINT NOT NULL,
    evidence_json MEDIUMTEXT NOT NULL,
    PRIMARY KEY (notification_id),
    CONSTRAINT fk_notification_import_evidence_notification FOREIGN KEY (notification_id) REFERENCES notification (id)
);
