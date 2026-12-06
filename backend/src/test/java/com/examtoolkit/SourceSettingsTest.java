package com.examtoolkit;

import com.examtoolkit.admin.AdminRole;
import com.examtoolkit.admin.AdminRoleRepository;
import com.examtoolkit.admin.AdminUser;
import com.examtoolkit.admin.AdminUserRepository;
import com.examtoolkit.authority.ExamAuthority;
import com.examtoolkit.authority.ExamAuthorityRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.databind.ObjectMapper;

import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.httpBasic;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Transactional
class SourceSettingsTest {
    private static final String BASE = "/api/admin/source-settings";
    private static final String ADMIN = "settings-admin";
    private static final String EDITOR = "settings-editor";
    private static final String FIXTURE_PASSWORD = "settings-test-password";

    @Autowired MockMvc mvc;
    @Autowired ObjectMapper json;
    @Autowired JdbcTemplate jdbc;
    @Autowired AdminRoleRepository roles;
    @Autowired AdminUserRepository users;
    @Autowired ExamAuthorityRepository authorities;
    @Autowired PasswordEncoder encoder;

    private long authorityId;

    @BeforeEach
    void setup() {
        authorityId = authorities.saveAndFlush(new ExamAuthority("Settings fixture", "SET",
                "https://www.fixture.gov.in", null)).getId();
        createUser(ADMIN, AdminRole.ADMIN);
        createUser(EDITOR, AdminRole.EDITOR);
    }

    @Test
    void anonymousAndEditorsCannotListCreateEditOrActivate() throws Exception {
        List<MockHttpServletRequestBuilder> operations = List.of(
                get(BASE), create("https://fixture.gov.in/notices", "HTML", 60, authorityId),
                body(put(BASE + "/1"), request("https://fixture.gov.in/notices", "HTML", 60, authorityId)),
                body(put(BASE + "/1/activation"), Map.of("enabled", true)));
        for (var operation : operations) {
            mvc.perform(operation).andExpect(status().isUnauthorized());
            mvc.perform(operation.with(httpBasic(EDITOR, FIXTURE_PASSWORD))).andExpect(status().isForbidden());
        }
        assertThat(count("notification_source_setting")).isZero();
    }

    @Test
    void settingsAreDisabledByDefaultAndActivationOnlyChangesTheSetting() throws Exception {
        long noticesBefore = count("notification");
        long citationsBefore = count("official_source");
        String response = mvc.perform(body(post(BASE), Map.of("authorityId", authorityId, "name", "Notice board",
                        "url", "HTTPS://NOTICES.FIXTURE.GOV.IN:443/Current", "sourceType", "HTML",
                        "monitoringEnabled", true)).with(httpBasic(ADMIN, FIXTURE_PASSWORD)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.monitoringEnabled").value(false))
                .andExpect(jsonPath("$.intervalMinutes").value(1440))
                .andExpect(jsonPath("$.url").value("https://notices.fixture.gov.in/Current"))
                .andExpect(jsonPath("$.createdAt").isNotEmpty())
                .andReturn().getResponse().getContentAsString();
        long id = json.readTree(response).get("id").asLong();

        mvc.perform(body(put(BASE + "/" + id + "/activation"), Map.of("enabled", true))
                        .with(httpBasic(ADMIN, FIXTURE_PASSWORD)))
                .andExpect(status().isOk()).andExpect(jsonPath("$.monitoringEnabled").value(true));

        mvc.perform(body(put(BASE + "/" + id), request("https://notices.fixture.gov.in/Current", "PDF", 120, authorityId))
                        .with(httpBasic(ADMIN, FIXTURE_PASSWORD)))
                .andExpect(status().isOk()).andExpect(jsonPath("$.sourceType").value("PDF"))
                .andExpect(jsonPath("$.intervalMinutes").value(120))
                .andExpect(jsonPath("$.monitoringEnabled").value(true));

        mvc.perform(body(put(BASE + "/" + id), Map.of("authorityId", authorityId, "name", "Notice board",
                        "url", "https://notices.fixture.gov.in/Current", "sourceType", "PDF"))
                        .with(httpBasic(ADMIN, FIXTURE_PASSWORD)))
                .andExpect(status().isOk()).andExpect(jsonPath("$.intervalMinutes").value(120));

        mvc.perform(body(put(BASE + "/" + id + "/activation"), Map.of("enabled", false))
                        .with(httpBasic(ADMIN, FIXTURE_PASSWORD)))
                .andExpect(status().isOk()).andExpect(jsonPath("$.monitoringEnabled").value(false));

        mvc.perform(get(BASE).with(httpBasic(ADMIN, FIXTURE_PASSWORD)))
                .andExpect(status().isOk()).andExpect(jsonPath("$[0].id").value((int) id))
                .andExpect(jsonPath("$[0].monitoringEnabled").value(false));
        assertThat(count("notification")).isEqualTo(noticesBefore);
        assertThat(count("official_source")).isEqualTo(citationsBefore);
        assertThat(jdbc.queryForObject("""
                SELECT COUNT(*) FROM audit_log
                WHERE entity_type = 'NotificationSourceSetting' AND entity_id = ? AND details IS NULL
                """, Long.class, id)).isEqualTo(5L);
    }

    @Test
    void rejectsInvalidInputAndUnknownAuthorityOrSetting() throws Exception {
        for (String rejected : List.of("http://fixture.gov.in/notices", "https://unrelated.gov.in/notices",
                "https://fixture.gov.in.other.gov.in/notices", "https://127.0.0.1/notices",
                "https://localhost/notices", "https://fixture.gov.in:8443/notices",
                "https://user@fixture.gov.in/notices", "https://fixture.gov.in/notices?mode=list",
                "https://fixture.gov.in/notices#anchor", "https://[::1]/notices", "/relative")) {
            mvc.perform(create(rejected, "HTML", 60, authorityId).with(httpBasic(ADMIN, FIXTURE_PASSWORD)))
                    .andExpect(status().isBadRequest());
        }
        for (int invalidInterval : new int[]{59, 10_081}) {
            mvc.perform(create("https://fixture.gov.in/notices", "HTML", invalidInterval, authorityId)
                            .with(httpBasic(ADMIN, FIXTURE_PASSWORD))).andExpect(status().isBadRequest());
        }
        mvc.perform(create("https://fixture.gov.in/notices", "OTHER", 60, authorityId)
                        .with(httpBasic(ADMIN, FIXTURE_PASSWORD))).andExpect(status().isBadRequest());
        mvc.perform(create("https://fixture.gov.in/notices", "HTML", 60, Long.MAX_VALUE)
                        .with(httpBasic(ADMIN, FIXTURE_PASSWORD))).andExpect(status().isNotFound());
        mvc.perform(body(put(BASE + "/" + Long.MAX_VALUE + "/activation"), Map.of("enabled", true))
                        .with(httpBasic(ADMIN, FIXTURE_PASSWORD))).andExpect(status().isNotFound());
        mvc.perform(body(put(BASE + "/1/activation"), Map.of()).with(httpBasic(ADMIN, FIXTURE_PASSWORD)))
                .andExpect(status().isBadRequest());
        assertThat(count("notification_source_setting")).isZero();
    }

    @Test
    void canonicalDuplicatesConflictButPathCaseIsPreserved() throws Exception {
        mvc.perform(create("https://fixture.gov.in/a/../Notices", "RSS", 60, authorityId)
                        .with(httpBasic(ADMIN, FIXTURE_PASSWORD))).andExpect(status().isCreated());
        mvc.perform(create("https://FIXTURE.GOV.IN:443/Notices", "ATOM", 10_080, authorityId)
                        .with(httpBasic(ADMIN, FIXTURE_PASSWORD))).andExpect(status().isConflict());
        mvc.perform(create("https://fixture.gov.in/notices", "API", 10_080, authorityId)
                        .with(httpBasic(ADMIN, FIXTURE_PASSWORD))).andExpect(status().isCreated());
        assertThat(count("notification_source_setting")).isEqualTo(2);
    }

    private MockHttpServletRequestBuilder create(String url, String type, int interval, long authority)
            throws Exception {
        return body(post(BASE), request(url, type, interval, authority));
    }

    private static Map<String, Object> request(String url, String type, int interval, long authority) {
        return Map.of("authorityId", authority, "name", "Notice board", "url", url,
                "sourceType", type, "intervalMinutes", interval);
    }

    private MockHttpServletRequestBuilder body(MockHttpServletRequestBuilder builder, Map<String, ?> data)
            throws Exception {
        return builder.contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(data));
    }

    private Long count(String table) {
        return jdbc.queryForObject("SELECT COUNT(*) FROM " + table, Long.class);
    }

    private void createUser(String name, String roleName) {
        var user = new AdminUser(name, encoder.encode(FIXTURE_PASSWORD), name);
        user.getRoles().add(roles.findByName(roleName).orElseThrow());
        users.save(user);
    }
}
