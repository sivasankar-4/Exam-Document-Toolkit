package com.examtoolkit.examination;

import com.examtoolkit.admin.AuditService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
public class ExaminationController {

    private final ExaminationService service;
    private final AuditService auditService;

    public ExaminationController(ExaminationService service, AuditService auditService) {
        this.service = service;
        this.auditService = auditService;
    }

    public record ExaminationRequest(@NotNull Long authorityId, @NotBlank String name, String code,
                                     @NotBlank String category, String description) {
    }

    public record ExaminationResponse(Long id, Long authorityId, String authorityName, String name,
                                      String code, String category, String description) {
        static ExaminationResponse from(Examination e) {
            return new ExaminationResponse(e.getId(), e.getAuthority().getId(), e.getAuthority().getName(),
                    e.getName(), e.getCode(), e.getCategory(), e.getDescription());
        }
    }

    @GetMapping("/api/public/examinations")
    public List<ExaminationResponse> publicList(
            @RequestParam(required = false) String query,
            @RequestParam(required = false) String category,
            @RequestParam(required = false) Long authorityId) {
        List<Examination> result;
        if (authorityId != null) {
            result = service.byAuthority(authorityId);
        } else if (category != null && !category.isBlank()) {
            result = service.byCategory(category);
        } else {
            result = service.search(query);
        }
        return result.stream().map(ExaminationResponse::from).toList();
    }

    @GetMapping("/api/public/examinations/{id}")
    public ExaminationResponse publicGet(@PathVariable Long id) {
        return ExaminationResponse.from(service.get(id));
    }

    @PostMapping("/api/admin/examinations")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAnyRole('ADMIN','EDITOR')")
    public ExaminationResponse create(@Valid @RequestBody ExaminationRequest request) {
        Examination saved = service.create(request.authorityId(), request.name(), request.code(),
                request.category(), request.description());
        auditService.record("CREATE", "Examination", saved.getId(), saved.getName());
        return ExaminationResponse.from(saved);
    }

    @PutMapping("/api/admin/examinations/{id}")
    @PreAuthorize("hasAnyRole('ADMIN','EDITOR')")
    public ExaminationResponse update(@PathVariable Long id, @Valid @RequestBody ExaminationRequest request) {
        Examination saved = service.update(id, request.authorityId(), request.name(), request.code(),
                request.category(), request.description());
        auditService.record("UPDATE", "Examination", saved.getId(), saved.getName());
        return ExaminationResponse.from(saved);
    }

    @DeleteMapping("/api/admin/examinations/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("hasRole('ADMIN')")
    public void delete(@PathVariable Long id) {
        service.delete(id);
        auditService.record("DELETE", "Examination", id, null);
    }
}
