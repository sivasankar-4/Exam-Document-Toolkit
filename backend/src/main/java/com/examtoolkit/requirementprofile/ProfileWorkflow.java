package com.examtoolkit.requirementprofile;

import com.examtoolkit.common.ApiException;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.support.GeneratedKeyHolder;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.databind.JsonNode;

import java.sql.SQLException;
import java.sql.Statement;
import java.util.Arrays;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;
import java.util.regex.Pattern;

@Service
@Transactional(isolation = org.springframework.transaction.annotation.Isolation.READ_COMMITTED)
@PreAuthorize("hasAnyRole('ADMIN','EDITOR')")
public class ProfileWorkflow {
    private static final Pattern KEY = Pattern.compile("[a-z0-9]+(?:-[a-z0-9]+)*");
    private static final Pattern SCOPE_KEY = Pattern.compile(" for key '(?:requirement_profile\\.)?uq_rp_scope'\\z");
    private final JdbcTemplate db;
    private final ModelBAccess access;
    private final ProfileSnapshots snapshots;

    public ProfileWorkflow(JdbcTemplate db, ModelBAccess access, ProfileSnapshots snapshots) {
        this.db = db;
        this.access = access;
        this.snapshots = snapshots;
    }

    public record CatalogInput(String slug, String displayName, Long categoryId, Long authorityId) {}
    public record ScopeInput(Long catalogEntryId, String cycleKey, String sessionKey, String stageKey, JsonNode snapshot) {}
    public record Change(Long expectedRevision, Long expectedToken, JsonNode snapshot) {}
    public record Review(Long expectedRevision, Long expectedToken, Set<String> limitations, String reason) {}
    public record Release(Long expectedRevision, Long expectedToken, @com.fasterxml.jackson.annotation.JsonProperty(required = true) Long expectedActiveVersionId, String reason) {}
    public record ActivationResult(Detail detail, String refusal) {}
    public record Fork(Long expectedToken, Long sourceVersionId) {}
    public record Mapping(Long catalogEntryId, String decision, String evidenceUrl, String rationale) {}
    public record Detail(long id, ProfileSnapshots.Scope scope, Long workingRevision, String state,
                         Long activeVersionId, long lockToken, JsonNode draft) {}
    private record Actor(long id, String name) {}
    private record Profile(long id, ProfileSnapshots.Scope scope, String website, Long revision, String state,
                           Long active, long nextRevision, long nextVersion, long token) {}
    private record Revision(String json, long editor, byte[] hash) {}

    public Map<String, Object> catalog() {
        access.requireAvailable();
        return Map.of("categories", db.queryForList("SELECT id,slug,label,sort_order FROM exam_category ORDER BY sort_order"),
            "entries", db.queryForList("""
                SELECT id,slug,display_name,category_id,authority_id
                FROM exam_catalog_entry ORDER BY category_id,slug
                """));
    }

    public long createCatalog(CatalogInput in) {
        Actor actor = actor();
        key(in.slug(), 80, false);
        String name = required(in.displayName(), 200, "Exam name");
        long category = id(in.categoryId());
        long authority = id(in.authorityId());
        requireReference("SELECT id FROM exam_category WHERE id=?", category, "Category");
        requireReference("SELECT id FROM exam_authority WHERE id=?", authority, "Authority");
        try {
            return insert("""
                INSERT INTO exam_catalog_entry (slug,display_name,category_id,authority_id,created_by,created_at)
                VALUES (?,?,?,?,?,UTC_TIMESTAMP(6))
                """, in.slug(), name, category, authority, actor.id());
        } catch (DuplicateKeyException e) {
            throw ApiException.conflict("That exam slug already exists");
        }
    }

    public List<Map<String,Object>> profiles(long after) {
        access.requireAvailable();
        return db.queryForList("""
            SELECT p.id,c.slug exam_slug,p.cycle_key,p.session_key,p.stage_key,
              p.working_revision,p.working_state,p.active_version_id,p.lock_token
            FROM requirement_profile p JOIN exam_catalog_entry c ON c.id=p.catalog_entry_id
            WHERE p.id>? ORDER BY p.id LIMIT 100
            """, Math.max(0, after));
    }

    public Detail detail(long id) {
        access.requireAvailable();
        return detail(profile(id));
    }

    public List<Map<String,Object>> history(long id, long after) {
        access.requireAvailable();
        profile(id);
        return db.queryForList("""
            SELECT * FROM rp_event WHERE profile_id=? AND id>? ORDER BY id LIMIT 100
            """, id, Math.max(0, after));
    }

    public List<Map<String,Object>> versions(long id,long after) {
        access.requireAvailable();
        profile(id);
        return db.queryForList("""
            SELECT v.id,v.version_no,v.revision_no,v.activated_by,v.activated_at,a.reviewer_id,a.approved_at
            FROM rp_version v JOIN rp_approval a ON a.profile_id=v.profile_id AND a.revision_no=v.revision_no
            WHERE v.profile_id=? AND v.version_no>? ORDER BY v.version_no LIMIT 100
            """,id,Math.max(0,after));
    }

    public JsonNode version(long id,long versionId) {
        access.requireAvailable();
        return db.query("""
            SELECT r.snapshot FROM rp_version v JOIN rp_revision r
              ON v.profile_id=r.profile_id AND v.revision_no=r.revision_no
            WHERE v.profile_id=? AND v.id=?
            """,(rs,n)->snapshots.read(rs.getString(1)),id,versionId).stream().findFirst()
            .orElseThrow(()->ApiException.notFound("Profile version",versionId));
    }

    public Detail create(ScopeInput in) {
        Actor actor = actor();
        long catalog = id(in.catalogEntryId());
        requireReference("SELECT id FROM exam_catalog_entry WHERE id=?", catalog, "Exam catalog entry");
        key(in.cycleKey(), 40, true);
        key(in.sessionKey(), 40, false);
        key(in.stageKey(), 40, false);
        long profileId;
        try {
            profileId = insert("""
                INSERT INTO requirement_profile
                    (catalog_entry_id,cycle_key,session_key,stage_key,created_by,created_at,updated_at)
                VALUES (?,?,?,?,?,UTC_TIMESTAMP(6),UTC_TIMESTAMP(6))
                """, catalog, in.cycleKey(), in.sessionKey(), in.stageKey(), actor.id());
        } catch (DuplicateKeyException e) {
            if (!duplicateScope(e)) throw e;
            throw ApiException.conflict("That exam/cycle/session/stage already has a profile");
        }
        Profile p = profile(profileId);
        String request = request();
        event(p,"PROFILE_CREATED",null,null,null,actor,null,request);
        draft(p, null, snapshots.prepare(in.snapshot(),null,p.scope(),p.id(),p.nextRevision(),actor.id(),p.website()),
                actor,"DRAFT_CREATED",request);
        return detail(profile(profileId));
    }

    public Detail edit(long profileId, Change in) {
        Actor actor = actor();
        Profile p = lock(profileId, in.expectedToken());
        expectRevision(p,in.expectedRevision());
        Revision old = revision(p,p.revision());
        ProfileSnapshots.Snapshot compared = snapshots.prepare(in.snapshot(),old.json(),p.scope(),
            p.id(),p.revision(),actor.id(),p.website());
        if (Arrays.equals(old.hash(),compared.hash())) return detail(p);
        String request = request();
        draft(p,p.revision(),snapshots.prepare(in.snapshot(),old.json(),p.scope(),p.id(),p.nextRevision(),actor.id(),p.website()),
                actor,"EDITED",request);
        return detail(profile(profileId));
    }

    public Detail fork(long profileId, Fork in) {
        Actor actor = actor();
        Profile p = lock(profileId,in.expectedToken());
        if (p.revision()!=null) throw ApiException.conflict("This profile already has a working draft");
        long v = id(in.sourceVersionId());
        if (p.active()!=null && p.active()!=v) throw ApiException.conflict("Use the current active version");
        long source = db.query("SELECT revision_no FROM rp_version WHERE profile_id=? AND id=?",
            (rs,n)->rs.getLong(1),p.id(),v).stream().findFirst()
            .orElseThrow(()->ApiException.notFound("Profile version",v));
        Revision from = revision(p,source);
        draft(p,source,snapshots.prepare(snapshots.read(from.json()),from.json(),p.scope(),p.id(),p.nextRevision(),actor.id(),p.website()),
            actor,"DRAFT_FORKED",request());
        return detail(profile(profileId));
    }

    public Detail rebase(long profileId, Review in) {
        Actor actor = actor();
        Profile p = lock(profileId,in.expectedToken());
        expectRevision(p,in.expectedRevision());
        if (!predatesWithdrawal(p)) throw ApiException.conflict("Only a pre-withdrawal draft needs rebasing");
        Revision from = revision(p,p.revision());
        String request = request();
        draft(p,p.revision(),snapshots.prepare(snapshots.read(from.json()),from.json(),p.scope(),p.id(),p.nextRevision(),actor.id(),p.website()),
            actor,"DRAFT_FORKED",request);
        return detail(profile(profileId));
    }

    public Detail submit(long profileId, Review in) {
        Actor actor = actor();
        Profile p = lock(profileId,in.expectedToken());
        expectRevision(p,in.expectedRevision());
        requireState(p,"DRAFT");
        requireAfterWithdrawal(p);
        if (snapshots.read(revision(p,p.revision()).json()).path("rules").isEmpty()) throw invalid("Add document rules before submitting");
        state(p,"SUBMITTED");
        event(p,"SUBMITTED",p.revision(),null,null,actor,null,request());
        return detail(profile(profileId));
    }

    public Detail returnDraft(long profileId, Review in) {
        Actor actor = actor();
        Profile p = lock(profileId,in.expectedToken());
        expectRevision(p,in.expectedRevision());
        requireState(p,"SUBMITTED");
        String reason = required(in.reason(),2000,"Return reason");
        state(p,"RETURNED");
        event(p,"RETURNED",p.revision(),null,null,actor,reason,request());
        return detail(profile(profileId));
    }

    public Detail approve(long profileId, Review in) {
        Actor actor = actor();
        Profile p = lock(profileId,in.expectedToken());
        expectRevision(p,in.expectedRevision());
        requireState(p,"SUBMITTED");
        requireAfterWithdrawal(p);
        Revision revision = revision(p,p.revision());
        if (revision.editor()==actor.id()) throw new ApiException(HttpStatus.FORBIDDEN,"A different reviewer must approve this revision");
        String limitations = snapshots.limitationsForApproval(revision.json(),in.limitations()==null?Set.of():in.limitations());
        db.update("""
            INSERT INTO rp_approval (profile_id,revision_no,revision_editor_id,reviewer_id,reviewer_label,approved_at,public_limitation_keys)
            VALUES (?,?,?,?,?,UTC_TIMESTAMP(6),?)
            """,p.id(),p.revision(),revision.editor(),actor.id(),actor.name(),limitations);
        state(p,"APPROVED");
        event(p,"APPROVED",p.revision(),null,null,actor,null,request());
        return detail(profile(profileId));
    }

    @PreAuthorize("hasRole('ADMIN')")
    @Transactional(isolation = org.springframework.transaction.annotation.Isolation.READ_COMMITTED, rollbackFor = Exception.class)
    public ActivationResult activate(long profileId,Release in) {
        Actor actor = actor();
        Profile p = lock(profileId,in.expectedToken());
        expectRevision(p,in.expectedRevision());
        requireState(p,"APPROVED");
        expectActive(p,in.expectedActiveVersionId());
        long withdrawal = latestWithdrawal(p);
        long created = revisionCreatedEvent(p);
        if (withdrawal > 0 && created <= withdrawal) throw staleWithdrawal();
        Long reviewer = db.query("""
            SELECT a.reviewer_id FROM rp_approval a JOIN rp_revision r
              ON a.profile_id=r.profile_id AND a.revision_no=r.revision_no AND a.revision_editor_id=r.created_by
            WHERE a.profile_id=? AND a.revision_no=? AND a.reviewer_id<>r.created_by
            """,(rs,n)->rs.getLong(1),p.id(),p.revision()).stream().findFirst().orElse(null);
        if (reviewer == null) return refuseActivation(p,actor);
        long approval = db.queryForObject("""
            SELECT COALESCE(MIN(id),0) FROM rp_event
            WHERE profile_id=? AND revision_no=? AND event_type='APPROVED' AND actor_id=?
            """,Long.class,p.id(),p.revision(),reviewer);
        if (withdrawal > 0 && approval <= withdrawal) throw staleWithdrawal();
        if (created == 0 || approval <= created) return refuseActivation(p,actor);
        long version = insert("""
            INSERT INTO rp_version (profile_id,revision_no,version_no,activated_by,activated_at)
            VALUES (?,?,?,?,UTC_TIMESTAMP(6))
            """,p.id(),p.revision(),p.nextVersion(),actor.id());
        event(p,p.active()==null?"ACTIVATED":"REPLACED",p.revision(),p.active(),version,actor,null,request());
        changed(db.update("""
            UPDATE requirement_profile SET active_version_id=?,working_revision=NULL,working_state='NONE',
                next_version_no=next_version_no+1,lock_token=lock_token+1,updated_at=UTC_TIMESTAMP(6)
            WHERE id=? AND lock_token=?
            """,version,p.id(),p.token()));
        return new ActivationResult(detail(profile(profileId)),null);
    }

    private ActivationResult refuseActivation(Profile profile,Actor actor) {
        String reason = "This revision has no independent approval";
        event(profile,"ACTIVATION_REFUSED",profile.revision(),profile.active(),null,actor,reason,request());
        // Returning normally commits the audit-only transaction before the controller sends 422.
        return new ActivationResult(null,reason);
    }

    @PreAuthorize("hasRole('ADMIN')")
    @Transactional(isolation = org.springframework.transaction.annotation.Isolation.READ_COMMITTED, rollbackFor = Exception.class)
    public Detail withdraw(long profileId,Release in) {
        Actor actor = actor();
        Profile p = lock(profileId,in.expectedToken());
        long active = id(in.expectedActiveVersionId());
        expectActive(p,active);
        String reason = required(in.reason(),2000,"Withdrawal reason");
        event(p,"WITHDRAWN",null,active,null,actor,reason,request());
        changed(db.update("""
            UPDATE requirement_profile SET active_version_id=NULL,lock_token=lock_token+1,updated_at=UTC_TIMESTAMP(6)
            WHERE id=? AND lock_token=? AND active_version_id=?
            """,p.id(),p.token(),active));
        return detail(profile(profileId));
    }

    public List<Map<String,Object>> mappings(long legacyId) {
        access.requireAvailable();
        return db.queryForList("SELECT * FROM catalog_legacy_map WHERE legacy_examination_id=? ORDER BY id",legacyId);
    }

    @PreAuthorize("hasRole('ADMIN')")
    public long map(long legacyId, Mapping in) {
        Actor actor = actor();
        var legacy = db.query("SELECT authority_id FROM examination WHERE id=? FOR UPDATE",
            (rs,n)->rs.getLong(1),legacyId).stream().findFirst()
            .orElseThrow(()->ApiException.notFound("Legacy exam",legacyId));
        String reason = required(in.rationale(),2000,"Mapping rationale");
        String state = required(in.decision(),20,"Mapping decision");
        if (!Set.of("CONFIRMED","AMBIGUOUS","REJECTED","REVOKED").contains(state)) throw invalid("Invalid mapping decision");
        Long entry = in.catalogEntryId();
        if (entry!=null) requireReference("SELECT id FROM exam_catalog_entry WHERE id=?",id(entry),"Exam catalog entry");
        String url = in.evidenceUrl();
        if (state.equals("CONFIRMED")) {
            long catalog = id(entry);
            Long authority = db.queryForObject("SELECT authority_id FROM exam_catalog_entry WHERE id=?",Long.class,catalog);
            if (!Objects.equals(authority,legacy)) throw invalid("Authority mismatch: record an ambiguous mapping");
            String site = db.queryForObject("SELECT website_url FROM exam_authority WHERE id=?",String.class,authority);
            String host = officialHost(site);
            String candidate = officialHost(required(url,2048,"Official evidence URL"));
            if (!candidate.equals(host)&&!candidate.endsWith("."+host)) throw invalid("Use the authority's official evidence URL");
        }
        if (state.equals("REVOKED")) {
            var prior = db.query("SELECT id,catalog_entry_id,evidence_url FROM catalog_legacy_map WHERE confirmed_legacy_id=?",
                (rs,n)->new Object[]{rs.getLong(1),rs.getLong(2),rs.getString(3)},legacyId).stream().findFirst()
                .orElseThrow(()->ApiException.conflict("There is no confirmed mapping to revoke"));
            if (!Objects.equals(entry,prior[1])) throw ApiException.conflict("Specify the currently confirmed catalog entry");
            changed(db.update("UPDATE catalog_legacy_map SET decision='REVOKED' WHERE id=? AND decision='CONFIRMED'",prior[0]));
            url = (String)prior[2];
        }
        if (url!=null) officialHost(required(url,2048,"Evidence URL"));
        try {
            return insert("""
                INSERT INTO catalog_legacy_map (legacy_examination_id,catalog_entry_id,decision,rationale,evidence_url,decided_by,decided_at)
                VALUES (?,?,?,?,?,?,UTC_TIMESTAMP(6))
                """,legacyId,entry,state,reason,url,actor.id());
        } catch (DuplicateKeyException e) {
            throw ApiException.conflict("This legacy exam already has a confirmed mapping");
        }
    }

    private static String officialHost(String url) {
        try {
            var u = java.net.URI.create(url);
            if (!"https".equalsIgnoreCase(u.getScheme()) || u.getHost()==null || u.getUserInfo()!=null
                || (u.getPort()!=-1 && u.getPort()!=443)) throw new IllegalArgumentException();
            return u.getHost().toLowerCase(java.util.Locale.ROOT);
        } catch (RuntimeException e) {
            throw invalid("Use an HTTPS evidence URL on the authority site");
        }
    }

    private long latestWithdrawal(Profile p) {
        return db.queryForObject("""
            SELECT COALESCE(MAX(id),0) FROM rp_event WHERE profile_id=? AND event_type='WITHDRAWN'
            """,Long.class,p.id());
    }

    private long revisionCreatedEvent(Profile p) {
        return db.queryForObject("""
            SELECT COALESCE(MIN(id),0) FROM rp_event WHERE profile_id=? AND revision_no=?
                AND event_type IN ('EDITED','DRAFT_CREATED','DRAFT_FORKED')
            """,Long.class,p.id(),p.revision());
    }

    private boolean predatesWithdrawal(Profile p) {
        long withdrawal = latestWithdrawal(p);
        return withdrawal > 0 && revisionCreatedEvent(p) <= withdrawal;
    }

    private void requireAfterWithdrawal(Profile p) {
        if (predatesWithdrawal(p)) throw staleWithdrawal();
    }

    private static ApiException staleWithdrawal() {
        return ApiException.conflict("Create and independently approve a new revision after withdrawal");
    }

    static boolean duplicateScope(DuplicateKeyException error) {
        // Connector/J retains the named MySQL key in the original 1062 diagnostic.
        // Do not classify an absent or unrelated key by SQLState alone.
        for (Throwable cause=error.getCause(); cause!=null; cause=cause.getCause()) {
            if (cause instanceof SQLException sql && sql.getErrorCode()==1062 && "23000".equals(sql.getSQLState())
                && sql.getMessage()!=null && SCOPE_KEY.matcher(sql.getMessage()).find()) {
                return true;
            }
        }
        return false;
    }

    private void draft(Profile p, Long from, ProfileSnapshots.Snapshot s,Actor actor,String event,String request) {
        db.update("""
            INSERT INTO rp_revision (profile_id,revision_no,from_revision,schema_version,snapshot,snapshot_sha256,created_by,created_at)
            VALUES (?,?,?,1,?,?,?,UTC_TIMESTAMP(6))
            """,p.id(),p.nextRevision(),from,s.json(),s.hash(),actor.id());
        event(p,event,p.nextRevision(),null,null,actor,null,request);
        if (p.state().equals("APPROVED")) {
            event(p,"APPROVAL_INVALIDATED",p.revision(),null,null,actor,null,request);
        }
        changed(db.update("""
            UPDATE requirement_profile SET working_revision=?,working_state='DRAFT',next_revision=next_revision+1,
                lock_token=lock_token+1,updated_at=UTC_TIMESTAMP(6) WHERE id=? AND lock_token=?
            """,p.nextRevision(),p.id(),p.token()));
    }

    private void state(Profile p,String state) {
        changed(db.update("""
            UPDATE requirement_profile SET working_state=?,lock_token=lock_token+1,updated_at=UTC_TIMESTAMP(6)
            WHERE id=? AND lock_token=?
            """,state,p.id(),p.token()));
    }

    private void event(Profile p,String type,Long revision,Long oldVersion,Long newVersion,Actor actor,String reason,String request) {
        int inserted = db.update("""
            INSERT INTO rp_event (profile_id,revision_no,old_version_id,new_version_id,event_type,actor_id,actor_label,reason,request_id,occurred_at)
            VALUES (?,?,?,?,?,?,?,?,?,UTC_TIMESTAMP(6))
            """,p.id(),revision,oldVersion,newVersion,type,actor.id(),actor.name(),reason,request);
        if (inserted != 1) throw new IllegalStateException("Profile audit event was not inserted");
    }

    private Actor actor() {
        access.requireAvailable();
        var auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth==null) throw new ApiException(HttpStatus.FORBIDDEN,"Access denied");
        return db.query("SELECT id,username FROM admin_user WHERE username=? AND enabled=TRUE",
            (rs,n)->new Actor(rs.getLong(1),rs.getString(2)),auth.getName()).stream().findFirst()
            .orElseThrow(()->new ApiException(HttpStatus.FORBIDDEN,"Access denied"));
    }

    private Profile lock(long id,Long token) {
        if (token==null || token<0) throw ApiException.badRequest("Expected lock token required");
        requireReference("SELECT id FROM requirement_profile WHERE id=? FOR UPDATE",id,"Requirement profile");
        Profile p=profile(id);
        if (token!=p.token()) throw stale();
        return p;
    }

    private Profile profile(long id) {
        return db.query("""
            SELECT p.*,c.slug,a.website_url FROM requirement_profile p
            JOIN exam_catalog_entry c ON c.id=p.catalog_entry_id JOIN exam_authority a ON a.id=c.authority_id
            WHERE p.id=?
            """,(rs,n)->new Profile(id,new ProfileSnapshots.Scope(rs.getString("slug"),rs.getString("cycle_key"),
            rs.getString("session_key"),rs.getString("stage_key")),rs.getString("website_url"),
            rs.getObject("working_revision",Long.class),rs.getString("working_state"),
            rs.getObject("active_version_id",Long.class),rs.getLong("next_revision"),rs.getLong("next_version_no"),
            rs.getLong("lock_token")),id).stream().findFirst().orElseThrow(()->ApiException.notFound("Requirement profile",id));
    }

    private Revision revision(Profile p,long rev) {
        return db.query("SELECT snapshot,created_by,snapshot_sha256 FROM rp_revision WHERE profile_id=? AND revision_no=?",
            (rs,n)->new Revision(rs.getString(1),rs.getLong(2),rs.getBytes(3)),p.id(),rev).stream().findFirst()
            .orElseThrow(()->ApiException.notFound("Draft revision",rev));
    }

    private Detail detail(Profile p) {
        return new Detail(p.id(),p.scope(),p.revision(),p.state(),p.active(),p.token(),
            p.revision()==null?null:snapshots.read(revision(p,p.revision()).json()));
    }

    private void requireReference(String sql,long id,String what) {
        if (db.query(sql,(rs,n)->rs.getLong(1),id).isEmpty()) throw ApiException.notFound(what,id);
    }

    private long insert(String sql,Object... args) {
        var keys = new GeneratedKeyHolder();
        db.update(c->{
            var ps=c.prepareStatement(sql,Statement.RETURN_GENERATED_KEYS);
            for(int i=0;i<args.length;i++) ps.setObject(i+1,args[i]);
            return ps;
        },keys);
        return Objects.requireNonNull(keys.getKey()).longValue();
    }

    private static void expectRevision(Profile p,Long revision) {
        if (revision==null || !Objects.equals(p.revision(),revision)) throw stale();
    }
    private static void expectActive(Profile p,Long active) {
        if (!Objects.equals(p.active(),active)) throw stale();
    }
    private static void requireState(Profile p,String state) {
        if (!p.state().equals(state)) throw ApiException.conflict("This operation requires state "+state);
    }
    private static void changed(int n) { if(n!=1) throw stale(); }
    private static void key(String key,int length,boolean cycle) {
        if (key==null || key.length()>length || !KEY.matcher(key).matches()
                || Set.of("latest","unknown").contains(key) || (cycle && key.equals("none"))) {
            throw invalid("Use explicit canonical exam and scope keys");
        }
    }
    private static long id(Long value) {
        if(value==null || value<=0) throw ApiException.badRequest("Positive id required");
        return value;
    }
    private static String required(String value,int limit,String name) {
        if(value==null || value.isBlank() || value.length()>limit) throw invalid(name+" is required (max "+limit+" characters)");
        return value.strip();
    }
    private static ApiException invalid(String s) { return new ApiException(HttpStatus.UNPROCESSABLE_CONTENT,s); }
    private static ApiException stale() { return ApiException.conflict("Profile changed; reload and review before retrying"); }
    private static String request() { return UUID.randomUUID().toString(); }
}
