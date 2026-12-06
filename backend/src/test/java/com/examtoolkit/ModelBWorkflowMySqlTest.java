package com.examtoolkit;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

import java.net.URI;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.CyclicBarrier;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;

@SpringBootTest
@AutoConfigureMockMvc
@EnabledIfEnvironmentVariable(named="MB_HTTP_URL",matches="jdbc:mysql://127\\.0\\.0\\.1:[0-9]+/modelb_it_[a-z0-9]+(?:\\?.*)?")
class ModelBWorkflowMySqlTest {
    private static final String BASE="/api/admin/model-b";
    private static final JsonMapper JSON=JsonMapper.builder().build();
    private static final String ADMIN="mb-admin", EDITOR="mb-editor", SECOND="mb-editor2";

    @Autowired MockMvc mvc;
    @org.springframework.test.context.bean.override.mockito.MockitoSpyBean JdbcTemplate db;

    @DynamicPropertySource
    static void config(DynamicPropertyRegistry registry) {
        String url=System.getenv("MB_HTTP_URL");
        URI uri=URI.create(url.substring("jdbc:".length()));
        if(uri.getPort()==3306 || uri.getPort()<1024 || !uri.getHost().equals("127.0.0.1")
            || !uri.getPath().matches("/modelb_it_[a-z0-9]+")) throw new IllegalArgumentException("Use only the isolated Model B fixture");
        registry.add("spring.datasource.url",()->url);
        registry.add("spring.datasource.username",()->System.getenv("MB_HTTP_USER"));
        registry.add("spring.datasource.password",()->System.getenv("MB_HTTP_PASSWORD"));
        registry.add("spring.flyway.enabled",()->false);
        registry.add("app.model-b.enabled",()->true);
        registry.add("app.model-b.schema",()->uri.getPath().substring(1));
        registry.add("app.model-b.runtime-account",()->System.getenv("MB_HTTP_ACCOUNT"));
    }

    @Test
    void independentApprovalAndLegacySafety() throws Exception {
        response(get(BASE+"/catalog"),null,null,401);
        response(get(BASE+"/catalog"),"applicant",null,403);
        assertThat(response(get(BASE+"/catalog"),ADMIN,null,200).path("categories").size()).isEqualTo(9);
        var p=first(EDITOR);
        assertThat(p.path("state").asText()).isEqualTo("DRAFT");
        var submitted=command(p,"submit",EDITOR,expected(p),200);
        command(submitted,"approve",EDITOR,expected(submitted),403);
        var approved=command(submitted,"approve",SECOND,expected(submitted),200);
        command(approved,"activate",SECOND,release(approved,null,null),403);
        var v1=command(approved,"activate",ADMIN,release(approved,null,null),201);
        long published=v1.path("activeVersionId").asLong();
        assertThat(db.queryForObject("SELECT version_no FROM rp_version WHERE id=?",Long.class,published)).isEqualTo(1L);
        var frozen=response(get(path(v1)+"/versions/"+published),ADMIN,null,200);
        var fork=command(v1,"fork",ADMIN,JSON.createObjectNode().put("expectedToken",token(v1)).put("sourceVersionId",published),200);
        assertThat(fork.path("activeVersionId").asLong()).isEqualTo(published);
        var check=command(fork,"submit",SECOND,expected(fork),200);
        command(check,"approve",ADMIN,expected(check),403);
        var reviewed=command(check,"approve",EDITOR,expected(check),200);
        command(reviewed,"withdraw",SECOND,release(reviewed,published,"fixture"),403);
        var changed=edit(reviewed,SECOND,"New photo label");
        assertThat(changed.path("state").asText()).isEqualTo("DRAFT");
        command(changed,"activate",ADMIN,release(changed,published,null),409);
        assertThat(response(get(path(v1)+"/versions/"+published),ADMIN,null,200)).isEqualTo(frozen);
        response(get("/api/public/requirement-profiles/"+v1.path("id").asLong()),null,null,404);
    }

    @Test
    void activationAndWithdrawalBothCommitOrdersAndCompetingWithdrawals() throws Exception {
        for(boolean activationFirst:new boolean[]{true,false}) {
            JsonNode ready=replacement();
            long old=ready.path("activeVersionId").asLong();
            if(activationFirst) {
                JsonNode latest=command(ready,"activate",ADMIN,release(ready,old,null),201);
                command(ready,"withdraw",ADMIN,release(ready,old,"stale"),409);
                assertThat(latest.path("activeVersionId").asLong()).isNotEqualTo(old);
                assertThat(count(ready,"WITHDRAWN")).isZero();
            } else {
                var withdrawn=command(ready,"withdraw",ADMIN,release(ready,old,"emergency"),200);
                command(ready,"activate",ADMIN,release(ready,old,null),409);
                command(withdrawn,"activate",ADMIN,release(withdrawn,null,null),409);
                assertThat(withdrawn.path("activeVersionId").isNull()).isTrue();
                assertThat(count(ready,"WITHDRAWN")).isEqualTo(1L);
            }
        }
        JsonNode ready=replacement();
        long old=ready.path("activeVersionId").asLong();
        race(()->code(post(path(ready)+"/withdraw"),ADMIN,release(ready,old,"first")),
             ()->code(post(path(ready)+"/withdraw"),ADMIN,release(ready,old,"second")),200);
        assertThat(count(ready,"WITHDRAWN")).isEqualTo(1L);

        JsonNode pending=replacement();
        long active=pending.path("activeVersionId").asLong();
        race(()->code(post(path(pending)+"/activate"),ADMIN,release(pending,active,null)),
             ()->code(post(path(pending)+"/activate"),ADMIN,release(pending,active,null)),201);
        assertThat(count(pending,"REPLACED")).isEqualTo(1L);
    }

    @Test
    void editApproveRaceCannotTransferApproval() throws Exception {
        JsonNode initial=first(EDITOR);
        var submitted=command(initial,"submit",EDITOR,expected(initial),200);
        race(()->code(put(path(submitted)+"/draft"),EDITOR,change(submitted,"Corrected photo")),
             ()->code(post(path(submitted)+"/approve"),SECOND,expected(submitted)),200);
        JsonNode current=response(get(path(submitted)),ADMIN,null,200);
        if(current.path("state").asText().equals("APPROVED")) current=edit(current,EDITOR,"Corrected photo");
        assertThat(current.path("workingRevision").asLong()).isEqualTo(2L);
        assertThat(current.path("state").asText()).isEqualTo("DRAFT");
        assertThat(db.queryForObject("SELECT COUNT(*) FROM rp_approval WHERE profile_id=? AND revision_no=2",
            Long.class,current.path("id").asLong())).isZero();
    }

    @Test
    void competingActivationAndWithdrawalCommitOnlyOneOperation() throws Exception {
        JsonNode ready=replacement();
        long old=ready.path("activeVersionId").asLong();
        var barrier=new CyclicBarrier(2);
        try(var workers=Executors.newFixedThreadPool(2)) {
            var activate=workers.submit(()->{
                barrier.await(10,TimeUnit.SECONDS);
                return code(post(path(ready)+"/activate"),ADMIN,release(ready,old,null));
            });
            var withdraw=workers.submit(()->{
                barrier.await(10,TimeUnit.SECONDS);
                return code(post(path(ready)+"/withdraw"),ADMIN,release(ready,old,"test race"));
            });
            int winner=activate.get(40,TimeUnit.SECONDS);
            int other=withdraw.get(40,TimeUnit.SECONDS);
            if(winner==201) {
                assertThat(other).isEqualTo(409);
                assertThat(count(ready,"REPLACED")).isEqualTo(1L);
                assertThat(count(ready,"WITHDRAWN")).isZero();
            } else {
                assertThat(winner).isEqualTo(409);
                assertThat(other).isEqualTo(200);
                assertThat(count(ready,"WITHDRAWN")).isEqualTo(1L);
                assertThat(count(ready,"REPLACED")).isZero();
            }
        }
    }

    @Test
    void auditFailureRollsBackVersionPointerAndWithdraw() throws Exception {
        JsonNode ready=replacement();
        long old=ready.path("activeVersionId").asLong();
        long p=ready.path("id").asLong();
        long sequence=db.queryForObject("SELECT next_version_no FROM requirement_profile WHERE id=?",Long.class,p);
        org.mockito.Mockito.doThrow(new org.springframework.dao.DataIntegrityViolationException("Synthetic audit failure"))
            .when(db).update(org.mockito.ArgumentMatchers.argThat(sql->sql!=null && sql.contains("INSERT INTO rp_event")),
                org.mockito.ArgumentMatchers.any(Object[].class));
        command(ready,"activate",ADMIN,release(ready,old,null),500);
        command(ready,"withdraw",ADMIN,release(ready,old,"synthetic"),500);
        var current=response(get(path(ready)),ADMIN,null,200);
        assertThat(current).isEqualTo(ready);
        assertThat(db.queryForObject("SELECT next_version_no FROM requirement_profile WHERE id=?",Long.class,p)).isEqualTo(sequence);
        assertThat(db.queryForObject("SELECT COUNT(*) FROM rp_version WHERE profile_id=?",Long.class,p)).isEqualTo(1L);
        assertThat(count(ready,"REPLACED")).isZero();
        assertThat(count(ready,"WITHDRAWN")).isZero();
    }

    @Test
    void missingIndependentApprovalCommitsOnlyTheRefusalAudit() throws Exception {
        JsonNode ready = pretendApprovedWithoutApproval();
        long profile = ready.path("id").asLong();
        long active = ready.path("activeVersionId").asLong();
        var before = releaseState(profile);
        long events = db.queryForObject("SELECT COUNT(*) FROM rp_event WHERE profile_id=?", Long.class, profile);

        command(ready, "activate", ADMIN, release(ready, active, null), 422);

        assertThat(releaseState(profile)).isEqualTo(before);
        assertThat(response(get(path(ready)), ADMIN, null, 200)).isEqualTo(ready);
        assertThat(db.queryForObject("SELECT COUNT(*) FROM rp_event WHERE profile_id=?", Long.class, profile))
            .isEqualTo(events + 1);
        var audit = db.queryForMap("""
            SELECT revision_no,old_version_id,new_version_id,actor_label,reason
            FROM rp_event WHERE profile_id=? AND event_type='ACTIVATION_REFUSED'
            """, profile);
        assertThat(audit.get("revision_no")).isEqualTo(ready.path("workingRevision").asLong());
        assertThat(audit.get("old_version_id")).isEqualTo(active);
        assertThat(audit.get("new_version_id")).isNull();
        assertThat(audit.get("actor_label")).isEqualTo(ADMIN);
        assertThat((String) audit.get("reason")).isNotBlank();
    }

    @Test
    void missingIndependentApprovalDoesNotReturn422WhenAuditFails() throws Exception {
        JsonNode ready = pretendApprovedWithoutApproval();
        long profile = ready.path("id").asLong();
        var before = releaseState(profile);
        org.mockito.Mockito.doThrow(new org.springframework.dao.DataIntegrityViolationException("Synthetic refusal audit failure"))
            .when(db).update(org.mockito.ArgumentMatchers.argThat(sql -> sql != null && sql.contains("INSERT INTO rp_event")),
                org.mockito.ArgumentMatchers.any(Object[].class));

        command(ready, "activate", ADMIN, release(ready, ready.path("activeVersionId").asLong(), null), 500);

        assertThat(releaseState(profile)).isEqualTo(before);
        assertThat(count(ready, "ACTIVATION_REFUSED")).isZero();
    }

    @Test
    void freshRevisionCannotInheritAnApprovalEventFromBeforeWithdrawalOrAnotherActor() throws Exception {
        var approved = replacement();
        long profile = approved.path("id").asLong();
        long active = approved.path("activeVersionId").asLong();
        long oldRevision = approved.path("workingRevision").asLong();
        var withdrawn = command(approved, "withdraw", ADMIN, release(approved, active, "re-review required"), 200);
        command(withdrawn, "activate", ADMIN, release(withdrawn, null, null), 409);
        var rebased = command(withdrawn, "rebase", EDITOR, expected(withdrawn), 200);
        var submitted = command(rebased, "submit", EDITOR, expected(rebased), 200);
        long currentRevision = submitted.path("workingRevision").asLong();

        // Deliberately create inconsistent history on the disposable fixture, through its real restricted grants.
        // A bound approval row alone is insufficient; wrong-revision and wrong-reviewer events cannot stand in.
        db.update("""
            INSERT INTO rp_approval(profile_id,revision_no,revision_editor_id,reviewer_id,reviewer_label,
                approved_at,public_limitation_keys)
            VALUES (?,?,?,?,?,UTC_TIMESTAMP(6),JSON_ARRAY())
            """, profile, currentRevision, fixtureActor(EDITOR), fixtureActor(SECOND), SECOND);
        fixtureApprovalEvent(profile, oldRevision, SECOND);
        fixtureApprovalEvent(profile, currentRevision, ADMIN);
        db.update("UPDATE requirement_profile SET working_state='APPROVED' WHERE id=?", profile);
        var current = response(get(path(submitted)), ADMIN, null, 200);
        var before = releaseState(profile);
        command(current, "activate", ADMIN, release(current, null, null), 409);
        assertThat(releaseState(profile)).isEqualTo(before);
        assertThat(count(current, "ACTIVATION_REFUSED")).isZero();

        fixtureApprovalEvent(profile, currentRevision, SECOND);
        var released = command(current, "activate", ADMIN, release(current, null, null), 201);
        assertThat(released.path("activeVersionId").asLong()).isNotEqualTo(active);
    }

    @Test
    void exactPreWithdrawalApprovalCannotActivateEvenWithLaterRevisionEvent() throws Exception {
        var suppressed = new java.util.concurrent.atomic.AtomicBoolean();
        // Fixture only: defer the fork's creation event while keeping the real revision and approval.
        org.mockito.Mockito.doAnswer(invocation -> {
            Object[] args = (Object[]) invocation.getRawArguments()[1];
            if ("DRAFT_FORKED".equals(args[4]) && suppressed.compareAndSet(false, true)) return 1;
            return invocation.callRealMethod();
        }).when(db).update(org.mockito.ArgumentMatchers.argThat(sql -> sql != null && sql.contains("INSERT INTO rp_event")),
            org.mockito.ArgumentMatchers.any(Object[].class));
        var approved = replacement();
        assertThat(suppressed).isTrue();
        long profile = approved.path("id").asLong();
        long revision = approved.path("workingRevision").asLong();
        long old = approved.path("activeVersionId").asLong();
        var withdrawn = command(approved, "withdraw", ADMIN, release(approved, old, "fixture chronology"), 200);
        db.update("""
            INSERT INTO rp_event(profile_id,revision_no,event_type,actor_id,actor_label,request_id,occurred_at)
            VALUES (?,?,'DRAFT_FORKED',?,?,?,UTC_TIMESTAMP(6))
            """, profile, revision, fixtureActor(EDITOR), EDITOR, UUID.randomUUID().toString());
        long withdrawal = db.queryForObject("SELECT id FROM rp_event WHERE profile_id=? AND event_type='WITHDRAWN'",
            Long.class, profile);
        long exactApproval = db.queryForObject("""
            SELECT e.id FROM rp_event e JOIN rp_approval a ON e.profile_id=a.profile_id
                AND e.revision_no=a.revision_no AND e.actor_id=a.reviewer_id
            WHERE e.profile_id=? AND e.revision_no=? AND e.event_type='APPROVED'
            """, Long.class, profile, revision);
        long created = db.queryForObject(
            "SELECT id FROM rp_event WHERE profile_id=? AND revision_no=? AND event_type='DRAFT_FORKED'",
            Long.class, profile, revision);
        assertThat(created).isGreaterThan(withdrawal);
        assertThat(exactApproval).isLessThan(withdrawal);

        var before = releaseState(profile);
        assertThat(command(withdrawn, "activate", ADMIN, release(withdrawn, null, null), 409).path("message").asText())
            .isEqualTo("Create and independently approve a new revision after withdrawal");
        assertThat(releaseState(profile)).isEqualTo(before);
        assertThat(count(withdrawn, "ACTIVATION_REFUSED")).isZero();
        assertThat(count(withdrawn, "REPLACED")).isZero();

        var edited = edit(withdrawn, EDITOR, "Fresh post-withdrawal revision");
        var submitted = command(edited, "submit", EDITOR, expected(edited), 200);
        command(submitted, "approve", EDITOR, expected(submitted), 403);
        var reviewed = command(submitted, "approve", SECOND, expected(submitted), 200);
        var released = command(reviewed, "activate", ADMIN, release(reviewed, null, null), 201);
        assertThat(released.path("activeVersionId").asLong()).isGreaterThan(old);
    }

    @Test
    void checkedFailureAfterPointerWriteRollsBackAndAuditPrecedesPointer() throws Exception {
        var ready = replacement();
        long profile = ready.path("id").asLong();
        long active = ready.path("activeVersionId").asLong();
        var before = releaseState(profile);
        for (String action : new String[]{"activate", "withdraw"}) {
            String event = action.equals("activate") ? "REPLACED" : "WITHDRAWN";
            var injected = new java.util.concurrent.atomic.AtomicBoolean();
            var checkedFailure = new java.io.IOException("Checked failure after real pointer update");
            org.mockito.Mockito.doAnswer(invocation -> {
                // This observes uncommitted changes on the service transaction's own JDBC connection.
                assertThat(count(ready, event)).isEqualTo(1L);
                assertThat(db.queryForObject("SELECT active_version_id FROM requirement_profile WHERE id=?", Long.class, profile))
                    .isEqualTo(active);
                assertThat((Integer) invocation.callRealMethod()).isEqualTo(1);
                Long written = db.queryForObject("SELECT active_version_id FROM requirement_profile WHERE id=?", Long.class, profile);
                if (action.equals("withdraw")) assertThat(written).isNull();
                else assertThat(written).isNotNull().isNotEqualTo(active);
                injected.set(true);
                throw checkedFailure;
            }).when(db).update(org.mockito.ArgumentMatchers.argThat(sql -> sql != null
                && sql.stripLeading().startsWith("UPDATE requirement_profile SET active_version_id=")),
                org.mockito.ArgumentMatchers.any(Object[].class));
            var result = mvc.perform(build(post(path(ready) + "/" + action), ADMIN, release(ready, active, "fixture"))).andReturn();
            assertThat(result.getResponse().getStatus()).isEqualTo(500);
            assertThat(result.getResolvedException()).hasRootCause(checkedFailure);
            assertThat(injected).isTrue();
            assertThat(releaseState(profile)).isEqualTo(before);
            assertThat(response(get(path(ready)), ADMIN, null, 200)).isEqualTo(ready);
            assertThat(count(ready, event)).isZero();
        }
    }

    @Test
    void unrelatedRealDuplicateKeyIsNotTranslatedAsScopeConflict() throws Exception {
        var existing = first(EDITOR);
        long catalog = db.queryForObject("SELECT catalog_entry_id FROM requirement_profile WHERE id=?",
            Long.class, existing.path("id").asLong());
        var body = JSON.createObjectNode().put("catalogEntryId", catalog).put("cycleKey", "2026")
            .put("sessionKey", "none").put("stageKey", "different-stage");
        body.set("snapshot", snapshot());
        var duplicateWasObserved = new java.util.concurrent.atomic.AtomicBoolean();
        org.mockito.Mockito.doAnswer(invocation -> {
            // Execute a real MySQL INSERT that collides on the catalog slug, not uq_rp_scope.
            try {
                db.update("""
                    INSERT INTO exam_catalog_entry(slug,display_name,category_id,authority_id,created_by,created_at)
                    SELECT slug,display_name,category_id,authority_id,created_by,created_at
                    FROM exam_catalog_entry WHERE id=?
                    """, catalog);
                throw new AssertionError("Fixture did not encounter a duplicate catalog slug");
            } catch (org.springframework.dao.DuplicateKeyException duplicate) {
                duplicateWasObserved.set(true);
                throw duplicate;
            }
        }).when(db).update(org.mockito.ArgumentMatchers.any(org.springframework.jdbc.core.PreparedStatementCreator.class),
            org.mockito.ArgumentMatchers.any(org.springframework.jdbc.support.KeyHolder.class));

        response(post(BASE + "/profiles"), EDITOR, body, 500);

        assertThat(duplicateWasObserved).isTrue();
        assertThat(db.queryForObject("SELECT COUNT(*) FROM requirement_profile WHERE catalog_entry_id=?",
            Long.class, catalog)).isEqualTo(1L);
    }

    private JsonNode pretendApprovedWithoutApproval() throws Exception {
        var ready = replacement();
        var edited = edit(ready, EDITOR, "Unapproved replacement label");
        db.update("UPDATE requirement_profile SET working_state='APPROVED' WHERE id=?", edited.path("id").asLong());
        return response(get(path(edited)), ADMIN, null, 200);
    }

    private long fixtureActor(String username) {
        return db.queryForObject("SELECT id FROM admin_user WHERE username=?", Long.class, username);
    }

    private void fixtureApprovalEvent(long profile, long revision, String who) {
        db.update("""
            INSERT INTO rp_event(profile_id,revision_no,event_type,actor_id,actor_label,request_id,occurred_at)
            VALUES (?,?,'APPROVED',?,?,?,UTC_TIMESTAMP(6))
            """, profile, revision, fixtureActor(who), who, UUID.randomUUID().toString());
    }

    private java.util.Map<String,Object> releaseState(long profile) {
        return db.queryForMap("""
            SELECT active_version_id,working_revision,working_state,lock_token,next_revision,next_version_no,
              updated_at, (SELECT COUNT(*) FROM rp_version WHERE profile_id=?) AS version_count
            FROM requirement_profile WHERE id=?
            """, profile, profile);
    }

    private static void race(Callable<Integer> a,Callable<Integer> b,int success) throws Exception {
        var barrier=new CyclicBarrier(2);
        try(var workers=Executors.newFixedThreadPool(2)) {
            var left=workers.submit(()->{barrier.await(10,TimeUnit.SECONDS);return a.call();});
            var right=workers.submit(()->{barrier.await(10,TimeUnit.SECONDS);return b.call();});
            assertThat(new Integer[]{left.get(40,TimeUnit.SECONDS),right.get(40,TimeUnit.SECONDS)})
                .containsExactlyInAnyOrder(success,409);
        }
    }

    private JsonNode replacement() throws Exception {
        var p=first(EDITOR);
        p=command(p,"submit",EDITOR,expected(p),200);
        p=command(p,"approve",SECOND,expected(p),200);
        p=command(p,"activate",ADMIN,release(p,null,null),201);
        var f=command(p,"fork",EDITOR,JSON.createObjectNode().put("expectedToken",token(p))
            .put("sourceVersionId",p.path("activeVersionId").asLong()),200);
        f=command(f,"submit",EDITOR,expected(f),200);
        return command(f,"approve",SECOND,expected(f),200);
    }

    private JsonNode first(String who) throws Exception {
        long auth=db.queryForObject("SELECT id FROM exam_authority WHERE name='Model B Fixture Authority'",Long.class);
        long category=db.queryForObject("SELECT id FROM exam_category WHERE slug='jee'",Long.class);
        String slug="synthetic-"+UUID.randomUUID();
        var cat=JSON.createObjectNode().put("slug",slug).put("displayName","Synthetic test examination")
            .put("authorityId",auth).put("categoryId",category);
        long id=response(post(BASE+"/catalog"),who,cat,201).path("id").asLong();
        var body=JSON.createObjectNode().put("catalogEntryId",id).put("cycleKey","2026")
            .put("sessionKey","none").put("stageKey","application");
        body.set("snapshot",snapshot());
        var res=response(post(BASE+"/profiles"),who,body,201);
        assertThat(response(post(BASE+"/profiles"),who,body,409).path("message").asText())
            .isEqualTo("That exam/cycle/session/stage already has a profile");
        return res;
    }
    private long count(JsonNode p,String event) {
        return db.queryForObject("SELECT COUNT(*) FROM rp_event WHERE profile_id=? AND event_type=?",Long.class,
            p.path("id").asLong(),event);
    }
    private JsonNode command(JsonNode p,String action,String who,JsonNode body,int status) throws Exception {
        return response(post(path(p)+"/"+action),who,body,status);
    }
    private JsonNode edit(JsonNode p,String who,String label) throws Exception {
        return response(put(path(p)+"/draft"),who,change(p,label),200);
    }
    private static JsonNode change(JsonNode p,String label) {
        var body=expected(p);
        var snapshot=(tools.jackson.databind.node.ObjectNode)p.path("draft").deepCopy();
        ((tools.jackson.databind.node.ObjectNode)snapshot.path("rules").get(0)).put("label",label);
        body.set("snapshot",snapshot);
        return body;
    }
    private static tools.jackson.databind.node.ObjectNode expected(JsonNode p) {
        var n=JSON.createObjectNode().put("expectedToken",token(p));
        if(!p.path("workingRevision").isNull()) n.put("expectedRevision",p.path("workingRevision").asLong());
        return n;
    }
    private static JsonNode release(JsonNode p,Long active,String reason) {
        var n=expected(p);
        if(active==null)n.putNull("expectedActiveVersionId"); else n.put("expectedActiveVersionId",active);
        if(reason!=null)n.put("reason",reason);
        return n;
    }
    private int code(MockHttpServletRequestBuilder req,String who,JsonNode body) throws Exception {
        return mvc.perform(build(req,who,body)).andReturn().getResponse().getStatus();
    }
    private JsonNode response(MockHttpServletRequestBuilder req,String who,JsonNode body,int status) throws Exception {
        var response=mvc.perform(build(req,who,body)).andReturn().getResponse();
        assertThat(response.getStatus()).as(response.getContentAsString()).isEqualTo(status);
        return response.getContentAsString().isBlank()?JSON.nullNode():JSON.readTree(response.getContentAsString());
    }
    private static MockHttpServletRequestBuilder build(MockHttpServletRequestBuilder req,String who,JsonNode body) {
        if(who!=null)req.with(user(who).roles(who.equals(ADMIN)?"ADMIN":who.equals("applicant")?"USER":"EDITOR"));
        if(body!=null)req.contentType(MediaType.APPLICATION_JSON).content(body.toString());
        return req;
    }
    private static String path(JsonNode p){return BASE+"/profiles/"+p.path("id").asLong();}
    private static long token(JsonNode p){return p.path("lockToken").asLong();}
    private static JsonNode snapshot() {
        return JSON.readTree("""
            {"rules":[{"documentKey":"photo","label":"Photo","requiredness":"REQUIRED","fulfillment":"TOOLKIT",
               "instructions":"Prepare a photo","condition":null,"checks":[]}],
             "evidence":[{"key":"source-1","url":"https://fixture.gov.in/notice.pdf","title":"Synthetic Notice",
              "editionOrCorrigendum":"Fixture edition","publicationDate":null,"locator":"p. 2","excerpt":"Prepare a photograph",
              "supports":[{"documentKey":"photo","field":"requiredness","stance":"SUPPORTS"},
              {"documentKey":"photo","field":"fulfillment","stance":"SUPPORTS"},
              {"documentKey":"photo","field":"instructions","stance":"SUPPORTS"}]}],"issues":[]}
            """);
    }
}

