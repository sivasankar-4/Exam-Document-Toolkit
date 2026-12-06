package com.examtoolkit;

import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.Test;
import org.springframework.core.io.ClassPathResource;
import org.springframework.jdbc.datasource.init.ScriptUtils;

import java.sql.DriverManager;
import java.sql.Statement;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;

class VerificationRevisionMigrationTest {
    @Test
    void upgradePreservesPublishedContentAndHistoryButDiscardsLegacyUnpublishedApproval() throws Exception {
        String url = "jdbc:h2:mem:" + UUID.randomUUID() + ";MODE=MySQL;DATABASE_TO_LOWER=TRUE;DB_CLOSE_DELAY=-1";
        Flyway.configure().dataSource(url, "sa", "").target("4").load().migrate();
        try (var conn = DriverManager.getConnection(url, "sa", ""); var sql = conn.createStatement()) {
            ScriptUtils.executeSqlScript(conn, new ClassPathResource("starter-drafts.sql"));
            sql.executeUpdate("""
                    UPDATE notification SET status = 'PUBLISHED', last_reviewed_date = DATE '2026-12-01'
                    WHERE identifier = 'UPSC 04/2027'
                    """);
            sql.executeUpdate("""
                    UPDATE notification SET status = 'VERIFIED', last_reviewed_date = DATE '2026-12-01'
                    WHERE identifier = 'UPSC 03/2027'
                    """);
            sql.executeUpdate("""
                    INSERT INTO verification_record (notification_id, verified_by, outcome, notes, verified_at)
                    SELECT id, 'historical actor', 'VERIFIED', 'historical evidence', CURRENT_TIMESTAMP
                    FROM notification WHERE identifier IN ('UPSC 04/2027', 'UPSC 03/2027')
                    """);
            sql.executeUpdate("""
                    INSERT INTO audit_log (actor, action, entity_type, entity_id, details, created_at)
                    SELECT 'historical actor', 'VERIFY', 'Notification', id, 'historic audit', CURRENT_TIMESTAMP
                    FROM notification WHERE identifier = 'UPSC 03/2027'
                    """);

            assertThat(Flyway.configure().dataSource(url, "sa", "").load().migrate().migrationsExecuted).isEqualTo(1);
            assertThat(count(sql, "SELECT COUNT(*) FROM notification")).isEqualTo(56);
            assertThat(count(sql, "SELECT COUNT(*) FROM official_source")).isEqualTo(56);
            assertThat(count(sql, """
                    SELECT COUNT(*) FROM notification n JOIN verification_record r ON r.notification_id = n.id
                    WHERE n.identifier = 'UPSC 04/2027' AND n.status = 'PUBLISHED'
                      AND n.content_revision = r.content_revision AND n.last_reviewed_date = DATE '2026-12-01'
                    """)).isEqualTo(1);
            assertThat(count(sql, """
                    SELECT COUNT(*) FROM notification n JOIN verification_record r ON r.notification_id = n.id
                    WHERE n.identifier = 'UPSC 03/2027' AND n.status = 'DRAFT' AND n.last_reviewed_date IS NULL
                      AND n.content_revision = 1 AND r.content_revision = 0
                      AND r.verified_by = 'historical actor' AND r.notes = 'historical evidence'
                    """)).isEqualTo(1);
            assertThat(count(sql, "SELECT COUNT(*) FROM verification_record")).isEqualTo(2);
            assertThat(count(sql, "SELECT COUNT(*) FROM audit_log WHERE details = 'historic audit'")).isEqualTo(1);
        }
    }

    private int count(Statement statement, String query) throws Exception {
        try (var result = statement.executeQuery(query)) {
            result.next();
            return result.getInt(1);
        }
    }
}
