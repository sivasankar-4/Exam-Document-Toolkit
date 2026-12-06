package com.examtoolkit;

import com.examtoolkit.admin.AdminRole;
import com.examtoolkit.admin.AdminRoleRepository;
import com.examtoolkit.admin.AdminUser;
import com.examtoolkit.admin.AdminUserRepository;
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
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;

import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.httpBasic;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** Authentication and RBAC: anonymous 401, EDITOR cannot publish, ADMIN can. */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Transactional
class AdminSecurityTest {

    @Autowired MockMvc mockMvc;
    @Autowired AdminUserRepository userRepository;
    @Autowired AdminRoleRepository roleRepository;
    @Autowired PasswordEncoder passwordEncoder;
    @Autowired ExamAuthorityRepository authorityRepository;
    @Autowired ExaminationRepository examinationRepository;
    @Autowired RecruitmentRepository recruitmentRepository;
    @Autowired NotificationRepository notificationRepository;
    @Autowired VerificationService verificationService;

    private Notification verifiedNotification;

    @BeforeEach
    void setUp() {
        createUser("editor1", AdminRole.EDITOR);
        createUser("admin1", AdminRole.ADMIN);

        ExamAuthority authority = authorityRepository.save(
                new ExamAuthority("Security Test Authority", "STA", null, null));
        Examination examination = examinationRepository.save(
                new Examination(authority, "Security Exam", "SEC", "Banking", null));
        Recruitment recruitment = recruitmentRepository.save(
                new Recruitment(examination, "Security Recruitment", 2026, null));
        verifiedNotification = notificationRepository.save(new Notification(recruitment, "SEC-1",
                "Verified notification", 2026, "1.0", NotificationService.officialDateToday(),
                null, null, "https://fixture.gov.in/notices/security-test"));
        verificationService.verify(verifiedNotification.getId(), "tester",
                VerificationOutcome.VERIFIED, "fixture", verifiedNotification.getContentRevision());
    }

    private void createUser(String username, String roleName) {
        AdminRole role = roleRepository.findByName(roleName).orElseThrow();
        AdminUser user = new AdminUser(username, passwordEncoder.encode("password-123"), username);
        user.getRoles().add(role);
        userRepository.save(user);
    }

    @Test
    void adminEndpointsRejectAnonymous() throws Exception {
        mockMvc.perform(get("/api/admin/notifications"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void editorCannotPublish() throws Exception {
        mockMvc.perform(post("/api/admin/notifications/{id}/publish", verifiedNotification.getId())
                        .with(httpBasic("editor1", "password-123")))
                .andExpect(status().isForbidden());
    }

    @Test
    void adminCanPublishVerifiedNotification() throws Exception {
        mockMvc.perform(post("/api/admin/notifications/{id}/publish", verifiedNotification.getId())
                        .with(httpBasic("admin1", "password-123")))
                .andExpect(status().isOk());
    }

    @Test
    void editorCanCreateAuthority() throws Exception {
        mockMvc.perform(post("/api/admin/authorities")
                        .with(httpBasic("editor1", "password-123"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"Editor Created Authority\"}"))
                .andExpect(status().isCreated());
    }

    @Test
    void wrongPasswordIsRejected() throws Exception {
        mockMvc.perform(get("/api/admin/notifications")
                        .with(httpBasic("admin1", "wrong-password")))
                .andExpect(status().isUnauthorized());
    }
}
