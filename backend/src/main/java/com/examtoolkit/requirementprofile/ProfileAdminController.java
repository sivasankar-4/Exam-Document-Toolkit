package com.examtoolkit.requirementprofile;

import com.examtoolkit.common.ApiException;
import org.springframework.dao.TransientDataAccessException;
import org.springframework.http.HttpStatus;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api/admin/model-b")
@PreAuthorize("hasAnyRole('ADMIN','EDITOR')")
public class ProfileAdminController {
    private final ProfileWorkflow workflow;
    public ProfileAdminController(ProfileWorkflow workflow) { this.workflow = workflow; }

    @GetMapping("/catalog") public Object catalog() { return workflow.catalog(); }
    @PostMapping("/catalog") public ResponseEntity<?> catalog(@RequestBody ProfileWorkflow.CatalogInput body) {
        return ResponseEntity.status(201).body(Map.of("id",workflow.createCatalog(body)));
    }
    @GetMapping("/profiles") public Object profiles(@RequestParam(defaultValue="0") long after) {
        return workflow.profiles(after);
    }
    @GetMapping("/profiles/{id}") public Object profile(@PathVariable long id) { return workflow.detail(id); }
    @GetMapping("/profiles/{id}/events") public Object events(@PathVariable long id,@RequestParam(defaultValue="0") long after) {
        return workflow.history(id,after);
    }
    @GetMapping("/profiles/{id}/versions") public Object versions(@PathVariable long id,@RequestParam(defaultValue="0") long after) {
        return workflow.versions(id,after);
    }
    @GetMapping("/profiles/{id}/versions/{versionId}") public Object version(@PathVariable long id,@PathVariable long versionId) {
        return workflow.version(id,versionId);
    }
    @PostMapping("/profiles") public ResponseEntity<?> create(@RequestBody ProfileWorkflow.ScopeInput body) {
        return ResponseEntity.status(201).body(workflow.create(body));
    }
    @PutMapping("/profiles/{id}/draft") public Object edit(@PathVariable long id,@RequestBody ProfileWorkflow.Change body) {
        return workflow.edit(id,body);
    }
    @PostMapping("/profiles/{id}/fork") public Object fork(@PathVariable long id,@RequestBody ProfileWorkflow.Fork body) {
        return workflow.fork(id,body);
    }
    @PostMapping("/profiles/{id}/rebase") public Object rebase(@PathVariable long id,@RequestBody ProfileWorkflow.Review body) {
        return workflow.rebase(id,body);
    }
    @PostMapping("/profiles/{id}/submit") public Object submit(@PathVariable long id,@RequestBody ProfileWorkflow.Review body) {
        return workflow.submit(id,body);
    }
    @PostMapping("/profiles/{id}/return") public Object returnDraft(@PathVariable long id,@RequestBody ProfileWorkflow.Review body) {
        return workflow.returnDraft(id,body);
    }
    @PostMapping("/profiles/{id}/approve") public Object approve(@PathVariable long id,@RequestBody ProfileWorkflow.Review body) {
        return workflow.approve(id,body);
    }
    @PostMapping("/profiles/{id}/activate")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<?> activate(@PathVariable long id,@RequestBody ProfileWorkflow.Release body) {
        var result = workflow.activate(id,body);
        if (result.refusal()!=null) {
            throw new ApiException(HttpStatus.UNPROCESSABLE_CONTENT,result.refusal());
        }
        return ResponseEntity.status(201).body(result.detail());
    }
    @PostMapping("/profiles/{id}/withdraw")
    @PreAuthorize("hasRole('ADMIN')")
    public Object withdraw(@PathVariable long id,@RequestBody ProfileWorkflow.Release body) {
        return workflow.withdraw(id,body);
    }
    @GetMapping("/legacy-mappings/{id}") public Object mappings(@PathVariable long id) { return workflow.mappings(id); }
    @PostMapping("/legacy-mappings/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    public Object mapping(@PathVariable long id,@RequestBody ProfileWorkflow.Mapping body) {
        return Map.of("id",workflow.map(id,body));
    }
    @ExceptionHandler(TransientDataAccessException.class)
    public ResponseEntity<?> transientFailure() {
        return ResponseEntity.status(503).cacheControl(CacheControl.noStore())
            .body(Map.of("message","Profile temporarily unavailable; reload before retrying"));
    }
}

