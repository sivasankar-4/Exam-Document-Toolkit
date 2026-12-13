package com.examtoolkit.admin;

import org.junit.jupiter.api.Test;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneId;
import java.time.ZoneOffset;

import static org.assertj.core.api.Assertions.assertThat;

/** SEC-01/SEC-02 unit tests: token lifecycle, throttling, password policy. */
class AdminAuthUnitTest {

    /** Clock the tests can advance by hand. */
    private static final class MutableClock extends Clock {
        private Instant now;

        MutableClock(Instant start) {
            this.now = start;
        }

        void advance(Duration duration) {
            now = now.plus(duration);
        }

        @Override public ZoneId getZone() { return ZoneOffset.UTC; }
        @Override public Clock withZone(ZoneId zone) { return this; }
        @Override public Instant instant() { return now; }
    }

    @Test
    void tokenValidatesUntilExpiryThenStops() {
        MutableClock clock = new MutableClock(Instant.parse("2026-12-13T00:00:00Z"));
        AdminTokenService tokens = new AdminTokenService(clock, Duration.ofHours(8));
        AdminTokenService.IssuedToken issued = tokens.issue("siva");

        assertThat(issued.token()).hasSizeGreaterThanOrEqualTo(40);
        assertThat(tokens.validate(issued.token())).contains("siva");
        assertThat(tokens.validate("not-a-token")).isEmpty();
        assertThat(tokens.validate(null)).isEmpty();

        clock.advance(Duration.ofHours(8).plusSeconds(1));
        assertThat(tokens.validate(issued.token())).isEmpty();
    }

    @Test
    void revokeAndRevokeAllInvalidateImmediately() {
        MutableClock clock = new MutableClock(Instant.parse("2026-12-13T00:00:00Z"));
        AdminTokenService tokens = new AdminTokenService(clock, Duration.ofHours(8));
        String first = tokens.issue("siva").token();
        String second = tokens.issue("siva").token();
        String other = tokens.issue("editor").token();

        tokens.revoke(first);
        assertThat(tokens.validate(first)).isEmpty();
        assertThat(tokens.validate(second)).contains("siva");

        tokens.revokeAllForUser("siva");
        assertThat(tokens.validate(second)).isEmpty();
        assertThat(tokens.validate(other)).contains("editor");
    }

    @Test
    void fiveFailuresLockForFifteenMinutes() {
        MutableClock clock = new MutableClock(Instant.parse("2026-12-13T00:00:00Z"));
        LoginAttemptService attempts = new LoginAttemptService(clock);

        for (int i = 0; i < 4; i++) {
            assertThat(attempts.recordFailure("siva", "203.0.113.7")).isFalse();
            assertThat(attempts.isLocked("siva", "203.0.113.7")).isFalse();
        }
        assertThat(attempts.recordFailure("siva", "203.0.113.7")).isTrue();
        assertThat(attempts.isLocked("siva", "203.0.113.7")).isTrue();
        assertThat(attempts.lockedForSeconds("siva", "203.0.113.7"))
                .isBetween(1L, 15L * 60);
        // A different IP or username is not locked by this counter.
        assertThat(attempts.isLocked("siva", "198.51.100.9")).isFalse();
        assertThat(attempts.isLocked("editor", "203.0.113.7")).isFalse();

        clock.advance(Duration.ofMinutes(15).plusSeconds(1));
        assertThat(attempts.isLocked("siva", "203.0.113.7")).isFalse();
    }

    @Test
    void successClearsTheFailureCounter() {
        MutableClock clock = new MutableClock(Instant.parse("2026-12-13T00:00:00Z"));
        LoginAttemptService attempts = new LoginAttemptService(clock);
        for (int i = 0; i < 4; i++) {
            attempts.recordFailure("siva", "203.0.113.7");
        }
        attempts.recordSuccess("siva", "203.0.113.7");
        for (int i = 0; i < 4; i++) {
            assertThat(attempts.recordFailure("siva", "203.0.113.7")).isFalse();
        }
        assertThat(attempts.isLocked("siva", "203.0.113.7")).isFalse();
    }

    @Test
    void passwordPolicyRequiresFourteenCharacters() {
        assertThat(PasswordPolicy.isValid(null)).isFalse();
        assertThat(PasswordPolicy.isValid("thirteenchars")).isFalse();
        assertThat(PasswordPolicy.isValid("fourteenchars!")).isTrue();
        assertThat(PasswordPolicy.isValid("a much longer passphrase")).isTrue();
    }
}
