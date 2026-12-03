package com.examtoolkit;

import com.examtoolkit.common.ApiException;
import com.examtoolkit.authority.ExamAuthority;
import com.examtoolkit.authority.ExamAuthorityRepository;
import com.examtoolkit.examination.Examination;
import com.examtoolkit.examination.ExaminationRepository;
import com.examtoolkit.recruitment.Recruitment;
import com.examtoolkit.recruitment.RecruitmentRepository;
import com.examtoolkit.specification.SpecificationService;
import org.springframework.transaction.annotation.Transactional;
import com.examtoolkit.notification.NotificationPdfExtractor;
import com.examtoolkit.notification.NotificationRepository;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.pdmodel.PDPage;
import org.apache.pdfbox.pdmodel.PDPageContentStream;
import org.apache.pdfbox.pdmodel.font.PDType1Font;
import org.apache.pdfbox.pdmodel.font.Standard14Fonts;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;

import java.io.ByteArrayOutputStream;
import java.io.IOException;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class NotificationImportTest {
    private static final String ROUTE = "/api/admin/notifications/import-preview";

    @Autowired MockMvc mvc;
    @Autowired NotificationRepository notifications;
    @Autowired NotificationPdfExtractor extractor;
    @Autowired ExamAuthorityRepository authorities;
    @Autowired ExaminationRepository examinations;
    @Autowired RecruitmentRepository recruitments;
    @Autowired SpecificationService specifications;

    @Test
    void previewsExactEvidenceWithoutCreatingNotification() throws Exception {
        long before = notifications.count();
        String size = "Photograph file size: 20 to 40 bytes.";
        var pdf = pdf(new String[]{"Examination Name: Clearly Labeled Test",
                        "Issue date: 2026-11-30", "Application deadline: 22 December 2026 (18:00 IST)"},
                new String[]{size, "Signature File format: JPEG or PNG."});
        mvc.perform(multipart(ROUTE).file(upload(pdf)).with(user("editor").roles("EDITOR")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.fields.examName.value").value("Clearly Labeled Test"))
                .andExpect(jsonPath("$.fields.examName.evidence").value("Examination Name: Clearly Labeled Test"))
                .andExpect(jsonPath("$.fields.publicationDate.value").value("2026-11-30"))
                .andExpect(jsonPath("$.fields.applicationEndDate.value").value("2026-12-22"))
                .andExpect(jsonPath("$.fields.examDate").isEmpty())
                .andExpect(jsonPath("$.documentSpecs[0].documentTypeCode").value("PHOTOGRAPH"))
                .andExpect(jsonPath("$.documentSpecs[0].fields.maxSizeBytes.value").value("40"))
                .andExpect(jsonPath("$.documentSpecs[0].fields.maxSizeBytes.evidence").value(size))
                .andExpect(jsonPath("$.documentSpecs[0].fields.maxSizeBytes.page").value(2))
                .andExpect(jsonPath("$.documentSpecs[1].fields.acceptedInputFormats.value").value("[\"JPEG\",\"PNG\"]"));
        assertThat(notifications.count()).isEqualTo(before);
    }

    @Test
    void doesNotInferAmbiguousOrUnsupportedRules() throws Exception {
        var preview = extractor.preview(pdf(new String[]{"Issue date: 12/01/2026",
                "Exam date: 22 December 2026", "Exam date: 23 December 2026",
                "Photograph size: 20 to 40 KB.", "Signature dimensions: 100 x 200 pixels.",
                "Example photograph format: JPEG."}));
        assertThat(preview.fields().get("publicationDate")).isNull();
        assertThat(preview.fields().get("examDate")).isNull();
        assertThat(preview.documentSpecs()).hasSize(2);
        assertThat(preview.documentSpecs().get(0).fields().get("minSizeBytes")).isNull();
        assertThat(preview.documentSpecs().get(1).fields().get("widthPx")).isNull();
    }

    @Test
    void imageOnlyOrBlankPdfDoesNotInventText() throws Exception {
        var preview = extractor.preview(pdf(new String[]{}));
        assertThat(preview.fields().values()).containsOnlyNulls();
        assertThat(preview.documentSpecs()).isEmpty();
        assertThat(preview.warnings()).anyMatch(warning -> warning.contains("No usable text"));
    }

    @Test
    void rejectsMalformedAndUnauthenticatedRequests() throws Exception {
        var invalid = upload("Not a PDF".getBytes(java.nio.charset.StandardCharsets.US_ASCII));
        mvc.perform(multipart(ROUTE).file(invalid)).andExpect(status().isUnauthorized());
        mvc.perform(multipart(ROUTE).file(invalid).with(user("viewer").roles("VIEWER")))
                .andExpect(status().isForbidden());
        mvc.perform(multipart(ROUTE).file(invalid).with(user("admin").roles("ADMIN")))
                .andExpect(status().isBadRequest());
        assertThatThrownBy(() -> extractor.preview("%PDF-malformed".getBytes(java.nio.charset.StandardCharsets.US_ASCII)))
                .isInstanceOf(IOException.class);
    }

    @Test
    void rejectsAFileOverThePageLimit() throws Exception {
        assertThatThrownBy(() -> extractor.preview(pdf(new String[121][0])))
                .isInstanceOf(ApiException.class)
                .hasMessageContaining("120 pages");
    }

    @Test
    @Transactional
    void savesOnlyAnExplicitDraftWithPrivateEvidenceAndReviewableRules() throws Exception {
        var authority = authorities.save(new ExamAuthority("Import Test Authority", "ITA", "https://upsc.gov.in", null));
        var exam = examinations.save(new Examination(authority, "Import Test Exam", "ITE", "Central Government", null));
        var recruitment = recruitments.save(new Recruitment(exam, "Import Test Recruitment", 2026, null));
        specifications.createType("PHOTOGRAPH", "Photograph", null);
        String request = """
                {"recruitmentId":%s,"identifier":"IMPORT-1","title":"Import Test Notice",
                "version":"1","publicationDate":"2026-12-01","officialUrl":"https://upsc.gov.in/notice.pdf"}
                """.formatted(recruitment.getId());
        var data = new MockMultipartFile("draft", "", "application/json",
                request.getBytes(java.nio.charset.StandardCharsets.UTF_8));
        var notice = upload(pdf(new String[]{"Date of Notification: 2026-12-01",
                "Date & Time of closing: 22 December 2026 (18:00 IST)",
                "Photograph is mandatory.", "Photograph file size: 20 to 40 bytes."}));
        mvc.perform(multipart("/api/admin/notifications/import-draft").file(notice).file(data)
                        .with(user("editor").roles("EDITOR")))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.status").value("DRAFT"))
                .andExpect(jsonPath("$.verified").value(false));
        var saved = notifications.findAll().stream().filter(n -> "IMPORT-1".equals(n.getIdentifier())).findFirst().orElseThrow();
        assertThat(specifications.requirementsFor(saved.getId())).singleElement().satisfies(requirement -> {
            assertThat(requirement.isNeedsReview()).isTrue();
            assertThat(requirement.getMaxSizeBytes()).isEqualTo(40L);
            assertThat(requirement.getAdditionalInstructions()).isNull();
        });
        mvc.perform(get("/api/admin/notifications/{id}/import-evidence", saved.getId()))
                .andExpect(status().isUnauthorized());
        mvc.perform(get("/api/admin/notifications/{id}/import-evidence", saved.getId()).with(user("editor").roles("EDITOR")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.fields.applicationEndDate.value").value("2026-12-22"));
        mvc.perform(get("/api/public/notifications/{id}/sources", saved.getId()))
                .andExpect(status().isNotFound());
    }

    private static MockMultipartFile upload(byte[] bytes) {
        return new MockMultipartFile("file", "notice.pdf", "application/pdf", bytes);
    }

    private static byte[] pdf(String[]... pages) throws IOException {
        try (PDDocument pdf = new PDDocument(); var output = new ByteArrayOutputStream()) {
            var font = new PDType1Font(Standard14Fonts.FontName.HELVETICA);
            for (String[] lines : pages) {
                var page = new PDPage();
                pdf.addPage(page);
                try (var content = new PDPageContentStream(pdf, page)) {
                    content.beginText();
                    content.setFont(font, 11);
                    content.newLineAtOffset(40, 740);
                    for (String line : lines) {
                        content.showText(line);
                        content.newLineAtOffset(0, -16);
                    }
                    content.endText();
                }
            }
            pdf.save(output);
            return output.toByteArray();
        }
    }
}
