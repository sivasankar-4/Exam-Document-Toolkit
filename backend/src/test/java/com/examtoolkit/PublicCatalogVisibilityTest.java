package com.examtoolkit;

import com.examtoolkit.authority.ExamAuthority;
import com.examtoolkit.authority.ExamAuthorityRepository;
import com.examtoolkit.examination.Examination;
import com.examtoolkit.examination.ExaminationRepository;
import com.examtoolkit.notification.Notification;
import com.examtoolkit.notification.NotificationRepository;
import com.examtoolkit.notification.NotificationService;
import com.examtoolkit.recruitment.Recruitment;
import com.examtoolkit.recruitment.RecruitmentRepository;
import com.examtoolkit.verification.VerificationOutcome;
import com.examtoolkit.verification.VerificationService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * The public catalogue must expose ONLY published + verified notifications.
 * Fixtures are synthetic test data — not real exam specifications.
 */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Transactional
class PublicCatalogVisibilityTest {

    @Autowired MockMvc mockMvc;
    @Autowired ExamAuthorityRepository authorityRepository;
    @Autowired ExaminationRepository examinationRepository;
    @Autowired RecruitmentRepository recruitmentRepository;
    @Autowired NotificationRepository notificationRepository;
    @Autowired NotificationService notificationService;
    @Autowired VerificationService verificationService;

    private Recruitment recruitment;
    private Notification draft;
    private Notification published;

    @BeforeEach
    void setUp() {
        ExamAuthority authority = authorityRepository.save(
                new ExamAuthority("Test Authority", "TA", null, "Test fixture"));
        Examination examination = examinationRepository.save(
                new Examination(authority, "Test Exam", "TEX", "Central Government", null));
        recruitment = recruitmentRepository.save(
                new Recruitment(examination, "Test Recruitment 2026", 2026, null));
        draft = notificationRepository.save(new Notification(recruitment, "TEST-DRAFT-1",
                "Draft notification", 2026, "1.0", null, null, null, null));
        published = notificationRepository.save(new Notification(recruitment, "TEST-PUB-1",
                "Published notification", 2026, "1.0", null, null, null, null));
        verificationService.verify(published.getId(), "tester", VerificationOutcome.VERIFIED,
                "Checked against fixture source");
        notificationService.publish(published.getId());
    }

    @Test
    void publicListContainsOnlyPublishedVerified() throws Exception {
        mockMvc.perform(get("/api/public/recruitments/{id}/notifications", recruitment.getId()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].identifier").value("TEST-PUB-1"));
    }

    @Test
    void draftNotificationIsNotPubliclyReadable() throws Exception {
        mockMvc.perform(get("/api/public/notifications/{id}", draft.getId()))
                .andExpect(status().isNotFound());
    }

    @Test
    void publishedNotificationIsPubliclyReadable() throws Exception {
        mockMvc.perform(get("/api/public/notifications/{id}", published.getId()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("PUBLISHED"))
                .andExpect(jsonPath("$.verified").value(true));
    }

    @Test
    void requirementsOfDraftAreNotPublic() throws Exception {
        mockMvc.perform(get("/api/public/notifications/{id}/requirements", draft.getId()))
                .andExpect(status().isNotFound());
    }
}
