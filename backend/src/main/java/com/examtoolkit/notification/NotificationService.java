package com.examtoolkit.notification;

import com.examtoolkit.common.ApiException;
import com.examtoolkit.recruitment.Recruitment;
import com.examtoolkit.recruitment.RecruitmentService;
import com.examtoolkit.verification.VerificationOutcome;
import com.examtoolkit.verification.VerificationRecordRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.util.List;

@Service
@Transactional(readOnly = true)
public class NotificationService {

    private final NotificationRepository repository;
    private final OfficialSourceRepository sourceRepository;
    private final VerificationRecordRepository verificationRepository;
    private final RecruitmentService recruitmentService;

    public NotificationService(NotificationRepository repository,
                               OfficialSourceRepository sourceRepository,
                               VerificationRecordRepository verificationRepository,
                               RecruitmentService recruitmentService) {
        this.repository = repository;
        this.sourceRepository = sourceRepository;
        this.verificationRepository = verificationRepository;
        this.recruitmentService = recruitmentService;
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

    /**
     * Public visibility rule (blueprint §4): only PUBLISHED notifications whose
     * latest verification record is VERIFIED may be presented as current official presets.
     */
    public boolean isPublic(Notification notification) {
        return notification.getStatus() == NotificationStatus.PUBLISHED
                && hasCurrentVerification(notification.getId());
    }

    public boolean hasCurrentVerification(Long notificationId) {
        return verificationRepository.findFirstByNotificationIdOrderByVerifiedAtDescIdDesc(notificationId)
                .filter(record -> record.getOutcome() == VerificationOutcome.VERIFIED)
                .isPresent();
    }

    public List<Notification> publicByRecruitment(Long recruitmentId) {
        return repository.findWithLatestVerification(recruitmentId, NotificationStatus.PUBLISHED,
                VerificationOutcome.VERIFIED);
    }

    public Notification getPublic(Long id) {
        Notification notification = get(id);
        if (!isPublic(notification)) {
            throw ApiException.notFound("Notification", id);
        }
        return notification;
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
        Notification notification = get(id);
        if (notification.getStatus() == NotificationStatus.PUBLISHED
                || notification.getStatus() == NotificationStatus.SUPERSEDED) {
            throw ApiException.conflict(
                    "Published/superseded notifications are immutable; create a new version instead");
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
        return repository.save(notification);
    }

    @Transactional
    public OfficialSource addSource(Long notificationId, OfficialSource.SourceType sourceType, String url,
                                    String documentReference, String pageReference, String notes) {
        Notification notification = get(notificationId);
        return sourceRepository.save(new OfficialSource(notification, sourceType, url, documentReference,
                pageReference, notes));
    }

    /** VERIFIED → PUBLISHED. Requires a VERIFIED verification record. */
    @Transactional
    public Notification publish(Long id) {
        Notification notification = get(id);
        if (notification.getStatus() != NotificationStatus.VERIFIED) {
            throw ApiException.conflict("Only a VERIFIED notification can be published (current: "
                    + notification.getStatus() + ")");
        }
        if (!hasCurrentVerification(id)) {
            throw ApiException.conflict("The latest verification must be VERIFIED before publishing");
        }
        notification.setStatus(NotificationStatus.PUBLISHED);
        return repository.save(notification);
    }

    /** PUBLISHED → SUPERSEDED. History is preserved; nothing is overwritten. */
    @Transactional
    public Notification supersede(Long id) {
        Notification notification = get(id);
        if (notification.getStatus() != NotificationStatus.PUBLISHED) {
            throw ApiException.conflict("Only a PUBLISHED notification can be superseded (current: "
                    + notification.getStatus() + ")");
        }
        notification.setStatus(NotificationStatus.SUPERSEDED);
        return repository.save(notification);
    }
}
