package com.examtoolkit.requirementprofile;

import com.examtoolkit.common.ApiException;
import org.junit.jupiter.api.Test;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.http.HttpStatus;

import java.util.ArrayList;
import java.util.List;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verifyNoInteractions;

class ModelBAccessTest {
    private static final String DB = "mb_test";
    private static final String ACTOR = "web_runtime@localhost";
    private static final String GRANTEE = "`web_runtime`@`localhost`";

    @Test
    void allowsExactColumnGrantsInMysqlOrder() {
        assertTrue(knownGrants(grants()));
    }

    @Test
    void refusesSchemaWideGrantRoleAssignmentForeignSchemaAndGrantOption() {
        for (String extra : List.of(
                "GRANT SELECT ON `mb_test`.* TO " + GRANTEE,
                "GRANT `operator`@`%` TO " + GRANTEE,
                "GRANT SELECT ON `other`.`rp_event` TO " + GRANTEE,
                grant("SELECT", "rp_event") + " WITH GRANT OPTION",
                "GRANT SELECT ON *.* TO " + GRANTEE)) {
            var rows = grants();
            rows.add(extra);
            assertFalse(knownGrants(rows), extra);
        }
    }

    @Test
    void rejectsBroadWritesAndMissingRequiredPrivileges() {
        for (String deny : List.of(grant("UPDATE", "requirement_profile"), grant("UPDATE", "rp_event"),
                grant("DELETE", "rp_approval"), grant("DROP", "rp_revision"),
                grant("INSERT", "exam_category"), grant("UPDATE (slug)", "exam_catalog_entry"),
                grant("UPDATE (created_by)", "requirement_profile"))) {
            var rows = grants();
            rows.add(deny);
            assertFalse(knownGrants(rows), deny);
        }
        var rows = grants();
        rows.remove(grant("SELECT, INSERT", "rp_event"));
        assertFalse(knownGrants(rows));
    }

    @Test
    void featureDisabledOrFlywayEnabledNeverOpensConnection() {
        JdbcTemplate jdbc = mock(JdbcTemplate.class);
        for (ModelBAccess gate : List.of(new ModelBAccess(jdbc, false, false, DB, ACTOR),
                new ModelBAccess(jdbc, true, true, DB, ACTOR),
                new ModelBAccess(jdbc, true, false, "", ACTOR),
                new ModelBAccess(jdbc, true, false, DB, ""))) {
            var ex = assertThrows(ApiException.class, gate::requireAvailable);
            assertEquals(HttpStatus.SERVICE_UNAVAILABLE, ex.getStatus());
            assertEquals("Requirement profiles are not available", ex.getMessage());
        }
        verifyNoInteractions(jdbc);
    }

    private static boolean knownGrants(List<String> grants) {
        return ModelBAccess.approvedGrants(grants, DB, ACTOR);
    }

    private static ArrayList<String> grants() {
        var rows = new ArrayList<String>();
        rows.add("GRANT USAGE ON *.* TO " + GRANTEE);
        for (String table : List.of("rp_revision", "rp_approval", "rp_version", "rp_event", "exam_catalog_entry")) {
            rows.add(grant("SELECT, INSERT", table));
        }
        rows.add(grant("SELECT", "exam_category"));
        rows.add(grant("SELECT", "flyway_schema_history"));
        rows.add(grant("SELECT, INSERT, UPDATE (`decision`)", "catalog_legacy_map"));
        rows.add(grant("""
                SELECT, INSERT (`updated_at`, `created_by`, `stage_key`, `created_at`,
                  `catalog_entry_id`, `cycle_key`, `session_key`),
                UPDATE (`lock_token`, `working_state`, `working_revision`, `active_version_id`,
                  `updated_at`, `next_revision`, `next_version_no`)
                """.replaceAll("\\s+", " ").trim(), "requirement_profile"));
        return rows;
    }

    private static String grant(String privileges, String table) {
        return "GRANT " + privileges + " ON `" + DB + "`.`" + table + "` TO " + GRANTEE;
    }
}
