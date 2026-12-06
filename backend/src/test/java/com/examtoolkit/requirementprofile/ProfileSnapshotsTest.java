package com.examtoolkit.requirementprofile;

import com.examtoolkit.common.ApiException;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.node.ArrayNode;
import tools.jackson.databind.node.ObjectNode;

import java.util.Set;

import static org.junit.jupiter.api.Assertions.*;

class ProfileSnapshotsTest {
    private static final ProfileSnapshots.Scope SCOPE =
            new ProfileSnapshots.Scope("synthetic-exam", "2027", "none", "application");
    private static final String SITE = "https://www.example.gov.in";
    private final ProfileSnapshots snapshots = new ProfileSnapshots();

    private ObjectNode draft() {
        return (ObjectNode) snapshots.read("""
                {
                  "rules": [{"documentKey":"photo","label":"Photo","requiredness":"REQUIRED",
                    "fulfillment":"TOOLKIT","instructions":"Upload a photo","condition":null,
                    "checks":[{"checkKey":"size","kind":"MACHINE","field":"FILE_BYTES",
                      "enforcement":"MANDATORY","value":{"min":1000,"minInclusive":true},
                      "sourceValueText":"at least 1000 bytes","evidenceKeys":["source"]}]}],
                  "evidence":[{"key":"source","url":"https://www.example.gov.in/notice.pdf","title":"Fixture bulletin",
                    "editionOrCorrigendum":"2027","locator":"p. 2","excerpt":"Upload a photo of at least 1000 bytes",
                    "supports":[{"documentKey":"photo","field":"requiredness","stance":"SUPPORTS"},
                      {"documentKey":"photo","field":"fulfillment","stance":"SUPPORTS"},
                      {"documentKey":"photo","field":"instructions","stance":"SUPPORTS"},
                      {"documentKey":"photo","checkKey":"size","stance":"SUPPORTS"}]}],
                  "issues":[]
                }
                """);
    }

    @Test
    void putsDraftInExactScopeAndPreservesPriorEvidenceOnFork() {
        var rev1 = snapshots.prepare(draft(), null, SCOPE, 31, 1, 7, SITE);
        var read = snapshots.read(rev1.json());
        assertEquals("31", read.at("/evidence/0/profileId").asText());
        assertEquals("7", read.at("/evidence/0/checkedByAdminId").asText());
        assertEquals("synthetic-exam", read.at("/scope/examSlug").asText());
        var noOp = snapshots.prepare(read, rev1.json(), SCOPE, 31, 1, 8, SITE);
        assertArrayEquals(rev1.hash(), noOp.hash());
        var fork = snapshots.prepare(read, rev1.json(), SCOPE, 31, 2, 8, SITE);
        assertEquals("2", snapshots.read(fork.json()).at("/evidence/0/revisionNo").asText());
        assertEquals(read.at("/evidence/0/checkedAt"),
                snapshots.read(fork.json()).at("/evidence/0/checkedAt"));
        assertEquals("7", snapshots.read(fork.json()).at("/evidence/0/checkedByAdminId").asText());
        assertEquals("[]", snapshots.limitationsForApproval(fork.json(), Set.of()));
    }

    @Test
    void rejectsForeignEvidenceAndMisleadingNumericCitations() {
        ObjectNode request = draft();
        ((ObjectNode) request.at("/evidence/0")).put("profileId", "32");
        assertThrows(ApiException.class, () -> snapshots.prepare(request, null, SCOPE, 31, 1, 7, SITE));
        ((ObjectNode) request.at("/evidence/0")).remove("profileId");
        ((ObjectNode) request.at("/evidence/0")).put("revisionNo", "9");
        assertThrows(ApiException.class, () -> snapshots.prepare(request, null, SCOPE, 31, 1, 7, SITE));
        ((ObjectNode) request.at("/evidence/0")).remove("revisionNo");
        ((ArrayNode) request.at("/evidence/0/supports")).remove(3);
        assertThrows(ApiException.class, () -> snapshots.prepare(request, null, SCOPE, 31, 1, 7, SITE));
    }

    @Test
    void rejectsOffAuthorityUrlsAndPortalFileChecks() {
        ObjectNode request = draft();
        ((ObjectNode) request.at("/evidence/0")).put("url", "https://www.example.gov.in.other.test/notice");
        assertThrows(ApiException.class, () -> snapshots.prepare(request, null, SCOPE, 31, 1, 7, SITE));
        ObjectNode portal = draft();
        ((ObjectNode) portal.at("/rules/0")).put("fulfillment", "OFFICIAL_PORTAL");
        assertThrows(ApiException.class, () -> snapshots.prepare(portal, null, SCOPE, 31, 1, 7, SITE));
    }

    @Test
    void allowsOnlyExplicitlyAcknowledgedLocalizedUncertainty() {
        ObjectNode request = draft();
        ((ObjectNode) request.at("/rules/0/checks/0")).put("kind", "UNRESOLVED").putNull("value");
        ((ArrayNode) request.path("issues")).add(snapshots.read("""
                {"issueKey":"size-unknown","affected":[{"documentKey":"photo","checkKey":"size"}],
                 "evidenceKeys":["source"],"category":"AMBIGUOUS_CONSTRAINT",
                 "disposition":"DISCLOSE_UNRESOLVED","privateRationale":"Unit unclear",
                 "publicExplanation":"Check the official size instructions."}
                """));
        var unresolved = snapshots.prepare(request, null, SCOPE, 31, 1, 7, SITE);
        assertThrows(ApiException.class, () -> snapshots.limitationsForApproval(unresolved.json(), Set.of()));
        assertEquals("[\"size-unknown\"]", snapshots.limitationsForApproval(unresolved.json(), Set.of("size-unknown")));
        ((ObjectNode) request.at("/issues/0")).put("category", "SCOPE_CONFLICT");
        var bad = snapshots.prepare(request, null, SCOPE, 31, 1, 7, SITE);
        assertThrows(ApiException.class, () -> snapshots.limitationsForApproval(bad.json(), Set.of("size-unknown")));
    }

    @Test
    void exactNumericUnitsPreserveWordingAndStripOnlyAbsentEndpoints() {
        ObjectNode request = draft();
        ObjectNode check = (ObjectNode) request.at("/rules/0/checks/0");
        check.put("sourceValueText", "at most 1.0245 kB (decimal)");
        check.set("value", snapshots.read("""
                {"unit":"kB","min":null,"max":"1.0245","maxInclusive":true}
                """));
        var saved = snapshots.read(snapshots.prepare(request, null, SCOPE, 31, 1, 7, SITE).json());
        assertEquals("at most 1.0245 kB (decimal)", saved.at("/rules/0/checks/0/sourceValueText").asText());
        assertEquals(snapshots.read("""
                {"unit":"kB","max":"1.0245","maxInclusive":true}
                """), saved.at("/rules/0/checks/0/value"));
        ObjectNode historical = NumericBounds.canonical("FILE_BYTES", check.get("value"), false);
        assertFalse(historical.has("min"));
        assertTrue(check.get("value").has("min")); // public normalization never mutates stored input
        for (String field : Set.of("WIDTH_PX", "HEIGHT_PX", "DPI", "PDF_PAGE_COUNT")) {
            String unit = field.equals("PDF_PAGE_COUNT") ? "pages" : field.equals("DPI") ? "dpi" : "px";
            check.put("field", field);
            check.set("value", snapshots.read("{\"unit\":\"" + unit + "\",\"min\":\"2.0\",\"minInclusive\":true}"));
            assertDoesNotThrow(() -> snapshots.prepare(request, null, SCOPE, 31, 1, 7, SITE));
        }
    }

    @Test
    void refusesAmbiguousUnitsMissingValuesAndIntervalsWithNoIntegerMeasurement() {
        ObjectNode request = draft();
        ObjectNode check = (ObjectNode) request.at("/rules/0/checks/0");
        for (String invalid : Set.of(
                "{\"unit\":\"KB\",\"max\":2,\"maxInclusive\":true}",
                "{\"unit\":\"px\",\"max\":2,\"maxInclusive\":true}",
                "{\"unit\":\"B\",\"max\":null,\"maxInclusive\":true}",
                "{\"unit\":\"B\",\"max\":null}",
                "{\"unit\":\"kB\",\"max\":9007199254740991,\"maxInclusive\":true}",
                "{\"unit\":\"B\",\"min\":1.2,\"minInclusive\":true}",
                "{\"unit\":\"B\",\"min\":\"1e3\",\"minInclusive\":true}",
                "{\"unit\":\"B\",\"min\":1,\"minInclusive\":false,\"max\":2,\"maxInclusive\":false}",
                "{\"unit\":\"kB\",\"min\":\"1.0001\",\"minInclusive\":true,\"max\":\"1.0009\",\"maxInclusive\":true}")) {
            check.set("value", snapshots.read(invalid));
            assertThrows(ApiException.class, () -> snapshots.prepare(request, null, SCOPE, 31, 1, 7, SITE), invalid);
        }
        check.put("field", "PDF_PAGE_COUNT");
        check.set("value", snapshots.read("{\"unit\":\"pages\",\"max\":\"2.5\",\"maxInclusive\":true}"));
        assertThrows(ApiException.class, () -> snapshots.prepare(request, null, SCOPE, 31, 1, 7, SITE));
        assertThrows(IllegalArgumentException.class, () -> NumericBounds.canonical("FILE_BYTES",
                snapshots.read("{\"min\":1000,\"minInclusive\":true}"), false));
    }

    @Test
    void rejectsNumericCitationsMarkedConflictingAndContradictoryMandatoryRanges() {
        ObjectNode request = draft();
        ObjectNode check = (ObjectNode) request.at("/rules/0/checks/0");
        check.set("value", snapshots.read("{\"unit\":\"kB\",\"min\":2,\"minInclusive\":true}"));
        var checks = (ArrayNode) request.at("/rules/0/checks");
        ObjectNode extra = check.deepCopy().put("checkKey", "other-size");
        extra.set("value", snapshots.read("{\"unit\":\"KiB\",\"max\":1,\"maxInclusive\":true}"));
        checks.add(extra);
        ((ArrayNode) request.at("/evidence/0/supports")).add(snapshots.read("""
                {"documentKey":"photo","checkKey":"other-size","stance":"SUPPORTS"}
                """));
        assertThrows(ApiException.class, () -> snapshots.prepare(request, null, SCOPE, 31, 1, 7, SITE));
        extra.put("enforcement", "PREFERRED");
        var ready = snapshots.prepare(request, null, SCOPE, 31, 1, 7, SITE);
        assertEquals("[]", snapshots.limitationsForApproval(ready.json(), Set.of()));
        ((ObjectNode) request.at("/evidence/0/supports/3")).put("stance", "CONFLICTS");
        var conflicted = snapshots.prepare(request, null, SCOPE, 31, 1, 7, SITE);
        assertThrows(ApiException.class, () -> snapshots.limitationsForApproval(conflicted.json(), Set.of()));
    }
}
