package com.examtoolkit.notification;

import com.examtoolkit.admin.AuditService;
import com.fasterxml.jackson.annotation.JsonInclude;
import com.examtoolkit.verification.VerificationOutcome;
import com.examtoolkit.verification.VerificationRecord;
import com.examtoolkit.verification.VerificationService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.PositiveOrZero;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.time.LocalDate;
import java.util.List;

@RestController
public class NotificationController {

    private final NotificationService service;
    private final VerificationService verificationService;
    private final AuditService auditService;

    public NotificationController(NotificationService service, VerificationService verificationService,
                                  AuditService auditService) {
        this.service = service;
        this.verificationService = verificationService;
        this.auditService = auditService;
    }

    public record NotificationRequest(@NotNull Long recruitmentId, @NotBlank String identifier,
                                      @NotBlank String title, Integer examYear, @NotBlank String version,
                                      LocalDate publicationDate, LocalDate effectiveFrom,
                                      LocalDate effectiveTo, String officialUrl) {
    }

    public record NotificationResponse(Long id, Long recruitmentId, String identifier, String title,
                                       Integer examYear, String version, String status,
                                       LocalDate publicationDate, LocalDate effectiveFrom,
                                       LocalDate effectiveTo, String officialUrl,
                                       LocalDate lastReviewedDate, boolean verified,
                                       @JsonInclude(JsonInclude.Include.NON_NULL) Long contentRevision) {
        static NotificationResponse from(Notification n, boolean verified) {
            return from(n, verified, n.getContentRevision());
        }

        static NotificationResponse from(Notification n, boolean verified, Long contentRevision) {
            return new NotificationResponse(n.getId(), n.getRecruitment().getId(), n.getIdentifier(),
                    n.getTitle(), n.getExamYear(), n.getVersion(), n.getStatus().name(),
                    n.getPublicationDate(), n.getEffectiveFrom(), n.getEffectiveTo(), n.getOfficialUrl(),
                    n.getLastReviewedDate(), verified, contentRevision);
        }
    }

    public record SourceRequest(@NotNull OfficialSource.SourceType sourceType, String url,
                                String documentReference, String pageReference, String notes) {
    }

    public record SourceResponse(Long id, Long notificationId, String sourceType, String url,
                                 String documentReference, String pageReference, String notes) {
        static SourceResponse from(OfficialSource s) {
            return new SourceResponse(s.getId(), s.getNotification().getId(), s.getSourceType().name(),
                    s.getUrl(), s.getDocumentReference(), s.getPageReference(), s.getNotes());
        }
    }

    public record VerifyRequest(@NotNull VerificationOutcome outcome, String notes,
                                @NotNull @PositiveOrZero Long contentRevision) {
    }

    public record VerificationResponse(Long id, Long notificationId, String verifiedBy, String outcome,
                                       String notes, String verifiedAt, long contentRevision) {
        static VerificationResponse from(VerificationRecord r) {
            return new VerificationResponse(r.getId(), r.getNotification().getId(), r.getVerifiedBy(),
                    r.getOutcome().name(), r.getNotes(),
                    r.getVerifiedAt() == null ? null : r.getVerifiedAt().toString(), r.getContentRevision());
        }
    }

    // ---------- Public (only PUBLISHED + VERIFIED are visible) ----------

    @GetMapping("/api/public/recruitments/{recruitmentId}/notifications")
    public List<NotificationResponse> publicByRecruitment(@PathVariable Long recruitmentId) {
        return service.publicByRecruitment(recruitmentId).stream()
                .map(n -> NotificationResponse.from(n, true, null)).toList();
    }

    @GetMapping("/api/public/notifications/{id}")
    public NotificationResponse publicGet(@PathVariable Long id) {
        return NotificationResponse.from(service.getPublic(id), true, null);
    }

    @GetMapping("/api/public/notifications/{id}/sources")
    public List<SourceResponse> publicSources(@PathVariable Long id) {
        service.getPublic(id);
        return service.sources(id).stream().map(SourceResponse::from).toList();
    }

    // ---------- Admin ----------

    @GetMapping("/api/admin/notifications")
    @PreAuthorize("hasAnyRole('ADMIN','EDITOR')")
    public List<NotificationResponse> adminList() {
        return service.all().stream()
                .map(n -> NotificationResponse.from(n, service.hasCurrentVerification(n)))
                .toList();
    }

    @GetMapping("/api/admin/recruitments/{recruitmentId}/notifications")
    @PreAuthorize("hasAnyRole('ADMIN','EDITOR')")
    public List<NotificationResponse> adminByRecruitment(@PathVariable Long recruitmentId) {
        return service.adminByRecruitment(recruitmentId).stream()
                .map(n -> NotificationResponse.from(n, service.hasCurrentVerification(n))).toList();
    }

    @PostMapping("/api/admin/notifications")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAnyRole('ADMIN','EDITOR')")
    public NotificationResponse create(@Valid @RequestBody NotificationRequest request) {
        Notification saved = service.create(request.recruitmentId(), request.identifier(), request.title(),
                request.examYear(), request.version(), request.publicationDate(), request.effectiveFrom(),
                request.effectiveTo(), request.officialUrl());
        auditService.record("CREATE", "Notification", saved.getId(), saved.getIdentifier());
        return NotificationResponse.from(saved, false);
    }

    @PutMapping("/api/admin/notifications/{id}")
    @PreAuthorize("hasAnyRole('ADMIN','EDITOR')")
    public NotificationResponse update(@PathVariable Long id, @Valid @RequestBody NotificationRequest request) {
        Notification saved = service.update(id, request.recruitmentId(), request.identifier(), request.title(),
                request.examYear(), request.version(), request.publicationDate(), request.effectiveFrom(),
                request.effectiveTo(), request.officialUrl());
        auditService.record("UPDATE", "Notification", saved.getId(), saved.getIdentifier());
        return NotificationResponse.from(saved, service.hasCurrentVerification(saved));
    }

    @PostMapping("/api/admin/notifications/{id}/sources")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAnyRole('ADMIN','EDITOR')")
    public SourceResponse addSource(@PathVariable Long id, @Valid @RequestBody SourceRequest request) {
        OfficialSource saved = service.addSource(id, request.sourceType(), request.url(),
                request.documentReference(), request.pageReference(), request.notes());
        auditService.record("ADD_SOURCE", "Notification", id, request.sourceType().name());
        return SourceResponse.from(saved);
    }

    @PutMapping("/api/admin/notifications/{id}/sources/{sourceId}")
    @PreAuthorize("hasAnyRole('ADMIN','EDITOR')")
    public SourceResponse updateSource(@PathVariable Long id, @PathVariable Long sourceId,
                                       @Valid @RequestBody SourceRequest request) {
        return SourceResponse.from(service.updateSource(id, sourceId, request.sourceType(), request.url(),
                request.documentReference(), request.pageReference(), request.notes()));
    }

    @GetMapping("/api/admin/notifications/{id}/sources")
    @PreAuthorize("hasAnyRole('ADMIN','EDITOR')")
    public List<SourceResponse> adminSources(@PathVariable Long id) {
        service.get(id);
        return service.sources(id).stream().map(SourceResponse::from).toList();
    }

    @PostMapping("/api/admin/notifications/{id}/verify")
    @PreAuthorize("hasAnyRole('ADMIN','EDITOR')")
    public VerificationResponse verify(@PathVariable Long id, @Valid @RequestBody VerifyRequest request,
                                       Authentication authentication) {
        VerificationRecord record = verificationService.verify(id, authentication.getName(),
                request.outcome(), request.notes(), request.contentRevision());
        return VerificationResponse.from(record);
    }

    @GetMapping("/api/admin/notifications/{id}/verifications")
    @PreAuthorize("hasAnyRole('ADMIN','EDITOR')")
    public List<VerificationResponse> verificationHistory(@PathVariable Long id) {
        service.get(id);
        return verificationService.history(id).stream().map(VerificationResponse::from).toList();
    }

    @PostMapping("/api/admin/notifications/{id}/publish")
    @PreAuthorize("hasRole('ADMIN')")
    public NotificationResponse publish(@PathVariable Long id) {
        Notification saved = service.publish(id);
        auditService.record("PUBLISH", "Notification", saved.getId(), saved.getIdentifier());
        return NotificationResponse.from(saved, true);
    }

    @PostMapping("/api/admin/notifications/{id}/supersede")
    @PreAuthorize("hasRole('ADMIN')")
    public NotificationResponse supersede(@PathVariable Long id) {
        Notification saved = service.supersede(id);
        auditService.record("SUPERSEDE", "Notification", saved.getId(), saved.getIdentifier());
        return NotificationResponse.from(saved, true);
    }
}
