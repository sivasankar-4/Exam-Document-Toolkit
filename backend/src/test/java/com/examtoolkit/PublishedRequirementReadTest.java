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
import com.examtoolkit.specification.DocumentRequirement;
import com.examtoolkit.specification.DocumentRequirementRepository;
import com.examtoolkit.specification.DocumentType;
import com.examtoolkit.specification.DocumentTypeRepository;
import com.examtoolkit.verification.VerificationOutcome;
import com.examtoolkit.verification.VerificationService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.support.TransactionTemplate;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class PublishedRequirementReadTest {
    @Autowired MockMvc mvc;
    @Autowired TransactionTemplate transactions;
    @Autowired ExamAuthorityRepository authorities;
    @Autowired ExaminationRepository examinations;
    @Autowired RecruitmentRepository recruitments;
    @Autowired NotificationRepository notifications;
    @Autowired DocumentTypeRepository types;
    @Autowired DocumentRequirementRepository requirements;
    @Autowired VerificationService verification;
    @Autowired NotificationService publication;

    @Test
    void populatedExaminationsIncludeAuthorityOutsideTheWriteTransaction() throws Exception {
        Examination exam = transactions.execute(tx -> {
            ExamAuthority authority = authorities.save(new ExamAuthority(
                    "Catalog Authority", "CAT", null, null));
            Examination examination = examinations.save(new Examination(authority, "Catalog Fixture Exam",
                    "CATEX", "Catalog fixture", null));
            Recruitment recruitment = recruitments.save(new Recruitment(examination, "Catalog recruitment", 2026, null));
            Notification notice = notifications.save(new Notification(recruitment, "CATALOG-READ",
                    "Catalog notice", 2026, "1", NotificationService.officialDateToday(),
                    null, null, "https://fixture.gov.in/notices/catalog-test"));
            verification.verify(notice.getId(), "fixture", VerificationOutcome.VERIFIED, "Synthetic review", notice.getContentRevision());
            publication.publish(notice.getId());
            return examination;
        });

        mvc.perform(get("/api/public/examinations"))
                .andExpect(status().isOk());
        mvc.perform(get("/api/public/examinations").param("query", "Catalog Fixture"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].authorityName").value("Catalog Authority"));
        mvc.perform(get("/api/public/examinations").param("category", "Catalog fixture"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].authorityName").value("Catalog Authority"));
        mvc.perform(get("/api/public/examinations").param("authorityId", exam.getAuthority().getId().toString()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].authorityName").value("Catalog Authority"));
        mvc.perform(get("/api/public/examinations/{id}", exam.getId()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.authorityName").value("Catalog Authority"));
    }

    @Test
    void publishedRequirementIncludesDocumentTypeOutsideTheWriteTransaction() throws Exception {
        Long id = transactions.execute(tx -> {
            ExamAuthority authority = authorities.save(new ExamAuthority("Fixture Authority", "READ", null, null));
            Examination exam = examinations.save(new Examination(authority, "Fixture Exam", "RD", "Test", null));
            Recruitment recruitment = recruitments.save(new Recruitment(exam, "Fixture Recruitment", 2026, null));
            Notification notice = notifications.save(new Notification(recruitment, "REQUIREMENT-READ",
                    "Fixture notification", 2026, "1", NotificationService.officialDateToday(),
                    null, null, "https://fixture.gov.in/notices/requirement-test"));
            DocumentType type = types.save(new DocumentType("READ_PHOTO", "Fixture photo", null));
            DocumentRequirement requirement = new DocumentRequirement(notice, type);
            requirement.setMaxSizeBytes(24000L);
            requirements.save(requirement);
            verification.verify(notice.getId(), "fixture", VerificationOutcome.VERIFIED, "Synthetic review", notice.getContentRevision());
            publication.publish(notice.getId());
            return notice.getId();
        });

        // No outer test transaction: the HTTP request must not rely on lazy loading
        // after the service has finished its own transaction.
        mvc.perform(get("/api/public/notifications/{id}/requirements", id))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].documentTypeCode").value("READ_PHOTO"))
                .andExpect(jsonPath("$[0].documentTypeName").value("Fixture photo"))
                .andExpect(jsonPath("$[0].maxSizeBytes").value(24000));
    }
}
