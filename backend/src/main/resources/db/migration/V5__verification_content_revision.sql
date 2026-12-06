-- Existing reviews are kept as revision 0. Published content keeps its existing visibility.
ALTER TABLE notification ADD COLUMN content_revision BIGINT NOT NULL DEFAULT 0;
ALTER TABLE verification_record ADD COLUMN content_revision BIGINT NOT NULL DEFAULT 0;

-- An old approval of unpublished content cannot prove which content was reviewed.
UPDATE notification
SET status = 'DRAFT', content_revision = 1, last_reviewed_date = NULL
WHERE status = 'VERIFIED' OR
      (status = 'DRAFT' AND EXISTS (
          SELECT 1 FROM verification_record r WHERE r.notification_id = notification.id
      ));
