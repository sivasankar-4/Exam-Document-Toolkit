package com.examtoolkit.notification;

import com.examtoolkit.admin.AuditService;
import com.examtoolkit.common.ApiException;
import com.examtoolkit.specification.SpecificationService;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.databind.json.JsonMapper;

import java.net.URI;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.StringJoiner;
import java.util.stream.Collectors;

@Service
public class NotificationImportService {
    private final NotificationService notifications;
    private final SpecificationService specifications;
    private final AuditService audit;
    private final JdbcTemplate jdbc;
    private final JsonMapper json = JsonMapper.builder().build();

    public NotificationImportService(NotificationService notifications, SpecificationService specifications,
                                     AuditService audit, JdbcTemplate jdbc) {
        this.notifications = notifications;
        this.specifications = specifications;
        this.audit = audit;
        this.jdbc = jdbc;
    }

    @Transactional
    public Notification create(NotificationController.NotificationRequest draft, NotificationPdfExtractor.Preview preview) {
        String sourceUrl = requireSource(draft.officialUrl());
        Notification saved = notifications.create(draft.recruitmentId(), draft.identifier(), draft.title(),
                draft.examYear(), draft.version(), draft.publicationDate(), draft.effectiveFrom(),
                draft.effectiveTo(), sourceUrl);
        notifications.addSource(saved.getId(), OfficialSource.SourceType.NOTIFICATION_PDF, sourceUrl,
                "Administrator-provided notification PDF", null, null);
        jdbc.update("INSERT INTO notification_import_evidence (notification_id, evidence_json) VALUES (?, ?)",
                saved.getId(), json.writeValueAsString(preview));
        createReviewableRequirements(saved.getId(), preview.documentSpecs());
        audit.record("IMPORT_DRAFT", "Notification", saved.getId(), saved.getIdentifier());
        return saved;
    }

    @Transactional(readOnly = true)
    public NotificationPdfExtractor.Preview evidence(Long id) {
        List<String> snapshots = jdbc.query("SELECT evidence_json FROM notification_import_evidence WHERE notification_id = ?",
                (rs, row) -> rs.getString(1), id);
        if (snapshots.isEmpty()) throw ApiException.notFound("Import evidence for notification", id);
        return json.readValue(snapshots.getFirst(), NotificationPdfExtractor.Preview.class);
    }

    private void createReviewableRequirements(Long notificationId, List<NotificationPdfExtractor.DocumentSpec> suggestions) {
        if (suggestions.isEmpty()) return;
        var types = specifications.listTypes();
        var grouped = suggestions.stream().collect(Collectors.groupingBy(NotificationPdfExtractor.DocumentSpec::documentTypeCode,
                LinkedHashMap::new, Collectors.toList()));
        int order = 0;
        for (var group : grouped.entrySet()) {
            // The normal requirement model cannot represent an unknown mandatory flag. Keep such
            // evidence in the admin snapshot instead of turning it into a fabricated optional rule.
            var fields = combine(group.getValue());
            String mandatory = fields.get("mandatory");
            if (mandatory == null) continue;
            var type = types.stream().filter(t -> t.getCode().equalsIgnoreCase(group.getKey())
                    || ("PHOTOGRAPH".equals(group.getKey()) && "PHOTO".equalsIgnoreCase(t.getCode()))).findFirst();
            if (type.isEmpty()) continue; // Don't invent catalogue entities; the evidence remains reviewable.
            Long min = parseLong(fields.get("minSizeBytes"));
            Long max = parseLong(fields.get("maxSizeBytes"));
            if (min != null && max != null && min > max) {
                min = null;
                max = null;
            }
            var pages = new StringJoiner(", ", "Uploaded notification PDF, pages ", "");
            group.getValue().stream().map(NotificationPdfExtractor.DocumentSpec::page).distinct().sorted()
                    .map(String::valueOf).forEach(pages::add);
            specifications.createRequirement(notificationId, type.get().getId(),
                    new SpecificationService.RequirementFields(Boolean.parseBoolean(mandatory),
                            fields.get("acceptedInputFormats"), null, min, max,
                            parseInt(fields.get("widthPx")), parseInt(fields.get("heightPx")), null, null, null, null,
                            fields.get("aspectRatio"), fields.get("backgroundRule"), null, pages.toString(),
                            true, order++));
        }
    }

    private static Map<String, String> combine(List<NotificationPdfExtractor.DocumentSpec> suggestions) {
        Map<String, Set<String>> candidates = new LinkedHashMap<>();
        for (var spec : suggestions) {
            spec.fields().forEach((name, evidence) -> {
                if (evidence != null) candidates.computeIfAbsent(name, ignored -> new LinkedHashSet<>()).add(evidence.value());
            });
        }
        Map<String, String> result = new LinkedHashMap<>();
        candidates.forEach((name, values) -> {
            if (values.size() == 1) result.put(name, values.iterator().next());
        });
        return result;
    }

    private static Long parseLong(String value) { return value == null ? null : Long.valueOf(value); }

    private static Integer parseInt(String value) { return value == null ? null : Integer.valueOf(value); }

    private static String requireSource(String source) {
        if (source != null && source.length() <= 500) {
            try {
                URI uri = URI.create(source.strip());
                String host = uri.getHost();
                if (host != null && uri.getUserInfo() == null && "https".equalsIgnoreCase(uri.getScheme())
                        && (uri.getPort() == -1 || uri.getPort() == 443)) {
                    host = host.toLowerCase(Locale.ROOT);
                    if (host.endsWith(".gov.in") || host.endsWith(".nic.in")
                            || host.equals("ibps.in") || host.endsWith(".ibps.in")
                            || host.equals("rrbcdg.gov.in")) {
                        return source.strip();
                    }
                }
            } catch (IllegalArgumentException ignored) {
                // Do not reflect the invalid supplied value in the response.
            }
        }
        throw ApiException.badRequest("Add the source URL from the official government or IBPS website (HTTPS).");
    }
}
