package com.examtoolkit.monitoring;

import com.examtoolkit.admin.AuditService;
import com.examtoolkit.authority.AuthorityService;
import com.examtoolkit.common.ApiException;
import com.examtoolkit.monitoring.SourceSettingsController.SourceRequest;
import com.examtoolkit.monitoring.SourceSettingsController.SourceResponse;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.jdbc.support.GeneratedKeyHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.time.temporal.ChronoUnit;
import java.util.HexFormat;
import java.util.List;
import java.util.Locale;
import java.util.Objects;
import java.util.Set;
import java.util.regex.Pattern;

/** Persists settings only. URL checks are lexical; this service performs no DNS lookups or network requests. */
@Service
@Transactional(readOnly = true)
public class SourceSettingsService {

    private static final int DEFAULT_INTERVAL = 1440;
    private static final String ENTITY = "NotificationSourceSetting";
    private static final String COLUMNS = "id, authority_id, name, url, source_type, monitoring_enabled, "
            + "interval_minutes, created_at, updated_at";
    private static final RowMapper<SourceResponse> MAPPER = (rs, row) -> new SourceResponse(
            rs.getLong("id"), rs.getLong("authority_id"), rs.getString("name"), rs.getString("url"),
            rs.getString("source_type"), rs.getBoolean("monitoring_enabled"), rs.getInt("interval_minutes"),
            rs.getObject("created_at", LocalDateTime.class), rs.getObject("updated_at", LocalDateTime.class));
    private static final Set<String> TYPES = Set.of("HTML", "PDF", "RSS", "ATOM", "API");
    private static final Set<String> RESERVED_SUFFIXES = Set.of(
            "localhost", "local", "internal", "lan", "home", "test", "invalid", "example", "onion", "arpa");
    private static final Set<String> EXAMPLE_HOSTS = Set.of("example.com", "example.net", "example.org");
    private static final Pattern DNS_NAME = Pattern.compile(
            "(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\\.)+[a-z](?:[a-z0-9-]{0,61}[a-z0-9])");

    private final JdbcTemplate jdbc;
    private final AuthorityService authorities;
    private final AuditService audit;

    public SourceSettingsService(JdbcTemplate jdbc, AuthorityService authorities, AuditService audit) {
        this.jdbc = jdbc;
        this.authorities = authorities;
        this.audit = audit;
    }

    public List<SourceResponse> list() {
        return jdbc.query("SELECT " + COLUMNS + " FROM notification_source_setting ORDER BY id", MAPPER);
    }

    @Transactional
    public SourceResponse create(SourceRequest request) {
        String url = validate(request);
        int interval = request.intervalMinutes() == null ? DEFAULT_INTERVAL : request.intervalMinutes();
        LocalDateTime now = now();
        var keys = new GeneratedKeyHolder();
        try {
            jdbc.update(connection -> {
                var statement = connection.prepareStatement("""
                        INSERT INTO notification_source_setting
                            (authority_id, name, url, url_key, source_type, interval_minutes, created_at, updated_at)
                        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                        """, new String[]{"id"});
                statement.setLong(1, request.authorityId());
                statement.setString(2, request.name().strip());
                statement.setString(3, url);
                statement.setString(4, key(url));
                statement.setString(5, request.sourceType());
                statement.setInt(6, interval);
                statement.setObject(7, now);
                statement.setObject(8, now);
                return statement;
            }, keys);
        } catch (DuplicateKeyException ex) {
            throw duplicate();
        }
        long id = Objects.requireNonNull(keys.getKey()).longValue();
        audit.record("CREATE_SOURCE_SETTING", ENTITY, id, null);
        return get(id);
    }

    @Transactional
    public SourceResponse update(long id, SourceRequest request) {
        SourceResponse previous = find(id, true);
        String url = validate(request);
        int interval = request.intervalMinutes() == null ? previous.intervalMinutes() : request.intervalMinutes();
        try {
            jdbc.update("""
                    UPDATE notification_source_setting
                    SET authority_id = ?, name = ?, url = ?, url_key = ?, source_type = ?, interval_minutes = ?, updated_at = ?
                    WHERE id = ?
                    """, request.authorityId(), request.name().strip(), url, key(url),
                    request.sourceType(), interval, now(), id);
        } catch (DuplicateKeyException ex) {
            throw duplicate();
        }
        audit.record("UPDATE_SOURCE_SETTING", ENTITY, id, null);
        return get(id);
    }

    @Transactional
    public SourceResponse setActivation(long id, boolean enabled) {
        SourceResponse previous = find(id, true);
        if (enabled) {
            validateUrl(previous.authorityId(), previous.url());
        }
        if (previous.monitoringEnabled() == enabled) {
            return previous;
        }
        jdbc.update("UPDATE notification_source_setting SET monitoring_enabled = ?, updated_at = ? WHERE id = ?",
                enabled, now(), id);
        audit.record(enabled ? "ENABLE_SOURCE_SETTING" : "DISABLE_SOURCE_SETTING", ENTITY, id, null);
        return get(id);
    }

    private SourceResponse get(long id) {
        return find(id, false);
    }

    private SourceResponse find(long id, boolean lock) {
        String sql = "SELECT " + COLUMNS + " FROM notification_source_setting WHERE id = ?";
        return jdbc.query(lock ? sql + " FOR UPDATE" : sql, MAPPER, id)
                .stream().findFirst().orElseThrow(() -> ApiException.notFound("Source setting", id));
    }

    private String validate(SourceRequest request) {
        if (!TYPES.contains(request.sourceType())) {
            throw ApiException.badRequest("Source type must be HTML, PDF, RSS, ATOM, or API");
        }
        return validateUrl(request.authorityId(), request.url());
    }

    private String validateUrl(long authorityId, String raw) {
        var authority = authorities.get(authorityId);
        URI candidate = parse(raw);
        String host = publicHost(candidate);
        if (host == null || !"https".equalsIgnoreCase(candidate.getScheme())
                || candidate.getRawUserInfo() != null || candidate.getRawFragment() != null
                || candidate.getRawQuery() != null || (candidate.getPort() != -1 && candidate.getPort() != 443)) {
            throw ApiException.badRequest("Use an HTTPS source URL without credentials, query, fragment, or nonstandard port");
        }
        URI authorityWebsite = parse(authority.getWebsiteUrl());
        String authorityHost = publicHost(authorityWebsite);
        if (authorityHost == null || authorityWebsite.getRawUserInfo() != null
                || !("https".equalsIgnoreCase(authorityWebsite.getScheme())
                     || "http".equalsIgnoreCase(authorityWebsite.getScheme()))) {
            throw ApiException.badRequest("Set a valid official website for the authority first");
        }
        String authorityDomain = authorityHost.startsWith("www.") && authorityHost.indexOf('.', 4) >= 0
                ? authorityHost.substring(4) : authorityHost;
        if (!isDomainOrSubdomain(host, authorityDomain)) {
            throw ApiException.badRequest("The source URL must belong to the selected authority's website");
        }
        String path = candidate.normalize().getRawPath();
        String normalized = URI.create("https://" + host + (path == null || path.isEmpty() ? "/" : path)).toASCIIString();
        if (normalized.length() > 500) {
            throw ApiException.badRequest("The normalized source URL must be at most 500 characters");
        }
        return normalized;
    }

    private static URI parse(String value) {
        if (value == null || value.isBlank()) return null;
        try {
            return URI.create(value.strip());
        } catch (IllegalArgumentException ex) {
            return null;
        }
    }

    private static String publicHost(URI uri) {
        if (uri == null || uri.getHost() == null) return null;
        String host = uri.getHost().toLowerCase(Locale.ROOT);
        if (host.length() > 253 || !DNS_NAME.matcher(host).matches()
                || RESERVED_SUFFIXES.contains(host.substring(host.lastIndexOf('.') + 1))
                || EXAMPLE_HOSTS.stream().anyMatch(domain -> isDomainOrSubdomain(host, domain))) {
            return null;
        }
        return host;
    }

    private static boolean isDomainOrSubdomain(String host, String domain) {
        return host.equals(domain) || host.endsWith("." + domain);
    }

    private static String key(String url) {
        try {
            return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256")
                    .digest(url.getBytes(StandardCharsets.UTF_8)));
        } catch (NoSuchAlgorithmException ex) {
            throw new IllegalStateException("SHA-256 is required by the Java runtime", ex);
        }
    }

    private static LocalDateTime now() {
        return LocalDateTime.now(ZoneOffset.UTC).truncatedTo(ChronoUnit.SECONDS);
    }

    private static ApiException duplicate() {
        return ApiException.conflict("This authority already has the same source URL");
    }
}
