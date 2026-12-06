package com.examtoolkit.requirementprofile;

import com.examtoolkit.common.ApiException;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;
import tools.jackson.databind.node.ArrayNode;
import tools.jackson.databind.node.ObjectNode;

import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.Instant;
import java.time.LocalDate;
import java.time.format.DateTimeParseException;
import java.util.HashMap;
import java.util.HashSet;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.TreeSet;

/** Validates and canonicalizes the exact immutable content a reviewer sees. No network I/O. */
@Component
public final class ProfileSnapshots {
    private static final Set<String> SECURITY_METADATA = Set.of("profileId", "revisionNo",
            "checkedAt", "checkedByAdminId");
    private static final Set<String> REQUIREDNESS = Set.of("REQUIRED", "OPTIONAL", "CONDITIONAL");
    private static final Set<String> FULFILLMENT = Set.of("TOOLKIT", "EXTERNAL_FILE", "OFFICIAL_PORTAL");
    private static final Set<String> CHECK_KINDS = Set.of("MACHINE", "APPLICANT_CONFIRMATION", "PORTAL", "UNRESOLVED");
    private static final Set<String> CHECK_FIELDS = Set.of("FORMAT", "FILE_BYTES", "WIDTH_PX", "HEIGHT_PX", "DPI",
            "PDF_PAGE_COUNT", "TEXT", "INSTRUCTION");
    private static final Set<String> ISSUE_CATEGORIES = Set.of("CONFLICTING_SOURCES", "AMBIGUOUS_CONSTRAINT",
            "MISSING_EVIDENCE", "SCOPE_CONFLICT");
    private final JsonMapper json = JsonMapper.builder().build();

    public record Scope(String examSlug, String cycleKey, String sessionKey, String stageKey) {}
    public record Snapshot(String json, byte[] hash) {}
    private record Target(String documentKey, String field, String checkKey) {
        static Target field(String documentKey, String field) { return new Target(documentKey, field, null); }
        static Target check(String documentKey, String checkKey) { return new Target(documentKey, null, checkKey); }
    }

    public JsonNode read(String value) {
        return json.readTree(value);
    }

    public Snapshot prepare(JsonNode input, String previousJson, Scope scope, long profileId,
                            long revisionNo, long actorId, String authorityWebsite) {
        ObjectNode initial = object(input, "Snapshot").deepCopy();
        only(initial, Set.of("scope", "rules", "evidence", "issues"));
        ObjectNode serverScope = json.createObjectNode()
                .put("examSlug", scope.examSlug()).put("cycleKey", scope.cycleKey())
                .put("sessionKey", scope.sessionKey()).put("stageKey", scope.stageKey());
        if (initial.has("scope") && !serverScope.equals(initial.get("scope")))
            throw invalid("Snapshot scope does not match profile");
        initial.set("scope", serverScope);
        ArrayNode rules = array(initial, "rules", 100);
        ArrayNode evidence = array(initial, "evidence", 250);
        ArrayNode issues = array(initial, "issues", 100);
        Map<String, ObjectNode> documents = documents(rules);
        Map<String, ObjectNode> prior = new HashMap<>();
        if (previousJson != null)
            for (JsonNode old : read(previousJson).path("evidence")) prior.put(old.path("key").asText(), (ObjectNode) old);
        Map<String, ObjectNode> sources = new HashMap<>();
        Instant now = Instant.now();
        for (JsonNode entry : evidence) {
            ObjectNode source = object(entry, "Evidence");
            only(source, Set.of("key", "profileId", "revisionNo", "checkedAt", "checkedByAdminId",
                    "url", "title", "editionOrCorrigendum", "publicationDate", "locator", "excerpt", "supports"));
            String id = key(source, "key");
            if (sources.putIfAbsent(id, source) != null) throw invalid("Duplicate evidence key");
            validateOfficialUrl(string(source, "url", 2048), authorityWebsite);
            string(source, "title", 300);
            string(source, "editionOrCorrigendum", 300);
            string(source, "locator", 500);
            string(source, "excerpt", 2000);
            if (source.hasNonNull("publicationDate")) {
                try { LocalDate.parse(string(source, "publicationDate", 10)); }
                catch (DateTimeParseException invalid) { throw invalid("Invalid official publication date"); }
            } else source.putNull("publicationDate");
            ArrayNode supports = array(source, "supports", 100);
            if (supports.isEmpty()) throw invalid("Evidence needs an exact field or check reference");
            Set<Target> used = new HashSet<>();
            for (JsonNode row : supports) {
                ObjectNode item = object(row, "Evidence support");
                only(item, Set.of("documentKey", "field", "checkKey", "stance"));
                Target target = target(item, documents);
                choice(item, "stance", Set.of("SUPPORTS", "CONFLICTS"));
                if (!used.add(target)) throw invalid("Duplicate evidence support");
            }
            ObjectNode old = prior.get(id);
            if (source.hasNonNull("profileId") &&
                    !source.path("profileId").asText().equals(Long.toString(profileId)))
                throw invalid("Evidence belongs to a different profile");
            if (source.hasNonNull("revisionNo") &&
                    !source.path("revisionNo").asText().equals(Long.toString(revisionNo)) &&
                    (old == null || !source.path("revisionNo").asText().equals(old.path("revisionNo").asText())))
                throw invalid("Evidence belongs to an unrelated revision");
            boolean unchanged = old != null && sourceContent(source).equals(sourceContent(old));
            // Request metadata is never trusted. Previously recorded checks survive a fork unchanged.
            source.put("profileId", Long.toString(profileId)).put("revisionNo", Long.toString(revisionNo))
                    .put("checkedByAdminId", unchanged ? old.path("checkedByAdminId").asText() : Long.toString(actorId))
                    .put("checkedAt", unchanged ? old.path("checkedAt").asText() : now.toString());
        }

        for (ObjectNode rule : documents.values()) {
            String dk = rule.path("documentKey").asText();
            for (JsonNode line : rule.path("checks")) {
                Target check = Target.check(dk, line.path("checkKey").asText());
                Set<String> citations = keys(line, "evidenceKeys", 100);
                for (String source : citations)
                    if (!references(sources.get(source), check, null))
                        throw invalid("Check evidence does not reference the matching field and revision");
                for (var source : sources.entrySet())
                    if (references(source.getValue(), check, null) && !citations.contains(source.getKey()))
                        throw invalid("Evidence and check references must agree in both directions");
            }
        }

        Set<String> issueKeys = new HashSet<>();
        for (JsonNode line : issues) {
            ObjectNode issue = object(line, "Evidence issue");
            only(issue, Set.of("issueKey", "affected", "evidenceKeys", "category", "disposition",
                    "privateRationale", "publicExplanation"));
            if (!issueKeys.add(key(issue, "issueKey"))) throw invalid("Duplicate issue key");
            choice(issue, "category", ISSUE_CATEGORIES);
            String disposition = choice(issue, "disposition", Set.of("BLOCK_ACTIVATION", "DISCLOSE_UNRESOLVED"));
            string(issue, "privateRationale", 2000);
            if (disposition.equals("DISCLOSE_UNRESOLVED")) string(issue, "publicExplanation", 1000);
            else if (issue.hasNonNull("publicExplanation")) string(issue, "publicExplanation", 1000);
            ArrayNode affected = array(issue, "affected", 100);
            if (affected.isEmpty()) throw invalid("Issue needs at least one affected check or field");
            Set<Target> unique = new HashSet<>();
            for (JsonNode reference : affected) {
                ObjectNode ref = object(reference, "Affected field");
                only(ref, Set.of("documentKey", "field", "checkKey"));
                Target target = target(ref, documents);
                if (!unique.add(target)) throw invalid("Duplicate issue target");
                if (disposition.equals("DISCLOSE_UNRESOLVED") &&
                        (target.checkKey() == null || !findCheck(documents.get(target.documentKey()), target.checkKey())
                                .path("kind").asText().equals("UNRESOLVED")))
                    throw invalid("A disclosed limitation must affect only unresolved checks");
            }
            Set<String> issueEvidence = keys(issue, "evidenceKeys", 100);
            if (issue.path("category").asText().equals("CONFLICTING_SOURCES") && issueEvidence.size() < 2)
                throw invalid("Conflicting sources require at least two evidence records");
            for (String id : issueEvidence)
                if (!sources.containsKey(id) ||
                        unique.stream().noneMatch(ref -> references(sources.get(id), ref, null)))
                    throw invalid("Issue evidence must cite an affected check or field");
        }

        String content = json.writeValueAsString(canonical(initial));
        if (content.getBytes(StandardCharsets.UTF_8).length > 512_000) throw invalid("Snapshot is too large");
        try {
            return new Snapshot(content, MessageDigest.getInstance("SHA-256")
                    .digest(content.getBytes(StandardCharsets.UTF_8)));
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException("SHA-256 unavailable", e);
        }
    }

    /** Returns canonical limitation-key JSON for this exact revision, or rejects verification. */
    public String limitationsForApproval(String snapshotJson, Set<String> approvedIssueKeys) {
        JsonNode snapshot = read(snapshotJson);
        ArrayNode rules = array(snapshot, "rules", 100);
        if (rules.isEmpty()) throw invalid("An empty checklist cannot be verified");
        ArrayNode evidence = array(snapshot, "evidence", 250);
        Map<String, ObjectNode> sources = new HashMap<>();
        for (JsonNode source : evidence) sources.put(source.path("key").asText(), (ObjectNode) source);
        Set<String> limitations = new TreeSet<>();
        Set<Target> unresolved = new HashSet<>();
        for (JsonNode issue : array(snapshot, "issues", 100)) {
            if (!issue.path("disposition").asText().equals("DISCLOSE_UNRESOLVED") ||
                    issue.path("category").asText().equals("SCOPE_CONFLICT"))
                throw invalid("A material evidence conflict blocks verification");
            limitations.add(issue.path("issueKey").asText());
            for (JsonNode ref : issue.path("affected"))
                unresolved.add(Target.check(ref.path("documentKey").asText(), ref.path("checkKey").asText()));
        }
        if (!limitations.equals(approvedIssueKeys == null ? Set.of() : approvedIssueKeys))
            throw invalid("Every disclosed limitation requires explicit reviewer acknowledgement");

        for (JsonNode rule : rules) {
            rejectNumericConflicts(rule);
            String dk = rule.path("documentKey").asText();
            for (String field : Set.of("requiredness", "fulfillment", "instructions"))
                requireUnambiguousSupport(Target.field(dk, field), sources);
            if (rule.path("requiredness").asText().equals("CONDITIONAL"))
                requireConditionSupport(dk, sources);
            for (JsonNode check : rule.path("checks")) {
                Target target = Target.check(dk, check.path("checkKey").asText());
                if (check.path("kind").asText().equals("UNRESOLVED")) {
                    if (!unresolved.contains(target)) throw invalid("Unresolved check needs a disclosed limitation");
                } else {
                    requireUnambiguousSupport(target, sources);
                }
            }
        }
        return json.writeValueAsString(limitations);
    }

    private static void requireConditionSupport(String documentKey, Map<String, ObjectNode> sources) {
        Target whole = Target.field(documentKey, "condition");
        if (sources.values().stream().anyMatch(row -> references(row, whole, "CONFLICTS") ||
                Set.of("questionKey", "operator", "value").stream().anyMatch(field ->
                        references(row, Target.field(documentKey, "condition." + field), "CONFLICTS"))))
            throw invalid("Conflicting condition evidence cannot be verified");
        if (sources.values().stream().anyMatch(row -> references(row, whole, "SUPPORTS"))) return;
        for (String field : Set.of("questionKey", "operator", "value"))
            requireUnambiguousSupport(Target.field(documentKey, "condition." + field), sources);
    }

    private static void requireUnambiguousSupport(Target target, Map<String, ObjectNode> sources) {
        if (sources.values().stream().anyMatch(row -> references(row, target, "CONFLICTS")))
            throw invalid("Conflicting evidence cannot be approved as resolved");
        if (sources.values().stream().noneMatch(row -> references(row, target, "SUPPORTS")))
            throw invalid("Every verified field and check needs supporting evidence");
    }

    private static Map<String, ObjectNode> documents(ArrayNode rules) {
        Map<String, ObjectNode> docs = new HashMap<>();
        for (JsonNode line : rules) {
            ObjectNode rule = object(line, "Document rule");
            only(rule, Set.of("documentKey", "label", "requiredness", "fulfillment", "instructions", "condition", "checks"));
            String id = key(rule, "documentKey");
            if (docs.putIfAbsent(id, rule) != null) throw invalid("Duplicate document key");
            string(rule, "label", 200);
            string(rule, "instructions", 2000);
            String requirement = choice(rule, "requiredness", REQUIREDNESS);
            String fulfillment = choice(rule, "fulfillment", FULFILLMENT);
            if (requirement.equals("CONDITIONAL")) {
                ObjectNode condition = object(rule.get("condition"), "Document condition");
                only(condition, Set.of("questionKey", "operator", "value"));
                key(condition, "questionKey");
                choice(condition, "operator", Set.of("EQ"));
                JsonNode value = condition.path("value");
                if (!(value.isBoolean() || value.isString())) throw invalid("Condition requires a boolean or enum key");
                if (value.isString()) key(condition, "value");
            } else {
                if (rule.hasNonNull("condition")) throw invalid("Only conditional documents may contain a condition");
                rule.putNull("condition");
            }
            Set<String> checks = new HashSet<>();
            for (JsonNode checkLine : array(rule, "checks", 100)) {
                ObjectNode check = object(checkLine, "Document check");
                only(check, Set.of("checkKey", "kind", "field", "enforcement", "value", "sourceValueText", "evidenceKeys"));
                if (!checks.add(key(check, "checkKey"))) throw invalid("Duplicate check key");
                String kind = choice(check, "kind", CHECK_KINDS);
                String field = choice(check, "field", CHECK_FIELDS);
                choice(check, "enforcement", Set.of("MANDATORY", "PREFERRED"));
                keys(check, "evidenceKeys", 100);
                if (fulfillment.equals("OFFICIAL_PORTAL") &&
                        (!kind.equals("PORTAL") && !kind.equals("UNRESOLVED")) ||
                        kind.equals("PORTAL") && !fulfillment.equals("OFFICIAL_PORTAL"))
                    throw invalid("Portal-only checks cannot represent a generated or machine-validated file");
                if (kind.equals("UNRESOLVED")) {
                    if (check.hasNonNull("value")) throw invalid("Unresolved checks must not carry an enforced value");
                    check.putNull("value");
                    if (check.hasNonNull("sourceValueText")) string(check, "sourceValueText", 1000);
                } else {
                    string(check, "sourceValueText", 1000);
                    if (kind.equals("MACHINE")) {
                        if (field.equals("FORMAT")) {
                            ArrayNode formats = array(check, "value", 20);
                            Set<String> unique = new HashSet<>();
                            if (formats.isEmpty()) throw invalid("Accepted format list cannot be empty");
                            for (JsonNode format : formats) {
                                if (!format.isString() || !format.asText().matches("[a-z0-9][a-z0-9.+-]{0,30}/[a-z0-9][a-z0-9.+-]{0,60}")
                                        || !unique.add(format.asText())) throw invalid("Invalid or duplicate MIME format");
                            }
                        } else if (NumericBounds.supports(field)) {
                            try {
                                check.set("value", NumericBounds.canonical(field, check.get("value"), true));
                            } catch (IllegalArgumentException e) {
                                throw invalid(e.getMessage());
                            }
                        }
                        else throw invalid("An instruction cannot be automatically verified");
                    } else {
                        if (!field.equals("TEXT") && !field.equals("INSTRUCTION"))
                            throw invalid("Non-machine checks require a textual instruction");
                        string(check, "value", 2000);
                    }
                }
            }
        }
        for (ObjectNode rule : docs.values()) rejectNumericConflicts(rule);
        return docs;
    }

    private static void rejectNumericConflicts(JsonNode rule) {
        if (!NumericBounds.conflicts(rule.path("checks")).isEmpty())
            throw invalid("Conflicting mandatory numeric bounds must be represented as unresolved");
    }

    private static JsonNode findCheck(ObjectNode document, String id) {
        for (JsonNode candidate : document.path("checks"))
            if (candidate.path("checkKey").asText().equals(id)) return candidate;
        throw invalid("Reference names an unknown check");
    }

    private static Target target(ObjectNode item, Map<String, ObjectNode> documents) {
        String id = key(item, "documentKey");
        ObjectNode document = documents.get(id);
        if (document == null) throw invalid("Reference names an unknown document");
        if (item.hasNonNull("checkKey") == item.hasNonNull("field"))
            throw invalid("Reference must name exactly one field or check key");
        if (item.hasNonNull("checkKey")) {
            String check = key(item, "checkKey");
            findCheck(document, check);
            return Target.check(id, check);
        }
        String field = choice(item, "field", Set.of("requiredness", "fulfillment", "instructions", "condition",
                "condition.questionKey", "condition.operator", "condition.value"));
        if (field.startsWith("condition") && !document.hasNonNull("condition"))
            throw invalid("Condition evidence requires a conditional document");
        return Target.field(id, field);
    }

    private static boolean references(ObjectNode evidence, Target ref, String stance) {
        if (evidence == null) return false;
        for (JsonNode support : evidence.path("supports")) {
            if (!support.path("documentKey").asText().equals(ref.documentKey()) ||
                    (stance != null && !support.path("stance").asText().equals(stance))) continue;
            if (ref.checkKey() != null && ref.checkKey().equals(support.path("checkKey").asText())) return true;
            String field = support.path("field").asText();
            if (ref.field() != null && ref.field().equals(field)) return true;
        }
        return false;
    }

    private static void validateOfficialUrl(String raw, String authorityWebsite) {
        try {
            URI url = URI.create(raw);
            URI expected = URI.create(authorityWebsite == null ? "" : authorityWebsite);
            String host = url.getHost(), authority = expected.getHost();
            if (!"https".equalsIgnoreCase(url.getScheme()) || host == null || authority == null ||
                    url.getRawUserInfo() != null || url.getPort() != -1 && url.getPort() != 443 ||
                    !host.matches("(?i)[a-z0-9-]+(?:\\.[a-z0-9-]+)+") || host.matches("[0-9.]+"))
                throw new IllegalArgumentException();
            host = host.toLowerCase(Locale.ROOT);
            authority = authority.toLowerCase(Locale.ROOT);
            if (authority.startsWith("www.")) authority = authority.substring(4);
            if (!host.equals(authority) && !host.endsWith("." + authority)) throw new IllegalArgumentException();
        } catch (IllegalArgumentException e) {
            throw invalid("Evidence URL must be HTTPS on the selected authority's official host");
        }
    }

    private ObjectNode sourceContent(ObjectNode source) {
        ObjectNode copy = source.deepCopy();
        for (String field : SECURITY_METADATA) copy.remove(field);
        return copy;
    }

    private JsonNode canonical(JsonNode value) {
        if (value.isObject()) {
            ObjectNode copy = json.createObjectNode();
            for (String key : new TreeSet<>(value.propertyNames())) copy.set(key, canonical(value.get(key)));
            return copy;
        }
        if (value.isArray()) {
            ArrayNode copy = json.createArrayNode();
            for (JsonNode entry : value) copy.add(canonical(entry));
            return copy;
        }
        return value;
    }

    private static ObjectNode object(JsonNode data, String what) {
        if (!(data instanceof ObjectNode node)) throw invalid(what + " must be an object");
        return node;
    }

    private static void only(ObjectNode object, Set<String> allowed) {
        if (!allowed.containsAll(object.propertyNames())) throw invalid("Unknown snapshot field");
    }

    private static ArrayNode array(JsonNode parent, String name, int max) {
        if (!(parent.path(name) instanceof ArrayNode array) || array.size() > max)
            throw invalid(name + " must be an array within the size limit");
        return array;
    }

    private static String string(JsonNode parent, String name, int max) {
        JsonNode field = parent.path(name);
        if (!field.isString() || field.asText().isBlank() || field.asText().length() > max)
            throw invalid("Missing or invalid " + name);
        return field.asText();
    }

    private static String choice(JsonNode parent, String name, Set<String> choices) {
        String value = string(parent, name, 80);
        if (!choices.contains(value)) throw invalid("Unrecognized " + name);
        return value;
    }

    private static String key(JsonNode parent, String name) {
        return validateKey(string(parent, name, 80));
    }

    private static String validateKey(String key) {
        if (!key.matches("[a-z0-9]+(?:-[a-z0-9]+)*")) throw invalid("Invalid canonical key");
        return key;
    }

    private static Set<String> keys(JsonNode parent, String name, int max) {
        Set<String> result = new HashSet<>();
        for (JsonNode key : array(parent, name, max))
            if (!key.isString() || key.asText().length() > 80 || !result.add(validateKey(key.asText())))
                throw invalid("Invalid or duplicate reference key");
        return result;
    }

    private static ApiException invalid(String message) {
        return new ApiException(HttpStatus.UNPROCESSABLE_CONTENT, message);
    }
}
