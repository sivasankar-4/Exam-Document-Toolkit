package com.examtoolkit;

import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.Test;
import org.springframework.core.io.ClassPathResource;
import org.springframework.jdbc.datasource.init.ScriptUtils;

import java.sql.DriverManager;
import java.sql.SQLException;
import java.sql.Statement;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;

class SourceSettingsMigrationTest {
    @Test
    void addsSettingsToPopulatedV3WithoutChangingNotifications() throws SQLException {
        String isolatedMysql = System.getenv("EXAM_TOOLKIT_PHASE1_ISOLATED_JDBC");
        boolean mysql = isolatedMysql != null && !isolatedMysql.isBlank();
        if (mysql && !isolatedMysql.matches("jdbc:mysql://127[.]0[.]0[.]1:[0-9]{4,5}/phase1_isolated")) {
            throw new IllegalStateException("Expected dedicated loopback phase1_isolated test schema");
        }
        String jdbc = mysql ? isolatedMysql : "jdbc:h2:mem:" + UUID.randomUUID()
                + ";MODE=MySQL;DATABASE_TO_LOWER=TRUE;DB_CLOSE_DELAY=-1";
        String user = mysql ? "root" : "sa";
        String password = mysql ? System.getenv("EXAM_TOOLKIT_PHASE1_ISOLATED_PASSWORD") : "";
        Flyway.configure().dataSource(jdbc, user, password).target("3").load().migrate();

        try (var connection = DriverManager.getConnection(jdbc, user, password);
             var statement = connection.createStatement()) {
            ScriptUtils.executeSqlScript(connection, new ClassPathResource("starter-drafts.sql"));
            assertEquals(1, statement.executeUpdate(
                    "UPDATE notification SET status = 'PUBLISHED' WHERE identifier = 'UPSC 04/2027'"));
            assertEquals("1:PUBLISHED", publishedVersion(statement));
        }

        var migration = Flyway.configure().dataSource(jdbc, user, password).target("4").load().migrate();
        assertEquals(1, migration.migrationsExecuted);
        try (var connection = DriverManager.getConnection(jdbc, user, password);
             var statement = connection.createStatement()) {
            assertEquals(56, count(statement, "notification"));
            assertEquals(56, count(statement, "official_source"));
            assertEquals("1:PUBLISHED", publishedVersion(statement));
            assertEquals(0, count(statement, "notification_source_setting"));
            String fixture = """
                    INSERT INTO notification_source_setting
                        (authority_id, name, url, url_key, source_type, created_at, updated_at)
                    SELECT a.id, 'UPSC test', 'https://upsc.gov.in/notices', REPEAT('a',64),
                           'HTML', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
                    FROM exam_authority a WHERE a.short_name = 'UPSC'
                    """;
            assertEquals(1, statement.executeUpdate(fixture));
            try (var result = statement.executeQuery("SELECT monitoring_enabled, interval_minutes FROM notification_source_setting")) {
                assertTrue(result.next());
                assertFalse(result.getBoolean(1));
                assertEquals(1440, result.getInt(2));
            }
            assertThrows(SQLException.class, () -> statement.executeUpdate(fixture));
            assertThrows(SQLException.class, () -> statement.executeUpdate(
                    "UPDATE notification_source_setting SET interval_minutes = 59"));
            assertThrows(SQLException.class, () -> statement.executeUpdate(
                    "UPDATE notification_source_setting SET source_type = 'UNKNOWN'"));
            assertThrows(SQLException.class, () -> statement.executeUpdate(
                    "UPDATE notification_source_setting SET authority_id = -1"));
        }
    }

    private static int count(Statement statement, String table) throws SQLException {
        try (var result = statement.executeQuery("SELECT COUNT(*) FROM " + table)) {
            assertTrue(result.next());
            return result.getInt(1);
        }
    }

    private static String publishedVersion(Statement statement) throws SQLException {
        try (var result = statement.executeQuery(
                "SELECT version, status FROM notification WHERE identifier = 'UPSC 04/2027'")) {
            assertTrue(result.next());
            return result.getString(1) + ":" + result.getString(2);
        }
    }
}
