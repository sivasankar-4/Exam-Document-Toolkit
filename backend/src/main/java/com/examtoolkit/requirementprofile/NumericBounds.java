package com.examtoolkit.requirementprofile;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.node.ObjectNode;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.regex.Pattern;

/** The shared snapshot/public contract; no conversion is inferred from official free text. */
final class NumericBounds {
    private static final Map<String, Long> FILE_FACTORS = Map.of(
            "B", 1L, "kB", 1_000L, "MB", 1_000_000L, "KiB", 1_024L, "MiB", 1_048_576L);
    private static final Map<String, String> COUNT_UNITS = Map.of(
            "WIDTH_PX", "px", "HEIGHT_PX", "px", "DPI", "dpi", "PDF_PAGE_COUNT", "pages");
    private static final Set<String> KEYS = Set.of("unit", "min", "max", "minInclusive", "maxInclusive");
    private static final Pattern DECIMAL = Pattern.compile("[0-9]{1,16}(?:\\.[0-9]{1,9})?");
    private static final BigDecimal MAX = BigDecimal.valueOf(9_007_199_254_740_991L);
    private static final BigDecimal ONE = BigDecimal.ONE;

    private record Range(ObjectNode value, BigDecimal min, BigDecimal max) {}

    private NumericBounds() {}

    static Set<String> conflicts(JsonNode checks) {
        Map<String, Range> mandatory = new HashMap<>();
        Set<String> conflicts = new HashSet<>();
        for (JsonNode check : checks) {
            String field = check.path("field").asText();
            if (!supports(field) || !"MACHINE".equals(check.path("kind").asText())
                    || !"MANDATORY".equals(check.path("enforcement").asText())) continue;
            Range interval;
            try {
                interval = validated(field, check.get("value"), false);
            } catch (IllegalArgumentException e) {
                // Unconfirmed or malformed bounds are independently unresolved.
                continue;
            }
            Range prior = mandatory.get(field);
            if (prior != null) interval = new Range(interval.value(),
                    interval.min().max(prior.min()), interval.max().min(prior.max()));
            mandatory.put(field, interval);
            if (interval.min().compareTo(interval.max()) > 0) conflicts.add(field);
        }
        return conflicts;
    }

    static boolean supports(String field) {
        return "FILE_BYTES".equals(field) || COUNT_UNITS.containsKey(field);
    }

    static ObjectNode canonical(String field, JsonNode value, boolean allowLegacy) {
        return validated(field, value, allowLegacy).value();
    }

    private static Range validated(String field, JsonNode value, boolean allowLegacy) {
        if (!(value instanceof ObjectNode input) || !supports(field)) throw invalid();
        for (var property : input.properties()) {
            if (!KEYS.contains(property.getKey())) throw invalid();
        }
        boolean fileSize = "FILE_BYTES".equals(field);
        boolean legacy = !input.has("unit");
        long factor = 1;
        if (legacy) {
            if (!allowLegacy || "PDF_PAGE_COUNT".equals(field)) throw invalid();
        } else {
            JsonNode unit = input.path("unit");
            if (!unit.isString()) throw invalid();
            String name = unit.asText();
            if (fileSize) {
                Long multiplier = FILE_FACTORS.get(name);
                if (multiplier == null) throw invalid();
                factor = multiplier;
            } else if (!name.equals(COUNT_UNITS.get(field))) throw invalid();
        }

        ObjectNode result = input.deepCopy();
        BigDecimal min = null, max = null;
        for (String key : List.of("min", "max")) {
            JsonNode bound = input.path(key);
            JsonNode inclusivity = input.path(key + "Inclusive");
            if (bound.isMissingNode() || bound.isNull()) {
                if (!inclusivity.isMissingNode()) throw invalid();
                result.remove(key);
                continue;
            }
            if (!inclusivity.isBoolean()) throw invalid();
            BigDecimal amount;
            if (bound.isIntegralNumber() && bound.canConvertToLong()) {
                amount = BigDecimal.valueOf(bound.longValue());
            } else if (!legacy && bound.isString() && DECIMAL.matcher(bound.asText()).matches()) {
                amount = new BigDecimal(bound.asText());
            } else throw invalid();
            if (amount.signum() <= 0 || (!fileSize && amount.stripTrailingZeros().scale() > 0)) throw invalid();
            BigDecimal base = amount.multiply(BigDecimal.valueOf(factor));
            if (base.compareTo(MAX) > 0) throw invalid();
            if (key.equals("min")) min = inclusivity.asBoolean()
                    ? base.setScale(0, RoundingMode.CEILING) : base.setScale(0, RoundingMode.FLOOR).add(ONE);
            else max = inclusivity.asBoolean()
                    ? base.setScale(0, RoundingMode.FLOOR) : base.setScale(0, RoundingMode.CEILING).subtract(ONE);
        }
        if (min == null && max == null) throw invalid();
        min = min == null ? ONE : min;
        max = max == null ? MAX : max;
        if (min.compareTo(max) > 0) throw invalid();
        return new Range(result, min, max);
    }

    private static IllegalArgumentException invalid() {
        return new IllegalArgumentException("Numeric bounds require a supported exact unit and a nonempty safe range");
    }
}
