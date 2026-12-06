package com.examtoolkit;

import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.TestInstance;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.dao.DataAccessResourceFailureException;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.ConnectionCallback;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoSpyBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;
import tools.jackson.databind.node.ObjectNode;

import java.net.URI;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.doThrow;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;

@SpringBootTest
@AutoConfigureMockMvc
@TestInstance(TestInstance.Lifecycle.PER_CLASS)
@EnabledIfEnvironmentVariable(named="MB_HTTP_URL",matches="jdbc:mysql://127\\.0\\.0\\.1:[0-9]+/modelb_it_[a-z0-9]+(?:\\?.*)?")
class ModelBPublicMySqlTest {
    private static final String PUBLIC="/api/public";
    private static final String ADMIN_API="/api/admin/model-b";
    private static final JsonMapper JSON=JsonMapper.builder().build();
    private static final String PREFIX="public-test-"+UUID.randomUUID().toString().substring(0,8);
    private static final String ELIGIBLE=PREFIX+"-eligible", UNVERIFIED=PREFIX+"-unverified",
        UNSUPPORTED=PREFIX+"-unsupported", HIDDEN=PREFIX+"-hidden";
    private static final String ADMIN="mb-admin", EDITOR="mb-editor", REVIEWER="mb-editor2";

    @Autowired MockMvc mvc;
    @MockitoSpyBean JdbcTemplate db;

    private JsonNode eligible, hidden, unsupported, unverifiedDraft, secondDraft;
    private long authority, category;

    @DynamicPropertySource
    static void fixture(DynamicPropertyRegistry registry) {
        String url=System.getenv("MB_HTTP_URL");
        URI uri=URI.create(url.substring("jdbc:".length()));
        if(uri.getPort()==3306 || uri.getPort()<1024 || !uri.getHost().equals("127.0.0.1")
            || !uri.getPath().matches("/modelb_it_[a-z0-9]+")) {
            throw new IllegalArgumentException("Use only the isolated Model B fixture");
        }
        registry.add("spring.datasource.url",()->url);
        registry.add("spring.datasource.username",()->System.getenv("MB_HTTP_USER"));
        registry.add("spring.datasource.password",()->System.getenv("MB_HTTP_PASSWORD"));
        registry.add("spring.flyway.enabled",()->false);
        registry.add("app.model-b.enabled",()->true);
        registry.add("app.model-b.public-enabled",()->true);
        registry.add("app.model-b.public-exams",()->String.join(",", ELIGIBLE, UNVERIFIED));
        registry.add("app.model-b.unsupported-exams",()->UNSUPPORTED);
        registry.add("app.model-b.schema",()->uri.getPath().substring(1));
        registry.add("app.model-b.runtime-account",()->System.getenv("MB_HTTP_ACCOUNT"));
    }

    @BeforeAll
    void createSyntheticFixturesThroughAdminWorkflow() throws Exception {
        authority=db.queryForObject("SELECT id FROM exam_authority WHERE name='Model B Fixture Authority'",Long.class);
        category=db.queryForObject("SELECT id FROM exam_category WHERE slug='jee'",Long.class);
        long eligibleCatalog=catalog(ELIGIBLE);
        eligible=publish(profile(eligibleCatalog,"2027","session-3","application"));
        secondDraft=profile(eligibleCatalog,"2028","none","document-review");
        hidden=publish(profile(catalog(HIDDEN),"2027","none","application"));
        unsupported=publish(profile(catalog(UNSUPPORTED),"2027","none","application"));
        unverifiedDraft=profile(catalog(UNVERIFIED),"2027","none","application");
    }

    @Test
    void categoriesAndEligibleCatalogArePublicButHiddenAndAdminDataAreNot() throws Exception {
        var categories=read("/exam-categories",200);
        assertThat(values(categories,"slug")).containsExactly("ssc","upsc","banking","railways","neet","jee",
            "state-psc","other-government-exams","other-entrance-exams");
        assertThat(categories.get(5).path("label").asText()).isEqualTo("JEE");

        var exams=read("/exam-categories/jee/exams",200);
        assertThat(values(exams,"slug")).containsExactlyInAnyOrder(ELIGIBLE, UNVERIFIED, UNSUPPORTED);
        assertThat(bySlug(exams,ELIGIBLE).path("availability").asText()).isEqualTo("VERIFIED_SUPPORTED");
        assertThat(bySlug(exams,UNVERIFIED).path("availability").asText()).isEqualTo("NOT_YET_VERIFIED");
        assertThat(bySlug(exams,UNSUPPORTED).path("availability").asText()).isEqualTo("NOT_SUPPORTED");
        assertThat(read("/exam-categories/neet/exams",200).size()).isZero();
        read("/exam-categories/unknown/exams",404);
        read("/exam-catalog/"+HIDDEN+"/requirements",404);
        assertThat(read("/exam-catalog/"+UNSUPPORTED+"/requirements",200).path("scopes").size()).isZero();
        assertThat(read("/exam-catalog/"+UNVERIFIED+"/requirements",200).path("scopes").size()).isZero();
        read("/requirement-profiles/"+id(hidden)+"/active",404);
        read("/requirement-profiles/"+id(unsupported)+"/active",404);
        assertThat(mvc.perform(get(ADMIN_API+"/profiles/"+id(eligible))).andReturn().getResponse().getStatus()).isEqualTo(401);
        var methodNotAllowed=mvc.perform(post(PUBLIC+"/exam-categories")).andReturn().getResponse();
        assertThat(methodNotAllowed.getStatus()).isEqualTo(405);
        assertThat(methodNotAllowed.getHeader("Allow")).contains("GET").doesNotContain("POST");
        assertThat(methodNotAllowed.getHeader("Cache-Control")).contains("no-store");
    }

    @Test
    void activeProfileKeepsExactScopeAndProjectsOnlyApplicantSafeFields() throws Exception {
        var listing=read("/exam-catalog/"+ELIGIBLE+"/requirements",200);
        assertThat(listing.path("scopes").size()).isEqualTo(1);
        var scoped=listing.path("scopes").get(0);
        assertThat(scoped.get("profileId").isString()).isTrue();
        assertThat(scoped.get("versionId").isString()).isTrue();
        assertThat(scoped.path("profileId").asText()).isEqualTo(id(eligible));
        assertThat(scoped.path("versionId").asText()).isEqualTo(active(eligible));
        assertThat(scoped.path("scope")).isEqualTo(scope(ELIGIBLE,"2027","session-3","application"));
        read("/requirement-profiles/"+id(secondDraft)+"/active",404);
        read("/requirement-profiles/"+id(unverifiedDraft)+"/active",404);

        var result=read("/requirement-profiles/"+id(eligible)+"/active",200);
        assertThat(result.path("profileId").asText()).isEqualTo(id(eligible));
        assertThat(result.path("versionId").asText()).isEqualTo(active(eligible));
        assertThat(result.path("scope")).isEqualTo(scoped.path("scope"));
        assertThat(result.path("rules").get(0).path("documentKey").asText()).isEqualTo("photo");
        assertThat(result.path("rules").get(0).path("preparationMethod").asText()).isEqualTo("PHOTO");
        assertThat(result.path("rules").get(0).path("checks").get(0).path("kind").asText()).isEqualTo("UNRESOLVED");
        var source=result.path("sources").get(0);
        assertThat(source.path("url").asText()).isEqualTo("https://fixture.gov.in/notice.pdf");
        assertThat(source.path("locator").asText()).isEqualTo("p. 2");
        assertThat(result.path("limitations").get(0).path("publicExplanation").asText())
            .isEqualTo("Check the official instructions for the maximum file size.");
        assertThat(result.toString()).doesNotContain("INTERNAL EXCERPT", "INTERNAL RATIONALE", "checkedByAdminId",
            "privateRationale", "reviewerLabel", "reviewerId", "reviewer_id", "asset-draft");
    }

    @Test
    void mysqlRoundTripPreservesExactBoundsAndDowngradesMissingUnit() throws Exception {
        var result=read("/requirement-profiles/"+id(eligible)+"/active",200);
        var checks=result.at("/rules/0/checks");
        var explicit=checks.get(1);
        assertThat(explicit.path("kind").asText()).isEqualTo("MACHINE");
        assertThat(explicit.get("sourceValueText").asText()).isEqualTo("Less than 1.0245 kB (decimal)");
        assertThat(explicit.get("value")).isEqualTo(JSON.readTree("""
            {"unit":"kB","max":"1.0245","maxInclusive":false}
            """));
        var legacy=checks.get(2);
        assertThat(legacy.path("kind").asText()).isEqualTo("UNRESOLVED");
        assertThat(legacy.path("value").isNull()).isTrue();
        assertThat(legacy.path("sourceValueText").asText()).isEqualTo("Up to 2 KB; basis unspecified");
        assertThat(checks.get(3).path("field").asText()).isEqualTo("PDF_PAGE_COUNT");
        assertThat(checks.get(3).get("value")).isEqualTo(JSON.readTree("""
            {"unit":"pages","min":1,"minInclusive":true,"max":2,"maxInclusive":true}
            """));
        String stored=db.queryForObject("""
            SELECT r.snapshot FROM rp_revision r JOIN rp_version v
              ON r.profile_id=v.profile_id AND r.revision_no=v.revision_no
            WHERE v.id=?
            """,String.class,Long.parseLong(active(eligible)));
        assertThat(JSON.readTree(stored).at("/rules/0/checks/2/value/max").asLong()).isEqualTo(2048L);
        assertThat(JSON.readTree(stored).at("/rules/0/checks/2/kind").asText()).isEqualTo("MACHINE");
    }

    @Test
    void statusUsesFreshNoStoreReadsAndRejectsUnknownForeignOrMalformedIds() throws Exception {
        String id=id(eligible), version=active(eligible), path=statusPath(id,version);
        long versions=db.queryForObject("SELECT COUNT(*) FROM rp_version WHERE profile_id=?",Long.class,Long.parseLong(id));
        long events=db.queryForObject("SELECT COUNT(*) FROM rp_event WHERE profile_id=?",Long.class,Long.parseLong(id));
        var first=read(path,200);
        assertThat(first.path("status").asText()).isEqualTo("ACTIVE_UNCHANGED");
        assertThat(first.path("profileId").asText()).isEqualTo(id);
        assertThat(first.path("requestedVersionId").asText()).isEqualTo(version);
        assertThat(first.path("currentActiveVersionId").asText()).isEqualTo(version);
        assertThat(first.path("scope")).isEqualTo(scope(ELIGIBLE,"2027","session-3","application"));
        var next=read(path,200);
        assertThat(Instant.parse(next.path("checkedAt").asText())).isAfter(Instant.parse(first.path("checkedAt").asText()));
        assertThat(first.toString()).doesNotContain("rules", "sources", "reason", "INTERNAL");

        for (String bad : List.of("not-numeric","0","9223372036854775808")) {
            assertUnknown(read(statusPath(id,bad),400),id,null);
        }
        assertUnknown(read(statusPath(id,"9223372036854775807"),404),id,"9223372036854775807");
        assertUnknown(read(statusPath(id(secondDraft),version),404),id(secondDraft),version);
        assertUnknown(read(statusPath(id(hidden),active(hidden)),404),id(hidden),active(hidden));
        assertUnknown(read(statusPath(id(unsupported),active(unsupported)),404),id(unsupported),active(unsupported));
        assertThat(db.queryForObject("SELECT COUNT(*) FROM rp_version WHERE profile_id=?",Long.class,Long.parseLong(id))).isEqualTo(versions);
        assertThat(db.queryForObject("SELECT COUNT(*) FROM rp_event WHERE profile_id=?",Long.class,Long.parseLong(id))).isEqualTo(events);
    }

    @Test
    void statusTransitionsFromActiveToReplacedAndWithdrawnWithoutLeakingHistory() throws Exception {
        // Use a fresh scope on the eligible catalog, so other tests see their fixture unchanged.
        long catalog=db.queryForObject("SELECT id FROM exam_catalog_entry WHERE slug=?",Long.class,ELIGIBLE);
        var first=publish(profile(catalog,"2029","none","application"));
        String profileId=id(first), v1=active(first);
        String pinned=statusPath(profileId,v1);
        assertThat(read(pinned,200).path("status").asText()).isEqualTo("ACTIVE_UNCHANGED");
        var fork=action(first,"fork",EDITOR,JSON.createObjectNode()
            .put("expectedToken",first.path("lockToken").asLong()).put("sourceVersionId",Long.parseLong(v1)),200);
        var second=publish(fork);
        String v2=active(second);
        var replaced=read(pinned,200);
        assertThat(replaced.path("status").asText()).isEqualTo("REPLACED");
        assertThat(replaced.path("currentActiveVersionId").asText()).isEqualTo(v2);
        assertThat(read("/requirement-profiles/"+profileId+"/active",200).path("versionId").asText()).isEqualTo(v2);
        var withdrawal=release(second).put("reason","INTERNAL REASON");
        action(second,"withdraw",ADMIN,withdrawal,200);
        for (String pinnedVersion : List.of(v1,v2)) {
            var withdrawn=read(statusPath(profileId,pinnedVersion),200);
            assertThat(withdrawn.path("status").asText()).isEqualTo("WITHDRAWN");
            assertThat(withdrawn.get("currentActiveVersionId").isNull()).isTrue();
            assertThat(withdrawn.path("scope")).isEqualTo(scope(ELIGIBLE,"2029","none","application"));
            assertThat(withdrawn.toString()).doesNotContain("INTERNAL REASON", "rules", "sources");
        }
        read("/requirement-profiles/"+profileId+"/active",404);
    }

    @Test
    void unavailableAuthoritativeDatabaseReturnsUnknownWithoutUsingAPreviousConfirmation() throws Exception {
        String id=id(eligible), version=active(eligible), path=statusPath(id,version);
        assertThat(read(path,200).path("status").asText()).isEqualTo("ACTIVE_UNCHANGED");
        doThrow(new DataAccessResourceFailureException("INTERNAL database outage"))
            .when(db).execute(org.mockito.ArgumentMatchers.<ConnectionCallback<Boolean>>any());
        assertUnknown(read(path,503),id,version);
    }

    private long catalog(String slug) throws Exception {
        var body=JSON.createObjectNode().put("slug",slug).put("displayName","Synthetic "+slug)
            .put("authorityId",authority).put("categoryId",category);
        return admin(post(ADMIN_API+"/catalog"),EDITOR,body,201).path("id").asLong();
    }

    private JsonNode profile(long catalog,String cycle,String session,String stage) throws Exception {
        var body=JSON.createObjectNode().put("catalogEntryId",catalog).put("cycleKey",cycle)
            .put("sessionKey",session).put("stageKey",stage);
        body.set("snapshot",snapshot());
        return admin(post(ADMIN_API+"/profiles"),EDITOR,body,201);
    }

    private JsonNode publish(JsonNode draft) throws Exception {
        var submitted=action(draft,"submit",EDITOR,expected(draft),200);
        var review=expected(submitted);
        review.putArray("limitations").add("unknown-size");
        var approved=action(submitted,"approve",REVIEWER,review,200);
        return action(approved,"activate",ADMIN,release(approved),201);
    }

    private JsonNode action(JsonNode profile,String suffix,String who,JsonNode body,int code) throws Exception {
        return admin(post(ADMIN_API+"/profiles/"+id(profile)+"/"+suffix),who,body,code);
    }

    private JsonNode admin(MockHttpServletRequestBuilder request,String who,JsonNode body,int code) throws Exception {
        var response=mvc.perform(request.with(user(who).roles(who.equals(ADMIN)?"ADMIN":"EDITOR"))
            .contentType(MediaType.APPLICATION_JSON).content(body.toString())).andReturn().getResponse();
        assertThat(response.getStatus()).as(response.getContentAsString()).isEqualTo(code);
        return JSON.readTree(response.getContentAsString());
    }

    private JsonNode read(String path,int code) throws Exception {
        var response=mvc.perform(get(PUBLIC+path).header("If-None-Match","*")).andReturn().getResponse();
        assertThat(response.getStatus()).as(response.getContentAsString()).isEqualTo(code);
        assertThat(response.getHeader("Cache-Control")).contains("no-store");
        assertThat(response.getHeader("ETag")).isNull();
        return JSON.readTree(response.getContentAsString());
    }

    private static void assertUnknown(JsonNode value,String id,String version) {
        assertThat(value.path("status").asText()).isEqualTo("STATUS_UNKNOWN");
        assertThat(value.has("profileId")).isTrue();
        assertThat(value.has("requestedVersionId")).isTrue();
        if(id==null) assertThat(value.get("profileId").isNull()).isTrue();
        else assertThat(value.path("profileId").asText()).isEqualTo(id);
        if(version==null) assertThat(value.get("requestedVersionId").isNull()).isTrue();
        else assertThat(value.path("requestedVersionId").asText()).isEqualTo(version);
        for(String key:List.of("checkedAt","currentActiveVersionId","scope")) {
            assertThat(value.get(key).isNull()).as(key).isTrue();
        }
        assertThat(value.toString()).doesNotContain("INTERNAL", "rules", "sources");
    }

    private static List<String> values(JsonNode list,String field) {
        var items=new ArrayList<String>();
        list.forEach(n->items.add(n.path(field).asText()));
        return items;
    }
    private static JsonNode bySlug(JsonNode list,String slug) {
        for(var n:list) if(n.path("slug").asText().equals(slug)) return n;
        throw new AssertionError("Missing public exam "+slug);
    }
    private static ObjectNode scope(String exam,String cycle,String session,String stage) {
        return JSON.createObjectNode().put("examSlug",exam).put("cycleKey",cycle)
            .put("sessionKey",session).put("stageKey",stage);
    }
    private static String statusPath(String profile,String version) {
        return "/requirement-profiles/"+profile+"/versions/"+version+"/status";
    }
    private static String id(JsonNode p) {return p.path("id").asText();}
    private static String active(JsonNode p) {return p.path("activeVersionId").asText();}
    private static ObjectNode expected(JsonNode p) {
        var b=JSON.createObjectNode().put("expectedToken",p.path("lockToken").asLong());
        if(p.hasNonNull("workingRevision")) b.put("expectedRevision",p.path("workingRevision").asLong());
        return b;
    }
    private static ObjectNode release(JsonNode p) {
        var body=expected(p);
        if(p.hasNonNull("activeVersionId")) body.put("expectedActiveVersionId",p.path("activeVersionId").asLong());
        else body.putNull("expectedActiveVersionId");
        return body;
    }

    private static JsonNode snapshot() {
        return JSON.readTree("""
            {"rules":[{"documentKey":"photo","label":"Photo","requiredness":"REQUIRED","fulfillment":"TOOLKIT",
                "instructions":"Prepare a photo","condition":null,"checks":[{"checkKey":"maximum-size","kind":"UNRESOLVED",
                  "field":"FILE_BYTES","enforcement":"MANDATORY","value":null,"evidenceKeys":[]},
                  {"checkKey":"exact-size","kind":"MACHINE","field":"FILE_BYTES","enforcement":"MANDATORY",
                   "value":{"unit":"kB","min":null,"max":"1.0245","maxInclusive":false},
                   "sourceValueText":"Less than 1.0245 kB (decimal)","evidenceKeys":["source-1"]},
                  {"checkKey":"old-size","kind":"MACHINE","field":"FILE_BYTES","enforcement":"PREFERRED",
                   "value":{"max":2048,"maxInclusive":true},"sourceValueText":"Up to 2 KB; basis unspecified","evidenceKeys":["source-1"]},
                  {"checkKey":"pages","kind":"MACHINE","field":"PDF_PAGE_COUNT","enforcement":"PREFERRED",
                   "value":{"unit":"pages","min":1,"minInclusive":true,"max":2,"maxInclusive":true},
                   "sourceValueText":"1 to 2 pages","evidenceKeys":["source-1"]}]}],
             "evidence":[{"key":"source-1","url":"https://fixture.gov.in/notice.pdf","title":"Synthetic notice",
                "editionOrCorrigendum":"Fixture edition","publicationDate":null,"locator":"p. 2","excerpt":"INTERNAL EXCERPT",
                "supports":[{"documentKey":"photo","field":"requiredness","stance":"SUPPORTS"},
                    {"documentKey":"photo","field":"fulfillment","stance":"SUPPORTS"},
                    {"documentKey":"photo","field":"instructions","stance":"SUPPORTS"},
                    {"documentKey":"photo","checkKey":"exact-size","stance":"SUPPORTS"},
                    {"documentKey":"photo","checkKey":"old-size","stance":"SUPPORTS"},
                    {"documentKey":"photo","checkKey":"pages","stance":"SUPPORTS"}]}],
              "issues":[{"issueKey":"unknown-size","category":"MISSING_EVIDENCE","disposition":"DISCLOSE_UNRESOLVED",
                "privateRationale":"INTERNAL RATIONALE","publicExplanation":"Check the official instructions for the maximum file size.",
                "affected":[{"documentKey":"photo","checkKey":"maximum-size"}],"evidenceKeys":[]}]}
            """);
    }
}
