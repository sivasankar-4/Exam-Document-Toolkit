package com.examtoolkit.requirementprofile;

import com.examtoolkit.common.ApiException;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;
import tools.jackson.databind.node.ArrayNode;
import tools.jackson.databind.node.ObjectNode;

import java.net.URI;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.regex.Pattern;

/** Reads only explicitly eligible catalog metadata and exact, activated snapshots. */
@Service
@Transactional(readOnly = true, isolation = Isolation.READ_COMMITTED)
public class PublicProfiles {
    private static final Pattern SLUG = Pattern.compile("[a-z0-9]+(?:-[a-z0-9]+)*");
    private static final JsonMapper JSON = JsonMapper.builder().build();
    private static final String VERIFIED = "VERIFIED_SUPPORTED";
    private static final String UNVERIFIED = "NOT_YET_VERIFIED";
    private static final String UNSUPPORTED = "NOT_SUPPORTED";
    private final NamedParameterJdbcTemplate db;
    private final ModelBAccess access;
    private final ProfileSnapshots snapshots;
    private final boolean enabled;
    private final Set<String> publicExams;
    private final Set<String> unsupportedExams;
    private final Set<String> visibleExams;

    public PublicProfiles(JdbcTemplate jdbc, ModelBAccess access, ProfileSnapshots snapshots,
                          @Value("${app.model-b.public-enabled:false}") boolean enabled,
                          @Value("${app.model-b.public-exams:}") String publicExams,
                          @Value("${app.model-b.unsupported-exams:}") String unsupportedExams) {
        this.db = new NamedParameterJdbcTemplate(jdbc);
        this.access = access;
        this.snapshots = snapshots;
        this.enabled = enabled;
        this.unsupportedExams = slugs(unsupportedExams);
        var eligible = new LinkedHashSet<>(slugs(publicExams));
        var visible = new LinkedHashSet<>(eligible);
        visible.addAll(this.unsupportedExams);
        eligible.removeAll(this.unsupportedExams);
        this.publicExams = Set.copyOf(eligible);
        this.visibleExams = Set.copyOf(visible);
    }

    public record Category(String slug, String label) {}
    public record Exam(String slug, String displayName, String availability) {}
    public record ScopeVersion(String profileId, String versionId, ProfileSnapshots.Scope scope) {}
    public record ExamRequirements(String slug, String displayName, String availability, List<ScopeVersion> scopes) {}
    public record Checklist(String profileId, String versionId, ProfileSnapshots.Scope scope,
                            ArrayNode rules, ArrayNode sources, ArrayNode limitations) {}
    public record Status(String profileId, String requestedVersionId, String currentActiveVersionId,
                         ProfileSnapshots.Scope scope, String status, String checkedAt, String message) {}

    public List<Category> categories() {
        requireAvailable();
        return db.query("SELECT slug,label FROM exam_category ORDER BY sort_order",
            (rs, n) -> new Category(rs.getString("slug"), rs.getString("label")));
    }

    public List<Exam> exams(String categorySlug) {
        requireAvailable();
        if (!canonicalSlug(categorySlug) || !Boolean.TRUE.equals(db.queryForObject(
                "SELECT EXISTS(SELECT 1 FROM exam_category WHERE slug=:slug)",
                Map.of("slug", categorySlug), Boolean.class))) {
            throw notFound();
        }
        if (visibleExams.isEmpty()) return List.of();
        return db.query("""
            SELECT c.slug,c.display_name,EXISTS(
                SELECT 1 FROM requirement_profile p JOIN rp_version v
                  ON v.profile_id=p.id AND v.id=p.active_version_id
                WHERE p.catalog_entry_id=c.id
            ) active_checklist
            FROM exam_catalog_entry c JOIN exam_category k ON k.id=c.category_id
            WHERE k.slug=:category AND c.slug IN (:visible)
            ORDER BY c.display_name,c.slug
            """, Map.of("category",categorySlug,"visible",visibleExams), (rs,n) ->
                new Exam(rs.getString("slug"), rs.getString("display_name"),
                    availability(rs.getString("slug"),rs.getBoolean("active_checklist"))));
    }

    public ExamRequirements requirements(String examSlug) {
        requireAvailable();
        if (!visibleExams.contains(examSlug)) throw notFound();
        return db.query("""
            SELECT c.slug,c.display_name,p.id profile_id,v.id version_id,p.cycle_key,p.session_key,p.stage_key
            FROM exam_catalog_entry c
            LEFT JOIN requirement_profile p ON p.catalog_entry_id=c.id AND p.active_version_id IS NOT NULL
                AND :supported=TRUE
            LEFT JOIN rp_version v ON v.profile_id=p.id AND v.id=p.active_version_id
            WHERE c.slug=:slug
            ORDER BY p.cycle_key,p.session_key,p.stage_key
            """, Map.of("slug",examSlug,"supported",publicExams.contains(examSlug)), rs -> {
                if (!rs.next()) throw notFound();
                String label = rs.getString("display_name");
                List<ScopeVersion> scopes = new ArrayList<>();
                do {
                    String version = rs.getString("version_id");
                    if (version != null) scopes.add(new ScopeVersion(rs.getString("profile_id"),version,scope(rs)));
                } while (rs.next());
                return new ExamRequirements(examSlug,label,availability(examSlug,!scopes.isEmpty()),List.copyOf(scopes));
            });
    }

    public Checklist active(long profileId) {
        requireAvailable();
        if (publicExams.isEmpty()) throw notFound();
        return db.query("""
            SELECT c.slug,p.id profile_id,v.id version_id,p.cycle_key,p.session_key,p.stage_key,
                   r.schema_version,r.snapshot,a.public_limitation_keys
            FROM requirement_profile p JOIN exam_catalog_entry c ON c.id=p.catalog_entry_id
            JOIN rp_version v ON v.profile_id=p.id AND v.id=p.active_version_id
            JOIN rp_revision r ON r.profile_id=v.profile_id AND r.revision_no=v.revision_no
            JOIN rp_approval a ON a.profile_id=r.profile_id AND a.revision_no=r.revision_no
            WHERE p.id=:profileId AND c.slug IN (:eligible)
            """, Map.of("profileId",profileId,"eligible",publicExams), rs -> {
                if (!rs.next()) throw notFound();
                if (rs.getInt("schema_version") != 1) throw unavailable();
                return project(rs.getString("profile_id"), rs.getString("version_id"), scope(rs),
                    snapshots.read(rs.getString("snapshot")), snapshots.read(rs.getString("public_limitation_keys")));
            });
    }

    public Status status(long profileId,long versionId) {
        requireAvailable();
        if (publicExams.isEmpty()) throw notFound();
        // One fresh primary-database statement for the actual status; no snapshots or editorial metadata.
        return db.query("""
            SELECT c.slug,p.cycle_key,p.session_key,p.stage_key,p.active_version_id,
                   DATE_FORMAT(UTC_TIMESTAMP(6),'%Y-%m-%dT%H:%i:%s.%fZ') checked_at
            FROM rp_version v JOIN requirement_profile p ON p.id=v.profile_id
            JOIN exam_catalog_entry c ON c.id=p.catalog_entry_id
            WHERE v.profile_id=:profileId AND v.id=:versionId AND c.slug IN (:eligible)
            """, Map.of("profileId",profileId,"versionId",versionId,"eligible",publicExams), rs -> {
                if (!rs.next()) throw notFound();
                String requested = Long.toString(versionId);
                String active = rs.getString("active_version_id");
                String state;
                String message;
                if (requested.equals(active)) {
                    state = "ACTIVE_UNCHANGED";
                    message = "This checklist was active at the check time.";
                } else if (active != null) {
                    state = "REPLACED";
                    message = "A newer checklist is active. Review it and revalidate.";
                } else {
                    state = "WITHDRAWN";
                    message = "No checklist for this scope is currently active. Check official instructions.";
                }
                return new Status(Long.toString(profileId),requested,active,scope(rs),state,rs.getString("checked_at"),message);
            });
    }

    private static Checklist project(String profileId, String versionId, ProfileSnapshots.Scope scope,
                                     JsonNode snapshot, JsonNode approvedKeys) {
        var snapshotScope = snapshot.path("scope");
        if (!scope.equals(new ProfileSnapshots.Scope(required(snapshotScope,"examSlug"),required(snapshotScope,"cycleKey"),
            required(snapshotScope,"sessionKey"),required(snapshotScope,"stageKey")))) throw unavailable();

        ArrayNode rules = JSON.createArrayNode();
        ArrayNode documentRules = array(snapshot.path("rules"));
        if (documentRules.isEmpty()) throw unavailable();
        for (JsonNode rule : documentRules) {
            ObjectNode item = rules.addObject();
            copyText(item,rule,"documentKey","label","requiredness","fulfillment","instructions");
            item.put("preparationMethod",method(required(rule,"documentKey"),required(rule,"fulfillment")));
            JsonNode condition = rule.path("condition");
            if (condition.isNull()) {
                item.putNull("condition");
            } else {
                ObjectNode projected = item.putObject("condition");
                copyText(projected,condition,"questionKey","operator");
                JsonNode value = condition.path("value");
                if (!value.isBoolean() && !value.isString()) throw unavailable();
                projected.set("value",value);
            }
            Set<String> conflictingFields = NumericBounds.conflicts(rule.path("checks"));
            ArrayNode checks = item.putArray("checks");
            for (JsonNode check : array(rule.path("checks"))) {
                ObjectNode projected = checks.addObject();
                copyText(projected,check,"checkKey","kind","field","enforcement");
                String field = required(check, "field");
                boolean numericMachine = "MACHINE".equals(required(check, "kind")) && NumericBounds.supports(field);
                JsonNode wording = check.path("sourceValueText");
                boolean knownWording = wording.isString() && !wording.asText().isBlank();
                if (numericMachine) {
                    if (knownWording) projected.put("sourceValueText", wording.asText());
                } else if (check.hasNonNull("sourceValueText")) copyText(projected,check,"sourceValueText");
                ArrayNode refs = projected.putArray("evidenceKeys");
                for (JsonNode key : array(check.path("evidenceKeys"))) {
                    if (!key.isString()) throw unavailable();
                    refs.add(key.asText());
                }
                if (numericMachine) {
                    try {
                        // Older shapes have no explicit reviewed unit; never make them pass.
                        if ((conflictingFields.contains(field) && "MANDATORY".equals(required(check, "enforcement")))
                                || !knownWording) throw new IllegalArgumentException();
                        projected.set("value", NumericBounds.canonical(field, check.get("value"), false));
                    } catch (IllegalArgumentException e) {
                        projected.put("kind", "UNRESOLVED");
                        projected.putNull("value");
                    }
                } else {
                    projected.set("value", checkValue(check));
                }
            }
        }

        ArrayNode sources = JSON.createArrayNode();
        for (JsonNode evidence : array(snapshot.path("evidence"))) {
            ObjectNode item = sources.addObject();
            copyText(item,evidence,"key","title","locator","editionOrCorrigendum");
            String url = required(evidence,"url");
            URI uri = URI.create(url);
            if (!"https".equalsIgnoreCase(uri.getScheme()) || uri.getHost() == null || uri.getUserInfo() != null
                || (uri.getPort() != -1 && uri.getPort() != 443)) throw unavailable();
            item.put("url",url);
            if (evidence.hasNonNull("publicationDate")) copyText(item,evidence,"publicationDate");
            else item.putNull("publicationDate");
        }

        Set<String> included = new LinkedHashSet<>();
        for (JsonNode key : array(approvedKeys)) {
            if (!key.isString() || !included.add(key.asText())) throw unavailable();
        }
        ArrayNode limitations = JSON.createArrayNode();
        for (JsonNode issue : array(snapshot.path("issues"))) {
            if (included.remove(required(issue,"issueKey"))) {
                if (!"DISCLOSE_UNRESOLVED".equals(required(issue,"disposition"))) throw unavailable();
                copyText(limitations.addObject(),issue,"issueKey","publicExplanation");
            }
        }
        if (!included.isEmpty()) throw unavailable();
        return new Checklist(profileId,versionId,scope,rules,sources,limitations);
    }

    private static JsonNode checkValue(JsonNode check) {
        JsonNode value = check.path("value");
        if (value.isNull() || value.isString()) return value;
        if (value instanceof ArrayNode input) {
            ArrayNode projected = JSON.createArrayNode();
            for (JsonNode one : input) {
                if (!one.isString()) throw unavailable();
                projected.add(one.asText());
            }
            return projected;
        }
        throw unavailable();
    }

    private static String method(String key,String fulfillment) {
        return switch (fulfillment) {
            case "OFFICIAL_PORTAL" -> "OFFICIAL_PORTAL";
            case "EXTERNAL_FILE" -> "EXTERNAL_FILE";
            case "TOOLKIT" -> switch (key) {
                case "photo", "photograph" -> "PHOTO";
                case "signature" -> "SIGNATURE";
                case "thumb-impression", "left-thumb-impression", "right-thumb-impression" -> "THUMB_IMPRESSION";
                case "declaration", "handwritten-declaration" -> "DECLARATION";
                case "pdf" -> "PDF";
                case "image-compression" -> "COMPRESSION";
                case "custom-specification" -> "CUSTOM_SPEC";
                default -> "EXTERNAL_FILE";
            };
            default -> throw unavailable();
        };
    }

    private String availability(String slug,boolean active) {
        return unsupportedExams.contains(slug) ? UNSUPPORTED : active ? VERIFIED : UNVERIFIED;
    }

    private void requireAvailable() {
        if (!enabled) throw unavailable();
        access.requireDatabaseAvailable();
    }

    private static Set<String> slugs(String csv) {
        var keys = new LinkedHashSet<String>();
        for (String raw : csv.split(",")) {
            String slug = raw.strip();
            if (canonicalSlug(slug)) keys.add(slug); // malformed values can never opt in an exam
        }
        return Set.copyOf(keys);
    }

    private static boolean canonicalSlug(String slug) {
        return slug != null && slug.length() <= 80 && SLUG.matcher(slug).matches();
    }

    private static ProfileSnapshots.Scope scope(ResultSet rs) throws SQLException {
        return new ProfileSnapshots.Scope(rs.getString("slug"),rs.getString("cycle_key"),
            rs.getString("session_key"),rs.getString("stage_key"));
    }

    private static ArrayNode array(JsonNode node) {
        if (!(node instanceof ArrayNode value)) throw unavailable();
        return value;
    }

    private static void copyText(ObjectNode output,JsonNode input,String... fields) {
        for (String field : fields) output.put(field,required(input,field));
    }

    private static String required(JsonNode node,String key) {
        JsonNode value = node.path(key);
        if (!value.isString() || value.asText().isBlank()) throw unavailable();
        return value.asText();
    }

    private static ApiException notFound() {
        return new ApiException(HttpStatus.NOT_FOUND,"Resource not found");
    }

    private static ApiException unavailable() {
        return new ApiException(HttpStatus.SERVICE_UNAVAILABLE,"Requirement profiles are not available");
    }
}
