package com.examtoolkit.admin;

import org.springframework.stereotype.Service;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.Locale;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Login throttling for the admin sign-in endpoint (SEC-02).
 *
 * After {@value #MAX_FAILURES} consecutive failed attempts for the same
 * username + client IP pair, further attempts are refused for
 * {@value #LOCK_MINUTES} minutes (HTTP 429). A successful login clears the
 * counter. Failures older than the lock window are forgotten.
 *
 * State is in-memory: correct for the current single-instance deployment,
 * but it resets on restart and would need a shared store if the backend
 * ever runs more than one instance. Note the client IP is the TCP peer
 * ({@code getRemoteAddr()}); behind the Render proxy that is the proxy
 * address, so in practice the lock is effectively per-username — an
 * attacker can lock the real admin out for 15 minutes, but cannot guess
 * passwords faster than 5 tries per 15 minutes. We deliberately do not
 * trust X-Forwarded-For, which a direct caller could rotate to evade
 * the limit entirely.
 */
@Service
public class LoginAttemptService {

    static final int MAX_FAILURES = 5;
    static final int LOCK_MINUTES = 15;

    private record Attempts(int failures, Instant lockedUntil) {
    }

    private final ConcurrentHashMap<String, Attempts> attempts = new ConcurrentHashMap<>();
    private final Clock clock;

    public LoginAttemptService() {
        this(Clock.systemUTC());
    }

    LoginAttemptService(Clock clock) {
        this.clock = clock;
    }

    private static String key(String username, String clientIp) {
        String user = username == null ? "" : username.trim().toLowerCase(Locale.ROOT);
        return user + "|" + (clientIp == null ? "" : clientIp);
    }

    /** Seconds until the lock lifts, or 0 when attempts are allowed. */
    public long lockedForSeconds(String username, String clientIp) {
        Attempts current = attempts.get(key(username, clientIp));
        if (current == null || current.lockedUntil() == null) {
            return 0;
        }
        long seconds = Duration.between(clock.instant(), current.lockedUntil()).getSeconds();
        if (seconds <= 0) {
            attempts.remove(key(username, clientIp), current);
            return 0;
        }
        return seconds;
    }

    public boolean isLocked(String username, String clientIp) {
        return lockedForSeconds(username, clientIp) > 0;
    }

    /**
     * Records one failed attempt. Returns true when this failure engaged
     * (or is inside) the lockout.
     */
    public boolean recordFailure(String username, String clientIp) {
        Instant now = clock.instant();
        Attempts updated = attempts.compute(key(username, clientIp), (k, current) -> {
            if (current != null && current.lockedUntil() != null
                    && current.lockedUntil().isAfter(now)) {
                return current; // already locked; do not extend the lock
            }
            int failures = (current == null ? 0 : current.failures()) + 1;
            Instant lockedUntil = failures >= MAX_FAILURES
                    ? now.plus(Duration.ofMinutes(LOCK_MINUTES))
                    : null;
            return new Attempts(failures, lockedUntil);
        });
        pruneIfHuge(now);
        return updated.lockedUntil() != null && updated.lockedUntil().isAfter(now);
    }

    public void recordSuccess(String username, String clientIp) {
        attempts.remove(key(username, clientIp));
    }

    /** Bounds memory if an attacker sprays many distinct usernames. */
    private void pruneIfHuge(Instant now) {
        if (attempts.size() > 10_000) {
            attempts.entrySet().removeIf(e -> e.getValue().lockedUntil() == null
                    || !e.getValue().lockedUntil().isAfter(now));
        }
    }
}
