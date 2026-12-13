package com.examtoolkit;

import com.examtoolkit.admin.AdminRole;
import com.examtoolkit.admin.AdminTokenService;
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
import org.springframework.test.web.servlet.request.RequestPostProcessor;
import org.springframework.transaction.annotation.Transactional;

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
    @Autowired AdminTokenService tokens;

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
                        .with(bearer("editor1")))
                .andExpect(status().isForbidden());
    }

    @Test
    void adminCanPublishVerifiedNotification() throws Exception {
        mockMvc.perform(post("/api/admin/notifications/{id}/publish", verifiedNotification.getId())
                        .with(bearer("admin1")))
                .andExpect(status().isOk());
    }

    @Test
    void editorCanCreateAuthority() throws Exception {
        mockMvc.perform(post("/api/admin/authorities")
                        .with(bearer("editor1"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"Editor Created Authority\"}"))
                .andExpect(status().isCreated());
    }

    /** SEC-01: admin calls carry a server-issued bearer token, not Basic. */
    private RequestPostProcessor bearer(String username) {
        String token = tokens.issue(username).token();
        return request -> {
            request.addHeader("Authorization", "Bearer " + token);
            return request;
        };
    }

    @Test
    void basicAuthIsNoLongerAccepted() throws Exception {
        String basic = java.util.Base64.getEncoder().encodeToString(
                "admin1:password-123".getBytes(java.nio.charset.StandardCharsets.UTF_8));
        mockMvc.perform(get("/api/admin/notifications")
                        .header("Authorization", "Basic " + basic))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void wrongPasswordLoginIsRejected() throws Exception {
        mockMvc.perform(post("/api/admin/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"username\":\"admin1\",\"password\":\"wrong-password\"}"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void loginIssuesTokenThatAuthenticatesAdminCalls() throws Exception {
        String body = mockMvc.perform(post("/api/admin/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"username\":\"admin1\",\"password\":\"password-123\"}"))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();
        String token = body.replaceAll(".*\"token\":\"([^\"]+)\".*", "$1");
        org.assertj.core.api.Assertions.assertThat(token).isNotBlank().doesNotContain("password-123");
        mockMvc.perform(get("/api/admin/notifications")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk());
        // Logout revokes the token server-side.
        mockMvc.perform(post("/api/admin/auth/logout")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isNoContent());
        mockMvc.perform(get("/api/admin/notifications")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void repeatedFailedLoginsAreThrottled() throws Exception {
        createUser("lockme", AdminRole.EDITOR);
        for (int i = 0; i < 4; i++) {
            mockMvc.perform(post("/api/admin/auth/login")
                            .contentType(MediaType.APPLICATION_JSON)
                            .content("{\"username\":\"lockme\",\"password\":\"wrong-password\"}"))
                    .andExpect(status().isUnauthorized());
        }
        // Fifth failure engages the lockout; even the correct password is
        // refused until it lifts.
        mockMvc.perform(post("/api/admin/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"username\":\"lockme\",\"password\":\"wrong-password\"}"))
                .andExpect(status().isTooManyRequests());
        mockMvc.perform(post("/api/admin/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"username\":\"lockme\",\"password\":\"password-123\"}"))
                .andExpect(status().isTooManyRequests());
    }

    @Test
    void createUserRejectsPasswordShorterThanFourteen() throws Exception {
        mockMvc.perform(post("/api/admin/users").with(bearer("admin1"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"username\":\"neweditor\",\"password\":\"thirteenchars\","
                                + "\"displayName\":\"New\",\"role\":\"" + AdminRole.EDITOR + "\"}"))
                .andExpect(status().isBadRequest());
        mockMvc.perform(post("/api/admin/users").with(bearer("admin1"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"username\":\"neweditor\",\"password\":\"fourteenchars!\","
                                + "\"displayName\":\"New\",\"role\":\"" + AdminRole.EDITOR + "\"}"))
                .andExpect(status().isCreated());
    }

    @Test
    void changePasswordRevokesSessionsAndRequiresFourteenChars() throws Exception {
        String token = tokens.issue("admin1").token();
        mockMvc.perform(post("/api/admin/auth/change-password")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"currentPassword\":\"password-123\",\"newPassword\":\"short\"}"))
                .andExpect(status().isBadRequest());
        mockMvc.perform(post("/api/admin/auth/change-password")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"currentPassword\":\"password-123\","
                                + "\"newPassword\":\"a-much-longer-password\"}"))
                .andExpect(status().isNoContent());
        // The session used for the change is revoked too.
        mockMvc.perform(get("/api/admin/notifications")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isUnauthorized());
        mockMvc.perform(post("/api/admin/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"username\":\"admin1\",\"password\":\"a-much-longer-password\"}"))
                .andExpect(status().isOk());
    }
}
