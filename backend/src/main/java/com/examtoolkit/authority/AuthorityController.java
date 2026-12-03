package com.examtoolkit.authority;

import com.examtoolkit.admin.AuditService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
public class AuthorityController {

    private final AuthorityService service;
    private final AuditService auditService;

    public AuthorityController(AuthorityService service, AuditService auditService) {
        this.service = service;
        this.auditService = auditService;
    }

    public record AuthorityRequest(@NotBlank String name, String shortName, String websiteUrl,
                                   String description) {
    }

    public record AuthorityResponse(Long id, String name, String shortName, String websiteUrl,
                                    String description) {
        static AuthorityResponse from(ExamAuthority a) {
            return new AuthorityResponse(a.getId(), a.getName(), a.getShortName(), a.getWebsiteUrl(),
                    a.getDescription());
        }
    }

    @GetMapping("/api/public/authorities")
    public List<AuthorityResponse> publicList() {
        return service.list().stream().map(AuthorityResponse::from).toList();
    }

    @GetMapping("/api/public/authorities/{id}")
    public AuthorityResponse publicGet(@PathVariable Long id) {
        return AuthorityResponse.from(service.get(id));
    }

    @GetMapping("/api/admin/authorities")
    @PreAuthorize("hasAnyRole('ADMIN','EDITOR')")
    public List<AuthorityResponse> adminList() {
        return publicList();
    }

    @PostMapping("/api/admin/authorities")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAnyRole('ADMIN','EDITOR')")
    public AuthorityResponse create(@Valid @RequestBody AuthorityRequest request) {
        ExamAuthority saved = service.create(request.name(), request.shortName(), request.websiteUrl(),
                request.description());
        auditService.record("CREATE", "ExamAuthority", saved.getId(), saved.getName());
        return AuthorityResponse.from(saved);
    }

    @PutMapping("/api/admin/authorities/{id}")
    @PreAuthorize("hasAnyRole('ADMIN','EDITOR')")
    public AuthorityResponse update(@PathVariable Long id, @Valid @RequestBody AuthorityRequest request) {
        ExamAuthority saved = service.update(id, request.name(), request.shortName(), request.websiteUrl(),
                request.description());
        auditService.record("UPDATE", "ExamAuthority", saved.getId(), saved.getName());
        return AuthorityResponse.from(saved);
    }

    @DeleteMapping("/api/admin/authorities/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("hasRole('ADMIN')")
    public void delete(@PathVariable Long id) {
        service.delete(id);
        auditService.record("DELETE", "ExamAuthority", id, null);
    }
}
