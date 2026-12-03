-- Preserve prior versions while preventing duplicate versions of the same notice.
ALTER TABLE notification
    ADD CONSTRAINT uk_notification_identifier_version UNIQUE (identifier, version);

ALTER TABLE notification DROP CONSTRAINT uk_notification_identifier;
