package com.examtoolkit.recruitment;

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
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
public class RecruitmentController {

    private final RecruitmentService service;
    private final AuditService auditService;

    public RecruitmentController(RecruitmentService service, AuditService auditService) {
        this.service = service;
        this.auditService = auditService;
    }

    public record RecruitmentRequest(@NotNull Long examinationId, @NotBlank String name, Integer examYear,
                                     String description) {
    }

    public record RecruitmentResponse(Long id, Long examinationId, String name, Integer examYear,
                                      String description) {
        static RecruitmentResponse from(Recruitment r) {
            return new RecruitmentResponse(r.getId(), r.getExamination().getId(), r.getName(),
                    r.getExamYear(), r.getDescription());
        }
    }

    @GetMapping("/api/public/examinations/{examinationId}/recruitments")
    public List<RecruitmentResponse> publicByExamination(@PathVariable Long examinationId) {
        return service.publicByExamination(examinationId).stream().map(RecruitmentResponse::from).toList();
    }

    @GetMapping("/api/public/recruitments/{id}")
    public RecruitmentResponse publicGet(@PathVariable Long id) {
        return RecruitmentResponse.from(service.getPublic(id));
    }

    @GetMapping("/api/admin/examinations/{examinationId}/recruitments")
    @PreAuthorize("hasAnyRole('ADMIN','EDITOR')")
    public List<RecruitmentResponse> adminByExamination(@PathVariable Long examinationId) {
        return service.byExamination(examinationId).stream().map(RecruitmentResponse::from).toList();
    }

    @PostMapping("/api/admin/recruitments")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAnyRole('ADMIN','EDITOR')")
    public RecruitmentResponse create(@Valid @RequestBody RecruitmentRequest request) {
        Recruitment saved = service.create(request.examinationId(), request.name(), request.examYear(),
                request.description());
        auditService.record("CREATE", "Recruitment", saved.getId(), saved.getName());
        return RecruitmentResponse.from(saved);
    }

    @PutMapping("/api/admin/recruitments/{id}")
    @PreAuthorize("hasAnyRole('ADMIN','EDITOR')")
    public RecruitmentResponse update(@PathVariable Long id, @Valid @RequestBody RecruitmentRequest request) {
        Recruitment saved = service.update(id, request.examinationId(), request.name(), request.examYear(),
                request.description());
        auditService.record("UPDATE", "Recruitment", saved.getId(), saved.getName());
        return RecruitmentResponse.from(saved);
    }

    @DeleteMapping("/api/admin/recruitments/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("hasRole('ADMIN')")
    public void delete(@PathVariable Long id) {
        service.delete(id);
        auditService.record("DELETE", "Recruitment", id, null);
    }
}
