package com.examtoolkit;

import com.examtoolkit.common.ApiException;
import org.flywaydb.core.Flyway;
import org.springframework.http.HttpStatus;
import com.examtoolkit.requirementprofile.ModelBAccess;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.DriverManagerDataSource;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;

import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardOpenOption;
import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.SQLException;
import java.sql.Statement;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.junit.jupiter.api.Assertions.assertThrows;

/**
 * Real MySQL only. Set EXAM_TOOLKIT_ISOLATED_MYSQL_PORT to the port of a fresh,
 * loopback-only 8.0.44 test server initialized in a modelb-mysql-<uuid> directory.
 * Refuses live/default ports and other data directories before issuing any writes.
 */
@EnabledIfEnvironmentVariable(named = "EXAM_TOOLKIT_ISOLATED_MYSQL_PORT", matches = "[1-9][0-9]{3,4}")
class ModelBMySqlTest {

    @Test
    void migratesPopulatedV5AndEnforcesDatabaseIntegrityAndRuntimePrivileges() throws Exception {
        int port = Integer.parseInt(System.getenv("EXAM_TOOLKIT_ISOLATED_MYSQL_PORT"));
        assertThat(port).isBetween(1024, 65535).isNotIn(3306, 33060);
        String suffix = UUID.randomUUID().toString().replace("-", "");
        String schema = "modelb_it_" + suffix;
        String migrator = "mbm_" + suffix.substring(0, 24);
        String v6Migrator = "mbv_" + suffix.substring(0, 24);
        String runtime = "mbr_" + suffix.substring(0, 24);
        String migrationPassword = UUID.randomUUID().toString();
        String v6Password = UUID.randomUUID().toString();
        String runtimePassword = UUID.randomUUID().toString();
        String base = "jdbc:mysql://127.0.0.1:" + port + "/";
        String options = "?sslMode=DISABLED&allowPublicKeyRetrieval=true&connectTimeout=3000&socketTimeout=12000";
        String url = base + schema + options;

        try (var root = DriverManager.getConnection(base + options, "root", "");
             var provision = root.createStatement()) {
            assertThat(scalar(provision, "SELECT @@port")).isEqualTo(Integer.toString(port));
            assertThat(scalar(provision, "SELECT @@datadir")).matches("(?i).*[/\\\\]modelb-mysql-[0-9a-f]{32}[/\\\\]?");
            assertThat(scalar(provision, "SELECT @@version")).startsWith("8.0.44");
            assertThat(scalar(provision, "SELECT @@bind_address")).isEqualTo("127.0.0.1");

            provision.execute("CREATE DATABASE " + schema);
            boolean handoff = false;
            try {
                createUser(provision, migrator, migrationPassword);
                createUser(provision, v6Migrator, v6Password);
                createUser(provision, runtime, runtimePassword);
                // Disposable baseline setup only; production grants are scoped separately.
                grant(provision, migrator, "ALL PRIVILEGES", schema + ".*");
                assertThat(flyway(url, migrator, migrationPassword, false).migrate().migrationsExecuted)
                        .isEqualTo(5);

                grantV6Migration(provision, v6Migrator, schema);
                try (var c = DriverManager.getConnection(url, migrator, migrationPassword);
                     var sql = c.createStatement()) {
                    seedLegacy(sql);
                    var beforeRows = snapshotLegacy(sql);
                    var beforeHistory = rows(sql, """
                            SELECT version,checksum,success FROM flyway_schema_history
                            WHERE version IN ('1','2','3','4','5') ORDER BY installed_rank
                            """);
                    assertThat(beforeHistory).hasSize(5);
                    var rerun = flyway(url, v6Migrator, v6Password, true).migrate();
                    assertThat(rerun.migrationsExecuted).isEqualTo(1);
                    assertThat(flyway(url, v6Migrator, v6Password, true).validateWithResult().validationSuccessful).isTrue();
                    try (var migration = DriverManager.getConnection(url, v6Migrator, v6Password);
                         var check = migration.createStatement()) {
                        assertThat(scalar(check, "SELECT CURRENT_USER()")).isEqualTo(v6Migrator + "@localhost");
                        expectSql(check, "UPDATE notification SET status=status", 1142);
                        expectSql(check, "DELETE FROM rp_event", 1142);
                    }
                    assertThat(snapshotLegacy(sql)).isEqualTo(beforeRows);
                    assertThat(rows(sql, """
                            SELECT version,checksum,success FROM flyway_schema_history
                            WHERE version IN ('1','2','3','4','5') ORDER BY installed_rank
                            """)).isEqualTo(beforeHistory);
                    assertThat(scalar(sql, "SELECT version FROM flyway_schema_history WHERE version='6' AND success=1"))
                            .isEqualTo("6");
                    assertThat(rows(sql, "SELECT label FROM exam_category ORDER BY sort_order"))
                            .containsExactly(List.of("SSC"), List.of("UPSC"), List.of("Banking"), List.of("Railways"),
                                    List.of("NEET"), List.of("JEE"), List.of("State PSC"),
                                    List.of("Other Government Exams"), List.of("Other Entrance Exams"));
                    assertThat(scalar(sql, "SELECT COUNT(*) FROM requirement_profile")).isEqualTo("0");
                }
                grantRuntime(provision, runtime, schema);
                var jdbc = new JdbcTemplate(new DriverManagerDataSource(url, runtime, runtimePassword));
                String runtimeAccount = runtime + "@localhost";
                new ModelBAccess(jdbc, true, false, schema, runtimeAccount).requireAvailable();
                assertThat(assertThrows(ApiException.class,
                        () -> new ModelBAccess(jdbc, false, false, schema, runtimeAccount).requireAvailable()).getStatus())
                        .isEqualTo(HttpStatus.SERVICE_UNAVAILABLE);
                assertThat(assertThrows(ApiException.class,
                        () -> new ModelBAccess(jdbc, true, true, schema, runtimeAccount).requireAvailable()).getStatus())
                        .isEqualTo(HttpStatus.SERVICE_UNAVAILABLE);
                var elevated = new JdbcTemplate(new DriverManagerDataSource(url, migrator, migrationPassword));
                assertThat(assertThrows(ApiException.class,
                        () -> new ModelBAccess(elevated, true, false, schema, migrator + "@localhost").requireAvailable()).getStatus())
                        .isEqualTo(HttpStatus.SERVICE_UNAVAILABLE);
                try (var c = DriverManager.getConnection(url, runtime, runtimePassword);
                     var sql = c.createStatement()) {
                    assertThat(scalar(sql, "SELECT CURRENT_USER()")).isEqualTo(runtime + "@localhost");
                    verifyModelB(sql, c);
                }
                if ("1".equals(System.getenv("EXAM_TOOLKIT_ISOLATED_MYSQL_HANDOFF"))) {
                    try (var fixture = DriverManager.getConnection(url, migrator, migrationPassword);
                         var sql = fixture.createStatement()) {
                        seedHttpFixture(sql);
                    }
                    Path config = Path.of(scalar(provision, "SELECT @@datadir")).resolve("modelb-http.env");
                    Files.writeString(config, "MB_HTTP_URL=" + url + "\nMB_HTTP_USER=" + runtime
                            + "\nMB_HTTP_PASSWORD=" + runtimePassword + "\nMB_HTTP_ACCOUNT=" + runtimeAccount + "\n",
                            StandardOpenOption.CREATE_NEW, StandardOpenOption.WRITE);
                    handoff = true;
                }
            } finally {
                if (!handoff) {
                    provision.execute("DROP USER IF EXISTS '" + runtime + "'@'localhost', '" + migrator
                            + "'@'localhost', '" + v6Migrator + "'@'localhost'");
                    provision.execute("DROP DATABASE " + schema);
                }
            }
        }
    }

    private static Flyway flyway(String url, String user, String password, boolean all) {
        return Flyway.configure().dataSource(url, user, password).baselineOnMigrate(false)
                .locations(all ? new String[] {"classpath:db/migration", "classpath:db/modelb"}
                        : new String[] {"classpath:db/migration"}).load();
    }

    private static void createUser(Statement sql, String user, String password) throws SQLException {
        try {
            sql.execute("CREATE USER '" + user + "'@'localhost' IDENTIFIED BY '" + password + "'");
        } catch (SQLException ex) {
            throw new SQLException("Could not create isolated fixture user: SQL state " + ex.getSQLState());
        }
    }

    private static void grant(Statement sql, String user, String permissions, String object) throws SQLException {
        sql.execute("GRANT " + permissions + " ON " + object + " TO '" + user + "'@'localhost'");
    }

    private static void grantV6Migration(Statement sql, String user, String db) throws SQLException {
        grant(sql, user, "SELECT, INSERT, UPDATE", db + ".flyway_schema_history");
        for (var table : List.of("exam_authority", "examination", "admin_user")) {
            grant(sql, user, "REFERENCES", db + "." + table);
        }
        grant(sql, user, "CREATE, REFERENCES, INSERT", db + ".exam_category");
        grant(sql, user, "CREATE, REFERENCES", db + ".exam_catalog_entry");
        grant(sql, user, "CREATE, REFERENCES, ALTER, INSERT", db + ".requirement_profile");
        for (var table : List.of("rp_revision", "rp_approval", "rp_version")) {
            grant(sql, user, "CREATE, REFERENCES", db + "." + table);
        }
        for (var table : List.of("rp_event", "catalog_legacy_map")) {
            grant(sql, user, "CREATE", db + "." + table);
        }
    }

    private static void grantRuntime(Statement sql, String user, String db) throws SQLException {
        for (String t : List.of("exam_category", "flyway_schema_history")) grant(sql, user, "SELECT", db + "." + t);
        for (String t : List.of("exam_catalog_entry", "catalog_legacy_map", "rp_revision", "rp_approval",
                "rp_version", "rp_event")) grant(sql, user, "SELECT, INSERT", db + "." + t);
        grant(sql, user, "UPDATE (decision)", db + ".catalog_legacy_map");
        grant(sql, user, "INSERT", db + ".admin_permission");
        grant(sql, user, "INSERT", db + ".admin_role");
        grant(sql, user, "INSERT, DELETE", db + ".admin_role_permission");
        for (String table : List.of("exam_authority", "examination", "admin_user", "admin_user_role",
                "admin_role", "admin_role_permission", "admin_permission")) {
            grant(sql, user, "SELECT", db + "." + table);
        }
        grant(sql, user, """
                SELECT, INSERT (catalog_entry_id,cycle_key,session_key,stage_key,created_by,created_at,updated_at),
                UPDATE (working_revision,working_state,active_version_id,next_revision,next_version_no,lock_token,updated_at)
                """, db + ".requirement_profile");
    }

    private static void seedHttpFixture(Statement sql) throws SQLException {
        sql.executeUpdate("""
                INSERT INTO exam_authority(name,website_url,created_at,updated_at)
                VALUES('Model B Fixture Authority','https://fixture.gov.in',NOW(),NOW())
                """);
        sql.executeUpdate("""
                INSERT INTO admin_user(username,password_hash,enabled,created_at,updated_at)
                VALUES ('mb-editor','not-a-real-hash',1,NOW(),NOW()),
                       ('mb-editor2','not-a-real-hash',1,NOW(),NOW()),
                       ('mb-admin','not-a-real-hash',1,NOW(),NOW())
                """);
        sql.executeUpdate("INSERT INTO admin_role(name) VALUES ('EDITOR'),('ADMIN')");
        sql.executeUpdate("""
                INSERT INTO admin_user_role(user_id,role_id)
                SELECT u.id,r.id FROM admin_user u JOIN admin_role r
                    ON r.name = CASE WHEN u.username='mb-admin' THEN 'ADMIN' ELSE 'EDITOR' END
                WHERE u.username IN ('mb-editor','mb-editor2','mb-admin')
                """);
    }

    private static void seedLegacy(Statement sql) throws SQLException {
        for (String s : List.of(
                "INSERT INTO exam_authority(id,name,created_at,updated_at) VALUES(1,'Synthetic authority',NOW(),NOW())",
                "INSERT INTO examination(id,authority_id,name,category,created_at,updated_at) VALUES(2,1,'Synthetic exam','OTHER',NOW(),NOW())",
                "INSERT INTO recruitment(id,examination_id,name,created_at,updated_at) VALUES(3,2,'Synthetic recruitment',NOW(),NOW())",
                """
                INSERT INTO notification(id,recruitment_id,identifier,title,version,status,publication_date,official_url,created_at,updated_at,content_revision)
                VALUES (4,3,'synthetic-published','Published synthetic','1','PUBLISHED','2025-01-01','https://example.invalid/published',NOW(),NOW(),2),
                       (5,3,'synthetic-draft','Draft synthetic','1','DRAFT','2025-01-01','https://example.invalid/draft',NOW(),NOW(),3)
                """,
                "INSERT INTO official_source(id,notification_id,source_type,url,created_at) VALUES(6,4,'PDF','https://example.invalid/evidence',NOW())",
                "INSERT INTO document_type(id,code,name) VALUES(7,'PHOTO','Synthetic photo')",
                "INSERT INTO document_requirement(id,notification_id,document_type_id,mandatory,max_size_bytes,created_at,updated_at) VALUES(8,4,7,1,81920,NOW(),NOW())",
                "INSERT INTO verification_record(id,notification_id,verified_by,outcome,verified_at,content_revision) VALUES(9,4,'fixture','VERIFIED',NOW(),2)",
                """
                INSERT INTO notification_source_setting(id,authority_id,name,url,url_key,source_type,created_at,updated_at)
                VALUES (10,1,'Synthetic monitoring source','https://example.invalid/evidence',SHA2('fixture',256),'PDF',NOW(),NOW())
                """,
                """
                INSERT INTO admin_user(id,username,password_hash,enabled,created_at,updated_at)
                VALUES(11,'synthetic-editor','not-a-real-hash',1,NOW(),NOW()),(12,'synthetic-reviewer','not-a-real-hash',1,NOW(),NOW())
                """,
                "INSERT INTO audit_log(id,actor,action,entity_type,entity_id,created_at) VALUES(13,'fixture','VERIFY','Notification',4,NOW())"
        )) sql.executeUpdate(s);
    }

    private static List<List<List<String>>> snapshotLegacy(Statement sql) throws SQLException {
        var state = new ArrayList<List<List<String>>>();
        for (String t : List.of("exam_authority", "examination", "recruitment", "notification", "official_source",
                "document_type", "document_requirement", "verification_record", "notification_source_setting",
                "admin_user", "audit_log")) state.add(rows(sql, "SELECT * FROM " + t + " ORDER BY id"));
        return state;
    }

    private static String scalar(Statement sql, String query) throws SQLException {
        return rows(sql, query).getFirst().getFirst();
    }

    private static List<List<String>> rows(Statement sql, String query) throws SQLException {
        try (var r = sql.executeQuery(query)) {
            var rows = new ArrayList<List<String>>();
            while (r.next()) {
                var fields = new ArrayList<String>();
                for (int i = 1; i <= r.getMetaData().getColumnCount(); i++) fields.add(r.getString(i));
                rows.add(fields);
            }
            return rows;
        }
    }

    private static void expectSql(Statement sql, String command, int code) {
        assertThat(assertThrows(SQLException.class, () -> sql.execute(command)).getErrorCode()).isEqualTo(code);
    }

    private static void verifyModelB(Statement sql, Connection c) throws SQLException {
        sql.executeUpdate("""
                INSERT INTO exam_catalog_entry(id,slug,display_name,category_id,authority_id,created_by,created_at)
                VALUES(21,'synthetic','Synthetic', (SELECT id FROM exam_category WHERE slug='ssc'),1,11,NOW())
                """);
        String scope = """
                INSERT INTO requirement_profile(catalog_entry_id,cycle_key,session_key,stage_key,created_by,created_at,updated_at)
                VALUES(21,'%s','none','application',11,NOW(),NOW())
                """;
        sql.executeUpdate(scope.formatted("2025"));
        expectSql(sql, scope.formatted("2025"), 1062);
        sql.executeUpdate(scope.formatted("2026"));
        String first = scalar(sql, "SELECT id FROM requirement_profile WHERE cycle_key='2025'");
        String second = scalar(sql, "SELECT id FROM requirement_profile WHERE cycle_key='2026'");
        c.setAutoCommit(false);
        assertThat(scalar(sql, "SELECT id FROM requirement_profile WHERE id=" + first + " FOR UPDATE")).isEqualTo(first);
        c.commit();
        c.setAutoCommit(true);

        sql.executeUpdate("""
                INSERT INTO rp_revision(profile_id,revision_no,schema_version,snapshot,snapshot_sha256,created_by,created_at)
                VALUES(%s,1,1,JSON_OBJECT('rules',JSON_ARRAY()),UNHEX(SHA2('{}',256)),11,NOW())
                """.formatted(first));
        String approval = """
                INSERT INTO rp_approval(profile_id,revision_no,revision_editor_id,reviewer_id,reviewer_label,approved_at,public_limitation_keys)
                VALUES(%s,1,%s,%s,'fixture',NOW(),JSON_ARRAY())
                """;
        expectSql(sql, approval.formatted(first, "11", "11"), 3819);
        expectSql(sql, approval.formatted(first, "12", "11"), 1452);
        sql.executeUpdate(approval.formatted(first, "11", "12"));
        sql.executeUpdate("INSERT INTO rp_version(id,profile_id,revision_no,version_no,activated_by,activated_at)"
                + " VALUES(91," + first + ",1,1,12,NOW())");
        sql.executeUpdate("UPDATE requirement_profile SET active_version_id=91 WHERE id=" + first);
        expectSql(sql, "UPDATE requirement_profile SET active_version_id=91 WHERE id=" + second, 1452);
        sql.executeUpdate("INSERT INTO rp_event(profile_id,revision_no,new_version_id,event_type,actor_id,actor_label,request_id,occurred_at)"
                + " VALUES(" + first + ",1,91,'ACTIVATED',12,'fixture',UUID(),NOW())");
        for (String t : List.of("rp_revision", "rp_approval", "rp_version", "rp_event")) {
            expectSql(sql, "UPDATE " + t + " SET profile_id=profile_id", 1142);
            expectSql(sql, "DELETE FROM " + t, 1142);
            expectSql(sql, "TRUNCATE TABLE " + t, 1142);
            assertThat(scalar(sql, "SELECT COUNT(*) FROM " + t)).isEqualTo("1");
        }
        expectSql(sql, "UPDATE flyway_schema_history SET success=success", 1142);
        assertThat(scalar(sql, "SELECT active_version_id FROM requirement_profile WHERE id=" + first)).isEqualTo("91");
        assertThat(scalar(sql, "SELECT active_version_id FROM requirement_profile WHERE id=" + second)).isNull();
    }
}

