package com.examtoolkit.specification;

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
public class SpecificationController {

    private final SpecificationService service;
    private final AuditService auditService;

    public SpecificationController(SpecificationService service, AuditService auditService) {
        this.service = service;
        this.auditService = auditService;
    }

    public record DocumentTypeRequest(@NotBlank String code, @NotBlank String name, String description) {
    }

    public record DocumentTypeResponse(Long id, String code, String name, String description) {
        static DocumentTypeResponse from(DocumentType t) {
            return new DocumentTypeResponse(t.getId(), t.getCode(), t.getName(), t.getDescription());
        }
    }

    public record RequirementRequest(
            @NotNull Long documentTypeId,
            Boolean mandatory,
            String acceptedInputFormats,
            String outputFormat,
            Long minSizeBytes,
            Long maxSizeBytes,
            Integer widthPx,
            Integer heightPx,
            Integer minWidthPx,
            Integer maxWidthPx,
            Integer minHeightPx,
            Integer maxHeightPx,
            String aspectRatio,
            String backgroundRule,
            String additionalInstructions,
            String sourceReference,
            Boolean needsReview,
            Integer displayOrder) {

        SpecificationService.RequirementFields toFields() {
            return new SpecificationService.RequirementFields(Boolean.TRUE.equals(mandatory), acceptedInputFormats, outputFormat,
                    minSizeBytes, maxSizeBytes, widthPx, heightPx, minWidthPx, maxWidthPx, minHeightPx,
                    maxHeightPx, aspectRatio, backgroundRule, additionalInstructions, sourceReference,
                    Boolean.TRUE.equals(needsReview), displayOrder == null ? 0 : displayOrder);
        }
    }

    public record RequirementResponse(
            Long id, Long notificationId, Long documentTypeId, String documentTypeCode,
            String documentTypeName, boolean mandatory, String acceptedInputFormats, String outputFormat,
            Long minSizeBytes, Long maxSizeBytes, Integer widthPx, Integer heightPx, Integer minWidthPx,
            Integer maxWidthPx, Integer minHeightPx, Integer maxHeightPx, String aspectRatio,
            String backgroundRule, String additionalInstructions, String sourceReference,
            boolean needsReview, int displayOrder) {

        static RequirementResponse from(DocumentRequirement r) {
            return new RequirementResponse(r.getId(), r.getNotification().getId(),
                    r.getDocumentType().getId(), r.getDocumentType().getCode(), r.getDocumentType().getName(),
                    r.isMandatory(), r.getAcceptedInputFormats(), r.getOutputFormat(), r.getMinSizeBytes(),
                    r.getMaxSizeBytes(), r.getWidthPx(), r.getHeightPx(), r.getMinWidthPx(),
                    r.getMaxWidthPx(), r.getMinHeightPx(), r.getMaxHeightPx(), r.getAspectRatio(),
                    r.getBackgroundRule(), r.getAdditionalInstructions(), r.getSourceReference(),
                    r.isNeedsReview(), r.getDisplayOrder());
        }
    }

    // ---------- Public ----------

    @GetMapping("/api/public/document-types")
    public List<DocumentTypeResponse> publicTypes() {
        return service.listTypes().stream().map(DocumentTypeResponse::from).toList();
    }

    @GetMapping("/api/public/notifications/{notificationId}/requirements")
    public List<RequirementResponse> publicRequirements(@PathVariable Long notificationId) {
        return service.publicRequirementsFor(notificationId).stream()
                .map(RequirementResponse::from).toList();
    }

    // ---------- Admin ----------

    @PostMapping("/api/admin/document-types")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAnyRole('ADMIN','EDITOR')")
    public DocumentTypeResponse createType(@Valid @RequestBody DocumentTypeRequest request) {
        DocumentType saved = service.createType(request.code(), request.name(), request.description());
        auditService.record("CREATE", "DocumentType", saved.getId(), saved.getCode());
        return DocumentTypeResponse.from(saved);
    }

    @PutMapping("/api/admin/document-types/{id}")
    @PreAuthorize("hasAnyRole('ADMIN','EDITOR')")
    public DocumentTypeResponse updateType(@PathVariable Long id,
                                           @Valid @RequestBody DocumentTypeRequest request) {
        DocumentType saved = service.updateType(id, request.code(), request.name(), request.description());
        auditService.record("UPDATE", "DocumentType", saved.getId(), saved.getCode());
        return DocumentTypeResponse.from(saved);
    }

    @GetMapping("/api/admin/notifications/{notificationId}/requirements")
    @PreAuthorize("hasAnyRole('ADMIN','EDITOR')")
    public List<RequirementResponse> adminRequirements(@PathVariable Long notificationId) {
        return service.requirementsFor(notificationId).stream().map(RequirementResponse::from).toList();
    }

    @PostMapping("/api/admin/notifications/{notificationId}/requirements")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAnyRole('ADMIN','EDITOR')")
    public RequirementResponse createRequirement(@PathVariable Long notificationId,
                                                 @Valid @RequestBody RequirementRequest request) {
        DocumentRequirement saved = service.createRequirement(notificationId, request.documentTypeId(),
                request.toFields());
        auditService.record("CREATE", "DocumentRequirement", saved.getId(),
                "notification=" + notificationId);
        return RequirementResponse.from(saved);
    }

    @PutMapping("/api/admin/requirements/{id}")
    @PreAuthorize("hasAnyRole('ADMIN','EDITOR')")
    public RequirementResponse updateRequirement(@PathVariable Long id,
                                                 @Valid @RequestBody RequirementRequest request) {
        DocumentRequirement saved = service.updateRequirement(id, request.documentTypeId(),
                request.toFields());
        auditService.record("UPDATE", "DocumentRequirement", saved.getId(), null);
        return RequirementResponse.from(saved);
    }

    @DeleteMapping("/api/admin/requirements/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("hasRole('ADMIN')")
    public void deleteRequirement(@PathVariable Long id) {
        service.deleteRequirement(id);
        auditService.record("DELETE", "DocumentRequirement", id, null);
    }
}
