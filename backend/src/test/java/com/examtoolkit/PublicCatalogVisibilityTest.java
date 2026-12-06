package com.examtoolkit;

import com.examtoolkit.authority.ExamAuthority;
import com.examtoolkit.authority.ExamAuthorityRepository;
import com.examtoolkit.common.ApiException;
import com.examtoolkit.examination.Examination;
import com.examtoolkit.examination.ExaminationRepository;
import com.examtoolkit.notification.Notification;
import com.examtoolkit.notification.NotificationRepository;
import com.examtoolkit.notification.NotificationService;
import com.examtoolkit.notification.NotificationStatus;
import com.examtoolkit.recruitment.Recruitment;
import com.examtoolkit.recruitment.RecruitmentRepository;
import com.examtoolkit.specification.DocumentRequirement;
import com.examtoolkit.specification.DocumentRequirementRepository;
import com.examtoolkit.specification.DocumentType;
import com.examtoolkit.specification.DocumentTypeRepository;
import com.examtoolkit.specification.SpecificationService;
import com.examtoolkit.verification.VerificationOutcome;
import com.examtoolkit.verification.VerificationService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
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
    @Autowired SpecificationService specificationService;
    @Autowired DocumentTypeRepository documentTypeRepository;
    @Autowired DocumentRequirementRepository requirementRepository;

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
                "Draft notification", 2026, "1.0", null, null, null, "https://fixture.gov.in/notices/draft"));
        published = notificationRepository.save(new Notification(recruitment, "TEST-PUB-1",
                "Published notification", 2026, "1.0", NotificationService.officialDateToday(),
                null, null, "https://fixture.gov.in/notices/published"));
        verificationService.verify(published.getId(), "tester", VerificationOutcome.VERIFIED,
                "Checked against fixture source", published.getContentRevision());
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
    void aNoticeCanHaveDistinctVersionsButNotDuplicateVersions() {
        Notification replacement = notificationService.create(recruitment.getId(), published.getIdentifier(),
                "Second version", 2026, "2.0", null, null, null, null);
        assertThat(replacement.getId()).isNotEqualTo(published.getId());
        assertThatThrownBy(() -> notificationService.create(recruitment.getId(), published.getIdentifier(),
                "Duplicate version", 2026, "2.0", null, null, null, null))
                .isInstanceOf(ApiException.class).hasMessageContaining("already exists");
    }

    @Test
    void latestRejectionHidesPublishedNotification() throws Exception {
        verificationService.verify(published.getId(), "tester", VerificationOutcome.REJECTED, "Source withdrawn", published.getContentRevision());

        mockMvc.perform(get("/api/public/notifications/{id}", published.getId()))
                .andExpect(status().isNotFound());
        mockMvc.perform(get("/api/public/recruitments/{id}/notifications", recruitment.getId()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(0));

        verificationService.verify(published.getId(), "tester", VerificationOutcome.VERIFIED, "Source reconfirmed", published.getContentRevision());
        mockMvc.perform(get("/api/public/notifications/{id}", published.getId()))
                .andExpect(status().isOk());
    }

    @Test
    void latestNeedsReviewBlocksPublishing() {
        draft.setPublicationDate(NotificationService.officialDateToday());
        verificationService.verify(draft.getId(), "tester", VerificationOutcome.VERIFIED, "First review", draft.getContentRevision());
        verificationService.verify(draft.getId(), "tester", VerificationOutcome.NEEDS_REVIEW, "Second review", draft.getContentRevision());

        assertThatThrownBy(() -> notificationService.publish(draft.getId()))
                .isInstanceOf(ApiException.class)
                .hasMessageContaining("current: DRAFT");
    }

    @Test
    void publishedRequirementsCannotBeCreatedUpdatedOrDeletedInPlace() {
        DocumentType type = documentTypeRepository.save(new DocumentType("TEST", "Fixture document", null));
        // Insert a fixture representing a requirement that existed before publication.
        DocumentRequirement existing = requirementRepository.save(new DocumentRequirement(published, type));

        assertThatThrownBy(() -> specificationService.createRequirement(published.getId(), type.getId(), null))
                .isInstanceOf(ApiException.class).hasMessageContaining("immutable");
        assertThatThrownBy(() -> specificationService.updateRequirement(existing.getId(), type.getId(), null))
                .isInstanceOf(ApiException.class).hasMessageContaining("immutable");
        assertThatThrownBy(() -> specificationService.deleteRequirement(existing.getId()))
                .isInstanceOf(ApiException.class).hasMessageContaining("immutable");
    }

    @Test
    void invalidNotificationIdReturnsBadRequest() throws Exception {
        mockMvc.perform(get("/api/public/notifications/{id}", "not-a-number"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400));
    }

    @Test
    void unknownPublicRouteReturnsNotFound() throws Exception {
        mockMvc.perform(get("/api/public/unknown"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.status").value(404));
    }


    @Test
    void verifiedButUnpublishedNoticeDoesNotAppearEvenOnReleaseDay() throws Exception {
        draft.setPublicationDate(NotificationService.officialDateToday());
        verificationService.verify(draft.getId(), "tester", VerificationOutcome.VERIFIED, "Fixture", draft.getContentRevision());
        mockMvc.perform(get("/api/public/notifications/{id}", draft.getId())).andExpect(status().isNotFound());
        assertThat(draft.getStatus()).isEqualTo(NotificationStatus.VERIFIED);
    }

    @Test
    void verificationRejectsAnOffDomainSource() {
        draft.setPublicationDate(NotificationService.officialDateToday());
        draft.setOfficialUrl("https://ssc.gov.in.exam-prep.example/notification");
        assertThatThrownBy(() -> verificationService.verify(
                draft.getId(), "tester", VerificationOutcome.VERIFIED, "Off-domain site", draft.getContentRevision()))
                .isInstanceOf(ApiException.class).hasMessageContaining("official notice");
        assertThat(draft.getStatus()).isEqualTo(NotificationStatus.DRAFT);
    }

    @Test
    void verificationRequiresAnOfficialPublicationDate() {
        assertThatThrownBy(() -> verificationService.verify(
                draft.getId(), "tester", VerificationOutcome.VERIFIED, "Missing date", draft.getContentRevision()))
                .isInstanceOf(ApiException.class).hasMessageContaining("official publication date");
        assertThat(draft.getStatus()).isEqualTo(NotificationStatus.DRAFT);
    }

    @Test
    void futureApprovedNoticeAndItsCatalogParentsStayHiddenUntilIndiaReleaseDate() throws Exception {
        LocalDate today = NotificationService.officialDateToday();
        LocalDate release = today.plusDays(2);
        ExamAuthority authority = recruitment.getExamination().getAuthority();
        Examination futureExam = examinationRepository.save(
                new Examination(authority, "Future fixture", "FUT", "Central Government", null));
        Recruitment futureRecruitment = recruitmentRepository.save(
                new Recruitment(futureExam, "Future recruitment", null, null));
        Notification future = notificationRepository.save(new Notification(futureRecruitment,
                "FUTURE-TEST", "Future notice", null, "1", release, null, null, "https://fixture.gov.in/notices/future"));
        verificationService.verify(future.getId(), "tester", VerificationOutcome.VERIFIED, "Fixture", future.getContentRevision());
        notificationService.publish(future.getId());

        mockMvc.perform(get("/api/public/examinations").param("authorityId", authority.getId().toString())
                        .param("query", "Future"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(0));
        mockMvc.perform(get("/api/public/examinations/{id}", futureExam.getId())).andExpect(status().isNotFound());
        mockMvc.perform(get("/api/public/examinations/{id}/recruitments", futureExam.getId()))
                .andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(0));
        mockMvc.perform(get("/api/public/recruitments/{id}", futureRecruitment.getId()))
                .andExpect(status().isNotFound());
        mockMvc.perform(get("/api/public/notifications/{id}", future.getId())).andExpect(status().isNotFound());
        mockMvc.perform(get("/api/public/notifications/{id}/sources", future.getId())).andExpect(status().isNotFound());
        mockMvc.perform(get("/api/public/notifications/{id}/requirements", future.getId())).andExpect(status().isNotFound());
        mockMvc.perform(get("/api/public/recruitments/{id}/notifications", futureRecruitment.getId()))
                .andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(0));

        // Bind a future read date to the same repository queries; no job, writes, or status transition.
        assertThat(notificationRepository.findPublicById(future.getId(), release.minusDays(1))).isEmpty();
        assertThat(notificationRepository.findPublicById(future.getId(), release)).contains(future);
        assertThat(notificationRepository.findPublicByRecruitment(futureRecruitment.getId(), release))
                .containsExactly(future);
        assertThat(examinationRepository.findPublicById(futureExam.getId(), release)).contains(futureExam);
        assertThat(recruitmentRepository.findPublicById(futureRecruitment.getId(), release)).contains(futureRecruitment);
        assertThat(future.getStatus()).isEqualTo(NotificationStatus.PUBLISHED);
    }

    @Test
    void requirementsOfDraftAreNotPublic() throws Exception {
        mockMvc.perform(get("/api/public/notifications/{id}/requirements", draft.getId()))
                .andExpect(status().isNotFound());
    }
}
