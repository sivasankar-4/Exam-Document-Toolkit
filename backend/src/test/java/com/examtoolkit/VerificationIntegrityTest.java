package com.examtoolkit;

import com.examtoolkit.admin.AuditLogRepository;
import com.examtoolkit.authority.ExamAuthority;
import com.examtoolkit.authority.ExamAuthorityRepository;
import com.examtoolkit.examination.Examination;
import com.examtoolkit.examination.ExaminationRepository;
import com.examtoolkit.notification.Notification;
import com.examtoolkit.notification.NotificationRepository;
import com.examtoolkit.notification.NotificationService;
import com.examtoolkit.notification.NotificationStatus;
import com.examtoolkit.recruitment.Recruitment;
import com.examtoolkit.recruitment.RecruitmentRepository;
import com.examtoolkit.specification.DocumentTypeRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import tools.jackson.databind.json.JsonMapper;

import java.time.LocalDate;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class VerificationIntegrityTest {

    private static final String URL = "https://fixture.gov.in/notice.pdf";
    private static final JsonMapper JSON = JsonMapper.builder().build();

    @Autowired MockMvc mvc;
    @Autowired ExamAuthorityRepository authorities;
    @Autowired ExaminationRepository examinations;
    @Autowired RecruitmentRepository recruitments;
    @Autowired NotificationRepository notifications;
    @Autowired DocumentTypeRepository types;
    @Autowired AuditLogRepository audit;
    @Autowired JdbcTemplate jdbc;

    private Notification notice;
    private Long id;
    private LocalDate publicationDate;

    @BeforeEach
    void createFixture() {
        String fixtureId = UUID.randomUUID().toString();
        var authority = authorities.save(new ExamAuthority("Integrity authority " + fixtureId, "IA", null, null));
        var exam = examinations.save(new Examination(authority, "Integrity exam", "IE", "Test", null));
        var recruitment = recruitments.save(new Recruitment(exam, "Integrity recruitment", 2026, null));
        publicationDate = NotificationService.officialDateToday();
        notice = notifications.save(new Notification(recruitment, "INTEGRITY-" + fixtureId,
                "Original notice", 2026, "1", publicationDate, null, null, URL));
        id = notice.getId();
    }

    @Test
    void changedNoticeRejectsStaleBrowserAndOldApprovalAndKeepsHistory() throws Exception {
        verify(0, "first review").andExpect(status().isOk()).andExpect(jsonPath("$.contentRevision").value(0));
        changeNotice("Original notice").andExpect(status().isOk()).andExpect(jsonPath("$.verified").value(true))
                .andExpect(jsonPath("$.contentRevision").value(0));
        changeNotice("Corrected notice").andExpect(status().isOk()).andExpect(jsonPath("$.verified").value(false))
                .andExpect(jsonPath("$.status").value("DRAFT")).andExpect(jsonPath("$.contentRevision").value(1));
        assertThat(notifications.findById(id).orElseThrow().getLastReviewedDate()).isNull();

        verify(0, "stale browser").andExpect(status().isConflict());
        perform(post(path("/publish")), "ADMIN").andExpect(status().isConflict());
        mvc.perform(get("/api/public/notifications/{id}", id)).andExpect(status().isNotFound());

        // Even a VERIFIED status alone cannot resurrect the previous review.
        jdbc.update("UPDATE notification SET status = 'VERIFIED' WHERE id = ?", id);
        perform(post(path("/publish")), "ADMIN").andExpect(status().isConflict())
                .andExpect(jsonPath("$.message").value(org.hamcrest.Matchers.containsString("current content revision")));

        verify(1, "fresh review").andExpect(status().isOk());
        perform(post(path("/publish")), "EDITOR").andExpect(status().isForbidden());
        perform(post(path("/publish")), "ADMIN").andExpect(status().isOk());
        mvc.perform(get("/api/public/notifications/{id}", id)).andExpect(status().isOk())
                .andExpect(jsonPath("$.contentRevision").doesNotExist());
        perform(get(path("/verifications")), "EDITOR").andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(2))
                .andExpect(jsonPath("$[0].notes").value("fresh review"))
                .andExpect(jsonPath("$[0].contentRevision").value(1))
                .andExpect(jsonPath("$[1].notes").value("first review"))
                .andExpect(jsonPath("$[1].contentRevision").value(0));
        assertThat(audit.findAll().stream().filter(row -> id.equals(row.getEntityId())
                && "Notification".equals(row.getEntityType())).map(row -> row.getAction()).toList())
                .contains("UPDATE", "PUBLISH", "INVALIDATE_VERIFICATION", "VERIFY");
        assertThat(audit.findAll().stream().filter(row -> id.equals(row.getEntityId())
                && "INVALIDATE_VERIFICATION".equals(row.getAction())).toList())
                .singleElement().satisfies(row -> assertThat(row.getActor()).isEqualTo("editor"));
    }

    @Test
    void requirementCreateUpdateAndDeleteEachInvalidateAndNoOpDoesNot() throws Exception {
        verify(0, "before adding").andExpect(status().isOk());
        long type = types.findAll().getFirst().getId();
        long requirement = responseId(send(post(path("/requirements")), "EDITOR", requirement(type, 120))
                .andExpect(status().isCreated()));
        assertDraft(1);
        verify(1, "after adding").andExpect(status().isOk());
        String route = "/api/admin/requirements/" + requirement;
        send(put(route), "EDITOR", requirement(type, 120)).andExpect(status().isOk());
        assertThat(notifications.findById(id).orElseThrow().getContentRevision()).isEqualTo(1);
        send(put(route), "EDITOR", requirement(type, 125)).andExpect(status().isOk());
        assertDraft(2);
        verify(2, "after updating").andExpect(status().isOk());
        perform(delete(route), "EDITOR").andExpect(status().isForbidden());
        perform(delete(route), "ADMIN").andExpect(status().isNoContent());
        assertDraft(3);
    }

    @Test
    void citationsInvalidateAndPublishedVersionRejectsContentChanges() throws Exception {
        verify(0, "before adding citation").andExpect(status().isOk());
        long source = responseId(send(post(path("/sources")), "EDITOR", citation("p. 1"))
                .andExpect(status().isCreated()));
        assertDraft(1);
        verify(1, "after adding citation").andExpect(status().isOk());
        send(put(path("/sources/" + source)), "EDITOR", citation("p. 1")).andExpect(status().isOk());
        assertThat(notifications.findById(id).orElseThrow().getContentRevision()).isEqualTo(1);
        send(put(path("/sources/" + source)), "EDITOR", citation("p. 2")).andExpect(status().isOk());
        assertDraft(2);

        verify(2, "correct citation").andExpect(status().isOk());
        perform(post(path("/publish")), "ADMIN").andExpect(status().isOk());
        changeNotice("Not editable").andExpect(status().isConflict());
        send(post(path("/sources")), "EDITOR", citation("p. 3")).andExpect(status().isConflict());
        send(put(path("/sources/" + source)), "ADMIN", citation("p. 3")).andExpect(status().isConflict());
        mvc.perform(get("/api/public/notifications/{id}/sources", id)).andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(1)).andExpect(jsonPath("$[0].pageReference").value("p. 2"));
        assertThat(notifications.findById(id).orElseThrow().getContentRevision()).isEqualTo(2);
    }

    @Test
    void cannotEditAnotherNoticeCitationOrVerifyWithoutARevision() throws Exception {
        long source = responseId(send(post(path("/sources")), "EDITOR", citation("p. 1"))
                .andExpect(status().isCreated()));
        long other = notifications.save(new Notification(notice.getRecruitment(), notice.getIdentifier(), "Other version",
                2026, "2", publicationDate, null, null, URL)).getId();
        send(put("/api/admin/notifications/" + other + "/sources/" + source), "EDITOR", citation("p. 3"))
                .andExpect(status().isNotFound());
        send(post(path("/verify")), "EDITOR", "{\"outcome\":\"VERIFIED\"}").andExpect(status().isBadRequest());
        mvc.perform(put(path("/sources/" + source)).contentType(MediaType.APPLICATION_JSON).content(citation("p. 3")))
                .andExpect(status().isUnauthorized());
    }

    private void assertDraft(long revision) throws Exception {
        var current = notifications.findById(id).orElseThrow();
        assertThat(current.getStatus()).isEqualTo(NotificationStatus.DRAFT);
        assertThat(current.getContentRevision()).isEqualTo(revision);
        perform(post(path("/publish")), "ADMIN").andExpect(status().isConflict());
    }

    private ResultActions changeNotice(String title) throws Exception {
        return send(put(path("")), "EDITOR", """
                {"recruitmentId":%d,"identifier":"%s","title":"%s","examYear":2026,"version":"1",
                "publicationDate":"%s","officialUrl":"%s"}
                """.formatted(notice.getRecruitment().getId(), notice.getIdentifier(), title, publicationDate, URL));
    }

    private ResultActions verify(long revision, String notes) throws Exception {
        return send(post(path("/verify")), "EDITOR", """
                {"outcome":"VERIFIED","contentRevision":%d,"notes":"%s"}
                """.formatted(revision, notes));
    }

    private String path(String suffix) {
        return "/api/admin/notifications/" + id + suffix;
    }

    private ResultActions perform(MockHttpServletRequestBuilder request, String role) throws Exception {
        return mvc.perform(request.with(user(role.toLowerCase(java.util.Locale.ROOT)).roles(role)));
    }

    private ResultActions send(MockHttpServletRequestBuilder request, String role, String body) throws Exception {
        return perform(request.contentType(MediaType.APPLICATION_JSON).content(body), role);
    }

    private static long responseId(ResultActions response) throws Exception {
        return JSON.readTree(response.andReturn().getResponse().getContentAsString()).get("id").asLong();
    }

    private static String citation(String page) {
        return """
                {"sourceType":"NOTIFICATION_PDF","url":"%s","pageReference":"%s"}
                """.formatted(URL, page);
    }

    private static String requirement(long type, int width) {
        return """
                {"documentTypeId":%d,"mandatory":true,"widthPx":%d}
                """.formatted(type, width);
    }
}
