package com.examtoolkit.notification;

import com.examtoolkit.admin.AuditService;
import com.examtoolkit.common.ApiException;
import com.examtoolkit.recruitment.Recruitment;
import com.examtoolkit.recruitment.RecruitmentService;
import com.examtoolkit.verification.VerificationOutcome;
import com.examtoolkit.verification.VerificationRecordRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.ZoneId;
import java.util.List;
import java.util.Objects;

@Service
@Transactional(readOnly = true)
public class NotificationService {

    private final NotificationRepository repository;
    private final OfficialSourceRepository sourceRepository;
    private final VerificationRecordRepository verificationRepository;
    private final RecruitmentService recruitmentService;
    private final AuditService auditService;

    public NotificationService(NotificationRepository repository,
                               OfficialSourceRepository sourceRepository,
                               VerificationRecordRepository verificationRepository,
                               RecruitmentService recruitmentService, AuditService auditService) {
        this.repository = repository;
        this.sourceRepository = sourceRepository;
        this.verificationRepository = verificationRepository;
        this.recruitmentService = recruitmentService;
        this.auditService = auditService;
    }

    public Notification get(Long id) {
        return repository.findById(id).orElseThrow(() -> ApiException.notFound("Notification", id));
    }

    public List<Notification> adminByRecruitment(Long recruitmentId) {
        return repository.findByRecruitmentId(recruitmentId);
    }

    public List<Notification> all() {
        return repository.findAll();
    }

    private static final ZoneId OFFICIAL_RELEASE_ZONE = ZoneId.of("Asia/Kolkata");

    public static LocalDate officialDateToday() {
        return LocalDate.now(OFFICIAL_RELEASE_ZONE);
    }

    public boolean hasCurrentVerification(Notification notification) {
        return verificationRepository.findFirstByNotificationIdOrderByVerifiedAtDescIdDesc(notification.getId())
                .filter(record -> record.getOutcome() == VerificationOutcome.VERIFIED
                        && record.getContentRevision() == notification.getContentRevision())
                .isPresent();
    }

    public List<Notification> publicByRecruitment(Long recruitmentId) {
        return repository.findPublicByRecruitment(recruitmentId, officialDateToday());
    }

    public Notification getPublic(Long id) {
        return repository.findPublicById(id, officialDateToday())
                .orElseThrow(() -> ApiException.notFound("Notification", id));
    }

    public List<OfficialSource> sources(Long notificationId) {
        return sourceRepository.findByNotificationId(notificationId);
    }

    @Transactional
    public Notification create(Long recruitmentId, String identifier, String title, Integer examYear,
                               String version, LocalDate publicationDate, LocalDate effectiveFrom,
                               LocalDate effectiveTo, String officialUrl) {
        Recruitment recruitment = recruitmentService.get(recruitmentId);
        if (repository.existsByIdentifierAndVersion(identifier, version)) {
            throw ApiException.conflict("This notification version already exists");
        }
        return repository.save(new Notification(recruitment, identifier, title, examYear, version,
                publicationDate, effectiveFrom, effectiveTo, officialUrl));
    }

    @Transactional
    public Notification update(Long id, Long recruitmentId, String identifier, String title, Integer examYear,
                               String version, LocalDate publicationDate, LocalDate effectiveFrom,
                               LocalDate effectiveTo, String officialUrl) {
        Notification notification = lockEditable(id);
        if (Objects.equals(notification.getRecruitment().getId(), recruitmentId)
                && Objects.equals(notification.getIdentifier(), identifier)
                && Objects.equals(notification.getTitle(), title)
                && Objects.equals(notification.getExamYear(), examYear)
                && Objects.equals(notification.getVersion(), version)
                && Objects.equals(notification.getPublicationDate(), publicationDate)
                && Objects.equals(notification.getEffectiveFrom(), effectiveFrom)
                && Objects.equals(notification.getEffectiveTo(), effectiveTo)
                && Objects.equals(notification.getOfficialUrl(), officialUrl)) {
            return notification;
        }
        if (repository.existsByIdentifierAndVersionAndIdNot(identifier, version, id)) {
            throw ApiException.conflict("This notification version already exists");
        }
        notification.setRecruitment(recruitmentService.get(recruitmentId));
        notification.setIdentifier(identifier);
        notification.setTitle(title);
        notification.setExamYear(examYear);
        notification.setVersion(version);
        notification.setPublicationDate(publicationDate);
        notification.setEffectiveFrom(effectiveFrom);
        notification.setEffectiveTo(effectiveTo);
        notification.setOfficialUrl(officialUrl);
        recordContentChange(notification, "notice fields");
        return repository.save(notification);
    }

    @Transactional
    public OfficialSource addSource(Long notificationId, OfficialSource.SourceType sourceType, String url,
                                    String documentReference, String pageReference, String notes) {
        Notification notification = lockEditable(notificationId);
        OfficialSource source = sourceRepository.save(new OfficialSource(notification, sourceType, url,
                documentReference, pageReference, notes));
        recordContentChange(notification, "citation added");
        return source;
    }

    @Transactional
    public OfficialSource updateSource(Long notificationId, Long sourceId, OfficialSource.SourceType sourceType,
                                       String url, String documentReference, String pageReference, String notes) {
        Notification notification = lockEditable(notificationId);
        OfficialSource source = sourceRepository.findByIdAndNotificationId(sourceId, notificationId)
                .orElseThrow(() -> ApiException.notFound("Official source", sourceId));
        if (source.update(sourceType, url, documentReference, pageReference, notes)) {
            recordContentChange(notification, "citation edited");
            auditService.record("UPDATE_SOURCE", "Notification", notificationId, "citation=" + sourceId);
        }
        return source;
    }

    @Transactional(propagation = Propagation.MANDATORY)
    public Notification lockEditable(Long id) {
        Notification notification = lock(id);
        if (notification.getStatus() == NotificationStatus.PUBLISHED
                || notification.getStatus() == NotificationStatus.SUPERSEDED) {
            throw ApiException.conflict(
                    "Published/superseded notifications and their content are immutable; create a new version instead");
        }
        return notification;
    }

    /** Call under the notification write lock, in the same transaction as the content edit. */
    @Transactional(propagation = Propagation.MANDATORY)
    public void recordContentChange(Notification notification, String reason) {
        boolean wasVerified = notification.getStatus() == NotificationStatus.VERIFIED;
        notification.advanceContentRevision();
        if (wasVerified) {
            auditService.record("INVALIDATE_VERIFICATION", "Notification", notification.getId(),
                    reason + "; revision=" + notification.getContentRevision());
        }
    }

    private Notification lock(Long id) {
        return repository.findForUpdate(id).orElseThrow(() -> ApiException.notFound("Notification", id));
    }

    /** VERIFIED → PUBLISHED. Requires a VERIFIED verification record. */
    @Transactional
    public Notification publish(Long id) {
        Notification notification = lock(id);
        if (notification.getStatus() != NotificationStatus.VERIFIED) {
            throw ApiException.conflict("Only a VERIFIED notification can be published (current: "
                    + notification.getStatus() + ")");
        }
        if (!hasCurrentVerification(notification)) {
            throw ApiException.conflict("The latest verification must be VERIFIED for the current content revision before publishing");
        }
        PublicationRequirements.requireOfficialDetails(notification);
        notification.setStatus(NotificationStatus.PUBLISHED);
        return repository.save(notification);
    }

    /** PUBLISHED → SUPERSEDED. History is preserved; nothing is overwritten. */
    @Transactional
    public Notification supersede(Long id) {
        Notification notification = lock(id);
        if (notification.getStatus() != NotificationStatus.PUBLISHED) {
            throw ApiException.conflict("Only a PUBLISHED notification can be superseded (current: "
                    + notification.getStatus() + ")");
        }
        notification.setStatus(NotificationStatus.SUPERSEDED);
        return repository.save(notification);
    }
}
