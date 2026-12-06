package com.examtoolkit.requirementprofile;

import com.examtoolkit.common.ApiException;
import org.junit.jupiter.api.Test;

import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Set;

import static org.junit.jupiter.api.Assertions.*;

class JeeSessionOneSnapshotTest {
    @Test
    void offlineDraftFitsModelBAndKeepsMandatorySizeChecksUnresolved() throws Exception {
        var snapshots = new ProfileSnapshots();
        var file = Path.of("..", "docs", "jee-main-2027-session-1.draft.json");
        var draft = snapshots.read(Files.readString(file));
        var scope = new ProfileSnapshots.Scope("jee-main", "2027", "session-1", "online-application");
        var prepared = snapshots.prepare(draft, null, scope, 1, 1, 1, "https://www.nta.gov.in/");
        var canonical = snapshots.read(prepared.json());
        assertEquals(8, canonical.path("rules").size());
        int uploads = 0, conditionalUploads = 0, portal = 0, class10Slots = 0;
        for (var row : canonical.path("rules")) {
            if (row.path("fulfillment").asText().equals("OFFICIAL_PORTAL")) {
                portal++;
                for (var check : row.path("checks")) assertEquals("PORTAL", check.path("kind").asText());
                continue;
            }
            uploads++;
            if (row.path("documentKey").asText().equals("class10-evidence")) class10Slots++;
            if (row.path("requiredness").asText().equals("CONDITIONAL")) {
                conditionalUploads++;
                assertTrue(row.at("/condition/value").asBoolean());
            }
            var format = row.at("/checks/0");
            assertEquals("FORMAT", format.path("field").asText());
            assertEquals(1, format.path("value").size());
            var size = row.at("/checks/1");
            assertEquals("FILE_BYTES", size.path("field").asText());
            assertEquals("UNRESOLVED", size.path("kind").asText());
            assertEquals("MANDATORY", size.path("enforcement").asText());
            assertTrue(size.path("value").isNull());
            assertTrue(size.path("sourceValueText").asText().endsWith(" kB"));
        }
        assertEquals(6, uploads);
        assertEquals(3, conditionalUploads);
        assertEquals(1, class10Slots);
        assertEquals(2, portal);
        assertThrows(ApiException.class, () -> snapshots.limitationsForApproval(prepared.json(), Set.of()));
        assertEquals("[\"jee-size-semantics\"]",
                snapshots.limitationsForApproval(prepared.json(), Set.of("jee-size-semantics")));
    }
}
