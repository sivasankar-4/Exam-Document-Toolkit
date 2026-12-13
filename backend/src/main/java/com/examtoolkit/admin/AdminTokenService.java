package com.examtoolkit.admin;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.Base64;
import java.util.HexFormat;
import java.util.Optional;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Server-issued admin session tokens (SEC-01), replacing HTTP Basic with
 * the reusable password on every request.
 *
 * A token is 256 bits of {@link SecureRandom} output, shown to the client
 * once at login. Only its SHA-256 hash is kept server-side, mapped to the
 * username and an expiry ({@code app.admin.token-ttl-hours}, default 8h).
 * Logout and password change revoke tokens immediately. Authorities are
 * NOT stored in the token: each request reloads the user, so disabling an
 * account or changing its roles takes effect on the next request.
 *
 * State is in-memory: correct for the current single-instance deployment.
 * A restart invalidates every token (admins simply sign in again), and a
 * multi-instance deployment would need a shared store.
 */
@Service
public class AdminTokenService {

    public record IssuedToken(String token, Instant expiresAt) {
    }

    private record Session(String username, Instant expiresAt) {
    }

    private final ConcurrentHashMap<String, Session> sessionsByTokenHash = new ConcurrentHashMap<>();
    private final SecureRandom random = new SecureRandom();
    private final Clock clock;
    private final Duration ttl;

    @Autowired
    public AdminTokenService(@Value("${app.admin.token-ttl-hours:8}") long ttlHours) {
        this(Clock.systemUTC(), Duration.ofHours(ttlHours));
    }

    AdminTokenService(Clock clock, Duration ttl) {
        this.clock = clock;
        this.ttl = ttl;
    }

    public IssuedToken issue(String username) {
        byte[] bytes = new byte[32];
        random.nextBytes(bytes);
        String token = Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
        Instant expiresAt = clock.instant().plus(ttl);
        sessionsByTokenHash.put(hash(token), new Session(username, expiresAt));
        pruneExpired();
        return new IssuedToken(token, expiresAt);
    }

    /** Username for a live token; empty for unknown, revoked or expired tokens. */
    public Optional<String> validate(String token) {
        if (token == null || token.isBlank()) {
            return Optional.empty();
        }
        String key = hash(token);
        Session session = sessionsByTokenHash.get(key);
        if (session == null) {
            return Optional.empty();
        }
        if (!session.expiresAt().isAfter(clock.instant())) {
            sessionsByTokenHash.remove(key, session);
            return Optional.empty();
        }
        return Optional.of(session.username());
    }

    public void revoke(String token) {
        if (token != null && !token.isBlank()) {
            sessionsByTokenHash.remove(hash(token));
        }
    }

    /** Revokes every session for a user (password change). */
    public void revokeAllForUser(String username) {
        sessionsByTokenHash.values().removeIf(s -> s.username().equals(username));
    }

    private void pruneExpired() {
        Instant now = clock.instant();
        sessionsByTokenHash.values().removeIf(s -> !s.expiresAt().isAfter(now));
    }

    private static String hash(String token) {
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            return HexFormat.of().formatHex(digest.digest(token.getBytes(StandardCharsets.UTF_8)));
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException("SHA-256 unavailable", e);
        }
    }
}
