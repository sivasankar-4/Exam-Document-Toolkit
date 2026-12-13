package com.examtoolkit;

import com.examtoolkit.common.SecurityConfig;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.test.web.servlet.MockMvc;

import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.options;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Production contract: SPRING_PROFILES_ACTIVE=prod and explicit
 * CORS_ALLOWED_ORIGINS with HTTPS origins only.
 */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@TestPropertySource(properties = "app.cors.allowed-origins=https://app.example.com")
class CorsSecurityTest {

    @Autowired MockMvc mockMvc;

    private SecurityConfig config(String origins, String profiles) {
        org.springframework.mock.env.MockEnvironment env =
                new org.springframework.mock.env.MockEnvironment();
        env.setActiveProfiles(profiles.split(","));
        SecurityConfig c = new SecurityConfig(env, null, null); // auth beans unused by CORS checks
        ReflectionTestUtils.setField(c, "allowedOrigins", origins);
        return c;
    }

    @Test void prodStartupFailsForUnsafeOrigins() {
        for (String bad : new String[]{"", "http://localhost:5173",
                "http://example.com", "*", "not a url",
                "https://app.example.com,,https://x.example.com"}) {
            assertThatThrownBy(() -> config(bad, "prod").corsConfigurationSource())
                    .isInstanceOf(IllegalStateException.class);
        }
    }

    @Test void prodStartupAcceptsValidHttps() {
        config("https://app.example.com", "prod").corsConfigurationSource();
    }

    @Test void allowedPreflightReturnsCorsHeaders() throws Exception {
        mockMvc.perform(options("/api/public/exams")
                        .header("Origin", "https://app.example.com")
                        .header("Access-Control-Request-Method", "GET")
                        .header("Access-Control-Request-Headers", "Authorization"))
                .andExpect(status().isOk())
                .andExpect(header().string("Access-Control-Allow-Origin",
                        "https://app.example.com"))
                .andExpect(header().string("Access-Control-Allow-Credentials", "true"))
                .andExpect(header().string("Access-Control-Allow-Methods",
                        org.hamcrest.Matchers.containsString("GET")))
                .andExpect(header().string("Access-Control-Allow-Headers",
                        org.hamcrest.Matchers.containsString("Authorization")));
    }

    @Test void unapprovedOriginRejected() throws Exception {
        mockMvc.perform(options("/api/public/exams")
                        .header("Origin", "https://evil.example.com")
                        .header("Access-Control-Request-Method", "GET"))
                .andExpect(status().isForbidden());
    }

    // Real Spring startup: prod+test profiles (test supplies H2 DB;
    // prod triggers strict CORS validation). Limitation: not a
    // deployed prod environment, but the full context boots/fails.
    private org.springframework.context.ConfigurableApplicationContext boot(String origins) {
        return new org.springframework.boot.builder.SpringApplicationBuilder(
                ExamToolkitApplication.class)
                .profiles("prod", "test")
                // Command-line args outrank application.yml, so the
                // test origin cannot be overridden by the YAML default.
                .run("--app.cors.allowed-origins=" + origins,
                        "--server.port=0");
    }

    @Test void prodContextFailsForUnsafeOrigins() {
        for (String bad : new String[]{"", "http://localhost:5173",
                "http://example.com", "*", "not a url"}) {
            assertThatThrownBy(() -> boot(bad).close())
                    .satisfies(ex -> {
                        boolean corsCause = false;
                        for (Throwable t = ex; t != null; t = t.getCause()) {
                            if (t instanceof IllegalStateException
                                    && t.getMessage() != null
                                    && (t.getMessage().contains("CORS origin")
                                        || t.getMessage().contains("allowed-origins"))) {
                                corsCause = true;
                            }
                        }
                        org.assertj.core.api.Assertions.assertThat(corsCause)
                                .as("startup must fail due to CORS origin validation, not: %s", ex)
                                .isTrue();
                    });
        }
    }

    @Test void prodContextStartsWithValidHttps() {
        boot("https://app.example.com").close();
    }

    @Test void protectedRequestStillRequiresAuth() throws Exception {
        mockMvc.perform(get("/api/admin/exams")
                        .header("Origin", "https://app.example.com"))
                .andExpect(status().isUnauthorized());
    }
}
