package com.examtoolkit;

import com.examtoolkit.common.SecurityConfig;
import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class CorsValidationTest {
    @Test void devLocalhostAllowed() {
        assertThat(SecurityConfig.validateOrigins("http://localhost:5173", false))
                .containsExactly("http://localhost:5173");
    }
    @Test void prodMissingFails() {
        assertThatThrownBy(() -> SecurityConfig.validateOrigins("", true))
                .isInstanceOf(IllegalStateException.class);
        assertThatThrownBy(() -> SecurityConfig.validateOrigins(null, true))
                .isInstanceOf(IllegalStateException.class);
    }
    @Test void prodHttpAndLocalhostFail() {
        assertThatThrownBy(() -> SecurityConfig.validateOrigins("http://localhost:5173", true))
                .isInstanceOf(IllegalStateException.class);
        assertThatThrownBy(() -> SecurityConfig.validateOrigins("http://example.com", true))
                .isInstanceOf(IllegalStateException.class);
    }
    @Test void wildcardFails() {
        assertThatThrownBy(() -> SecurityConfig.validateOrigins("*", true))
                .isInstanceOf(IllegalStateException.class);
        assertThatThrownBy(() -> SecurityConfig.validateOrigins("https://*.example.com", true))
                .isInstanceOf(IllegalStateException.class);
    }
    @Test void validHttpsAndMultipleAccepted() {
        assertThat(SecurityConfig.validateOrigins(
                "https://app.example.com, https://admin.example.com", true)).hasSize(2);
    }
    @Test void malformedPathCredentialsRejected() {
        assertThatThrownBy(() -> SecurityConfig.validateOrigins("not a url", true))
                .isInstanceOf(IllegalStateException.class);
        assertThatThrownBy(() -> SecurityConfig.validateOrigins("https://example.com/path", true))
                .isInstanceOf(IllegalStateException.class);
        assertThatThrownBy(() -> SecurityConfig.validateOrigins("https://u:p@example.com", true))
                .isInstanceOf(IllegalStateException.class);
    }
}
