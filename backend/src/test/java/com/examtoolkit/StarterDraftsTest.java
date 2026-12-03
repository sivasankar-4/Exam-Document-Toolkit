package com.examtoolkit;

import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.Test;
import org.springframework.core.io.ClassPathResource;
import org.springframework.jdbc.datasource.init.ScriptUtils;

import java.sql.DriverManager;
import java.sql.SQLException;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;

class StarterDraftsTest {
    @Test
    void importsOnlySourceBackedDraftsAndCanBeRunTwice() throws SQLException {
        String url = "jdbc:h2:mem:" + UUID.randomUUID()
                + ";MODE=MySQL;DATABASE_TO_LOWER=TRUE;DB_CLOSE_DELAY=-1";
        Flyway.configure().dataSource(url, "sa", "").load().migrate();

        try (var connection = DriverManager.getConnection(url, "sa", "");
             var statement = connection.createStatement()) {
            connection.setAutoCommit(false);
            var script = new ClassPathResource("starter-drafts.sql");
            ScriptUtils.executeSqlScript(connection, script);
            statement.executeUpdate("UPDATE notification SET title = 'Reviewed draft title' WHERE identifier = 'UPSC 04/2027'");
            ScriptUtils.executeSqlScript(connection, script);
            try (var existing = statement.executeQuery("SELECT title FROM notification WHERE identifier = 'UPSC 04/2027'")) {
                existing.next();
                assertEquals("Reviewed draft title", existing.getString("title"));
            }
            try (var counts = statement.executeQuery("""
                    SELECT
                      (SELECT COUNT(*) FROM notification) AS total,
                      (SELECT COUNT(*) FROM notification
                        WHERE status = 'DRAFT' AND effective_from IS NULL AND effective_to IS NULL) AS drafts,
                      (SELECT COUNT(*) FROM notification WHERE publication_date IS NULL) AS unknown_publication_dates,
                      (SELECT COUNT(*) FROM official_source s
                        JOIN notification n ON n.id = s.notification_id AND n.official_url = s.url
                        WHERE s.notes IS NOT NULL) AS sources,
                      (SELECT COUNT(*) FROM verification_record) AS verifications,
                      (SELECT COUNT(*) FROM document_requirement) AS requirements
                    """)) {
                counts.next();
                assertEquals(56, counts.getInt("total"));
                assertEquals(56, counts.getInt("drafts"));
                assertEquals(56, counts.getInt("sources"));
                assertEquals(4, counts.getInt("unknown_publication_dates"));
                assertEquals(0, counts.getInt("verifications"));
                assertEquals(0, counts.getInt("requirements"));
            }
            connection.rollback();
        }
    }
}

