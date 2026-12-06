package com.examtoolkit.requirementprofile;

import com.examtoolkit.common.ApiException;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.ClassPathResource;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.ConnectionCallback;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

import java.io.BufferedReader;
import java.io.IOException;
import java.io.InputStreamReader;
import java.nio.charset.StandardCharsets;
import java.sql.Connection;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Statement;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.regex.Pattern;
import java.util.zip.CRC32;

/** Checks the actual transaction's database identity, schema and privilege boundary. */
@Component
public class ModelBAccess {
    private static final String UNAVAILABLE = "Requirement profiles are not available";
    private static final Pattern SCHEMA = Pattern.compile("[A-Za-z0-9_]{1,64}");
    private static final Pattern ACCOUNT = Pattern.compile("[A-Za-z0-9_.-]{1,32}@[A-Za-z0-9_.:%-]{1,255}");
    private static final Pattern TARGET = Pattern.compile("`([A-Za-z0-9_]+)`\\.`([a-z0-9_]+)`");
    private static final Pattern GRANT = Pattern.compile("GRANT (.+) ON (.+) TO (.+)");
    private static final Pattern PRIVILEGE = Pattern.compile("(SELECT|INSERT|UPDATE|DELETE)(?:\\s*\\(([^()]+)\\))?");
    private static final Set<String> UPDATE_PROFILE = Set.of("working_revision", "working_state", "active_version_id",
            "next_revision", "next_version_no", "lock_token", "updated_at");
    private static final Set<String> INSERT_PROFILE = Set.of("catalog_entry_id", "cycle_key", "session_key", "stage_key",
            "created_by", "created_at", "updated_at");
    private static final Set<String> INSERT_IMMUTABLE = Set.of("exam_catalog_entry", "rp_revision", "rp_version",
            "rp_event", "rp_approval", "catalog_legacy_map");
    private static final Set<String> REQUIRED_SELECT = Set.of("exam_category", "exam_catalog_entry", "requirement_profile",
            "rp_revision", "rp_version", "rp_event", "rp_approval", "catalog_legacy_map", "flyway_schema_history");
    private static final Set<String> APPEND_ONLY_LEGACY = Set.of("audit_log", "verification_record",
            "admin_permission", "admin_role");
    private static final Set<String> LEGACY_MUTABLE = Set.of("exam_authority", "examination", "recruitment", "notification",
            "official_source", "document_type", "document_requirement", "admin_role_permission", "admin_user",
            "admin_user_role", "notification_import_evidence", "notification_source_setting");
    private static final List<String> MIGRATIONS = List.of("db/migration/V1__initial_schema.sql",
            "db/migration/V2__notification_identifier_versions.sql",
            "db/migration/V3__private_notification_import_evidence.sql",
            "db/migration/V4__notification_source_settings.sql",
            "db/migration/V5__verification_content_revision.sql",
            "db/modelb/V6__requirement_profiles.sql");

    private final JdbcTemplate jdbc;
    private final boolean enabled;
    private final boolean flywayEnabled;
    private final String schema;
    private final String runtimeAccount;

    public ModelBAccess(JdbcTemplate jdbc, @Value("${app.model-b.enabled:false}") boolean enabled,
                        @Value("${spring.flyway.enabled:false}") boolean flywayEnabled,
                        @Value("${app.model-b.schema:}") String schema,
                        @Value("${app.model-b.runtime-account:}") String runtimeAccount) {
        this.jdbc = jdbc;
        this.enabled = enabled;
        this.flywayEnabled = flywayEnabled;
        this.schema = schema;
        this.runtimeAccount = runtimeAccount;
    }

    /** Call from inside every gated service transaction, before touching Model B data. */
    public void requireAvailable() {
        if (!enabled) throw unavailable();
        requireDatabaseAvailable();
    }

    /** Reuse the same database boundary for independently gated, read-only public operations. */
    void requireDatabaseAvailable() {
        if (flywayEnabled || !SCHEMA.matcher(schema).matches()
                || !ACCOUNT.matcher(runtimeAccount).matches()) {
            throw unavailable();
        }
        boolean safe;
        try {
            safe = Boolean.TRUE.equals(jdbc.execute((ConnectionCallback<Boolean>) this::safeConnection));
        } catch (RuntimeException ex) {
            // Do not propagate SQL diagnostics, roles, grants, usernames or connection strings.
            throw unavailable();
        }
        if (!safe) {
            throw unavailable();
        }
    }

    private static ApiException unavailable() {
        return new ApiException(HttpStatus.SERVICE_UNAVAILABLE, UNAVAILABLE);
    }

    private boolean safeConnection(Connection connection) throws SQLException {
        if (!"MySQL".equals(connection.getMetaData().getDatabaseProductName())) {
            return false;
        }
        try (Statement s = connection.createStatement()) {
            try (ResultSet rs = s.executeQuery("""
                    SELECT CURRENT_USER(), DATABASE(), CURRENT_ROLE(), @@GLOBAL.mandatory_roles,
                           @@SESSION.foreign_key_checks
                    """)) {
                if (!rs.next() || !runtimeAccount.equals(rs.getString(1)) || !schema.equals(rs.getString(2))
                        || !"NONE".equals(rs.getString(3)) || !"".equals(rs.getString(4)) || rs.getInt(5) != 1) {
                    return false;
                }
            }
            List<String> grants = new ArrayList<>();
            try (ResultSet rs = s.executeQuery("SHOW GRANTS FOR CURRENT_USER()")) {
                while (rs.next()) {
                    grants.add(rs.getString(1));
                }
            }
            return approvedGrants(grants, schema, runtimeAccount) && historyMatches(s) && constraintsPresent(s);
        }
    }

    static boolean approvedGrants(List<String> grants, String schema, String account) {
        String[] principal = account.split("@", -1);
        String quoted = "`" + principal[0] + "`@`" + principal[1] + "`";
        String single = "'" + principal[0] + "'@'" + principal[1] + "'";
        Set<String> select = new HashSet<>();
        Set<String> insert = new HashSet<>();
        Set<String> insertProfile = new HashSet<>();
        Set<String> updateProfile = new HashSet<>();
        Set<String> updateMapping = new HashSet<>();
        for (String statement : grants) {
            var grant = GRANT.matcher(statement);
            if (!grant.matches() || !(quoted.equals(grant.group(3)) || single.equals(grant.group(3)))) {
                // Roles (including inactive assignments), grant option and unknown forms are not permitted.
                return false;
            }
            if ("*.*".equals(grant.group(2))) {
                if (!"USAGE".equals(grant.group(1))) {
                    return false;
                }
                continue;
            }
            var target = TARGET.matcher(grant.group(2));
            if (!target.matches() || !schema.equals(target.group(1))) {
                return false;
            }
            String table = target.group(2);
            for (String item : grant.group(1).split(",\\s*(?![^()]*\\))")) {
                var p = PRIVILEGE.matcher(item.trim());
                if (!p.matches()) {
                    return false;
                }
                String verb = p.group(1);
                Set<String> columns = new HashSet<>();
                if (p.group(2) != null) {
                    for (String col : p.group(2).split(",")) {
                        String name = col.trim().replace("`", "");
                        if (!name.matches("[a-z_]+")) {
                            return false;
                        }
                        columns.add(name);
                    }
                }
                if (REQUIRED_SELECT.contains(table)) {
                    if ("SELECT".equals(verb) && columns.isEmpty()) {
                        select.add(table);
                    } else if ("INSERT".equals(verb) && INSERT_IMMUTABLE.contains(table) && columns.isEmpty()) {
                        insert.add(table);
                    } else if ("requirement_profile".equals(table) && "INSERT".equals(verb)
                            && !columns.isEmpty() && INSERT_PROFILE.containsAll(columns)) {
                        insertProfile.addAll(columns);
                    } else if ("requirement_profile".equals(table) && "UPDATE".equals(verb)
                            && !columns.isEmpty() && UPDATE_PROFILE.containsAll(columns)) {
                        updateProfile.addAll(columns);
                    } else if ("catalog_legacy_map".equals(table) && "UPDATE".equals(verb)
                            && columns.equals(Set.of("decision"))) {
                        updateMapping.add("decision");
                    } else {
                        return false;
                    }
                } else if (!(columns.isEmpty() && (LEGACY_MUTABLE.contains(table)
                        || APPEND_ONLY_LEGACY.contains(table) && Set.of("SELECT", "INSERT").contains(verb)))) {
                    return false;
                }
            }
        }
        return select.containsAll(REQUIRED_SELECT) && insert.containsAll(INSERT_IMMUTABLE)
                && insertProfile.equals(INSERT_PROFILE) && updateProfile.equals(UPDATE_PROFILE)
                && updateMapping.equals(Set.of("decision"));
    }

    private static boolean historyMatches(Statement s) throws SQLException {
        int index = 0;
        try (ResultSet rs = s.executeQuery("""
                SELECT version, type, script, checksum, success
                FROM flyway_schema_history ORDER BY installed_rank
                """)) {
            while (rs.next()) {
                if (!rs.getBoolean(5)) {
                    return false;
                }
                if (rs.getString(1) == null && "SCHEMA".equals(rs.getString(2)) && index == 0) {
                    continue;
                }
                if (index == MIGRATIONS.size() || !"SQL".equals(rs.getString(2))
                        || !Integer.toString(index + 1).equals(rs.getString(1))) {
                    return false;
                }
                String resource = MIGRATIONS.get(index++);
                String script = resource.substring(resource.lastIndexOf('/') + 1);
                int recorded = rs.getInt(4);
                if (rs.wasNull() || !script.equals(rs.getString(3)) || recorded != flywayChecksum(resource)) {
                    return false;
                }
            }
        }
        return index == MIGRATIONS.size();
    }

    /** Same CRC32 over UTF-8 lines, no line delimiters / initial BOM, as Flyway SQL migrations. */
    private static int flywayChecksum(String resource) {
        CRC32 sum = new CRC32();
        try (var lines = new BufferedReader(new InputStreamReader(
                new ClassPathResource(resource).getInputStream(), StandardCharsets.UTF_8))) {
            String line = lines.readLine();
            if (line != null && line.startsWith("\uFEFF")) {
                line = line.substring(1);
            }
            while (line != null) {
                sum.update(line.getBytes(StandardCharsets.UTF_8));
                line = lines.readLine();
            }
            return (int) sum.getValue();
        } catch (IOException ex) {
            throw new IllegalStateException("Migration artifact unavailable");
        }
    }

    private static boolean constraintsPresent(Statement s) throws SQLException {
        Set<String> tables = new HashSet<>();
        try (ResultSet rs = s.executeQuery("""
                SELECT table_name FROM information_schema.tables
                WHERE table_schema=DATABASE() AND engine='InnoDB'
                """)) {
            while (rs.next()) {
                tables.add(rs.getString(1));
            }
        }
        if (!tables.containsAll(REQUIRED_SELECT)) {
            return false;
        }
        Map<String, String> unique = new HashMap<>();
        try (ResultSet rs = s.executeQuery("""
                SELECT table_name,index_name,column_name FROM information_schema.statistics
                WHERE table_schema=DATABASE() AND non_unique=0 AND index_name IN ('uq_rp_scope','uq_rpv_owner','uq_rpv_sequence')
                ORDER BY seq_in_index
                """)) {
            while (rs.next()) {
                unique.merge(rs.getString(1) + "." + rs.getString(2), rs.getString(3), (a, b) -> a + "," + b);
            }
        }
        if (!"catalog_entry_id,cycle_key,session_key,stage_key".equals(unique.get("requirement_profile.uq_rp_scope"))
                || !"profile_id,id".equals(unique.get("rp_version.uq_rpv_owner"))
                || !"profile_id,version_no".equals(unique.get("rp_version.uq_rpv_sequence"))) {
            return false;
        }
        Map<String, String> foreign = new HashMap<>();
        try (ResultSet rs = s.executeQuery("""
                SELECT table_name,constraint_name,column_name,referenced_table_name,referenced_column_name
                FROM information_schema.key_column_usage
                WHERE constraint_schema=DATABASE() AND referenced_table_schema=DATABASE()
                  AND constraint_name IN ('fk_rp_active','fk_rpa_exact_editor') ORDER BY ordinal_position
                """)) {
            while (rs.next()) {
                foreign.merge(rs.getString(1) + "." + rs.getString(2),
                        rs.getString(3) + ":" + rs.getString(4) + "." + rs.getString(5),
                        (a, b) -> a + "," + b);
            }
        }
        if (!"id:rp_version.profile_id,active_version_id:rp_version.id".equals(
                foreign.get("requirement_profile.fk_rp_active"))
                || !("profile_id:rp_revision.profile_id,revision_no:rp_revision.revision_no,"
                    + "revision_editor_id:rp_revision.created_by").equals(foreign.get("rp_approval.fk_rpa_exact_editor"))) {
            return false;
        }
        try (ResultSet rs = s.executeQuery("""
                SELECT cc.check_clause FROM information_schema.table_constraints tc
                JOIN information_schema.check_constraints cc USING(constraint_schema,constraint_name)
                WHERE tc.constraint_schema=DATABASE() AND tc.table_name='rp_approval'
                  AND tc.constraint_name='ck_rpa_independent' AND tc.enforced='YES'
                """)) {
            return rs.next() && "reviewer_id<>revision_editor_id".equals(
                    rs.getString(1).replaceAll("[\\s`()]", ""));
        }
    }
}
