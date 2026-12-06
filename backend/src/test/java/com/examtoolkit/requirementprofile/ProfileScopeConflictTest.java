package com.examtoolkit.requirementprofile;

import org.junit.jupiter.api.Test;
import org.springframework.dao.DuplicateKeyException;

import java.sql.SQLException;

import static org.assertj.core.api.Assertions.assertThat;

class ProfileScopeConflictTest {
    @Test
    void matchesOnlyTheExactMySqlScopeKey() {
        assertThat(ProfileWorkflow.duplicateScope(duplicate("requirement_profile.uq_rp_scope", "23000", 1062))).isTrue();
        assertThat(ProfileWorkflow.duplicateScope(duplicate("uq_rp_scope", "23000", 1062))).isTrue();
        assertThat(ProfileWorkflow.duplicateScope(duplicate("requirement_profile.PRIMARY", "23000", 1062))).isFalse();
        assertThat(ProfileWorkflow.duplicateScope(duplicate("requirement_profile.uq_rp_scope_extra", "23000", 1062))).isFalse();
        assertThat(ProfileWorkflow.duplicateScope(duplicate("another_table.uq_rp_scope", "23000", 1062))).isFalse();
        assertThat(ProfileWorkflow.duplicateScope(duplicate("uq_rp_scope", "23000", 1452))).isFalse();
        assertThat(ProfileWorkflow.duplicateScope(duplicate("uq_rp_scope", "23505", 1062))).isFalse();
        assertThat(ProfileWorkflow.duplicateScope(new DuplicateKeyException("uq_rp_scope"))).isFalse();
    }

    private static DuplicateKeyException duplicate(String key, String state, int code) {
        return new DuplicateKeyException("duplicate", new SQLException("Duplicate entry 'fixture' for key '" + key + "'", state, code));
    }
}
