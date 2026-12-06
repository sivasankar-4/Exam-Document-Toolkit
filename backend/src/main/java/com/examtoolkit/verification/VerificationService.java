package com.examtoolkit.verification;

import com.examtoolkit.admin.AuditService;
import com.examtoolkit.common.ApiException;
import com.examtoolkit.notification.NotificationService;
import com.examtoolkit.notification.Notification;
import com.examtoolkit.notification.NotificationRepository;
import com.examtoolkit.notification.NotificationStatus;
import com.examtoolkit.notification.PublicationRequirements;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

/**
 * Records verification outcomes against official sources.
 * A VERIFIED outcome moves a DRAFT notification to VERIFIED status.
 * Ambiguous rules must be recorded as NEEDS_REVIEW — never guessed (blueprint §14).
 */
@Service
@Transactional(readOnly = true)
public class VerificationService {

    private final VerificationRecordRepository recordRepository;
    private final NotificationRepository notificationRepository;
    private final AuditService auditService;

    public VerificationService(VerificationRecordRepository recordRepository,
                               NotificationRepository notificationRepository, AuditService auditService) {
        this.recordRepository = recordRepository;
        this.notificationRepository = notificationRepository;
        this.auditService = auditService;
    }

    public List<VerificationRecord> history(Long notificationId) {
        return recordRepository.findByNotificationIdOrderByVerifiedAtDescIdDesc(notificationId);
    }

    @Transactional
    public VerificationRecord verify(Long notificationId, String verifiedBy, VerificationOutcome outcome,
                                     String notes, long expectedRevision) {
        Notification notification = notificationRepository.findForUpdate(notificationId)
                .orElseThrow(() -> ApiException.notFound("Notification", notificationId));
        if (notification.getStatus() == NotificationStatus.SUPERSEDED) {
            throw ApiException.conflict("A superseded notification cannot be verified");
        }
        if (notification.getContentRevision() != expectedRevision) {
            throw ApiException.conflict("Notification content changed. Reload and review it again before recording verification");
        }
        if (outcome == VerificationOutcome.VERIFIED) {
            PublicationRequirements.requireOfficialDetails(notification);
        }
        VerificationRecord record = recordRepository.save(
                new VerificationRecord(notification, verifiedBy, outcome, notes));
        if (notification.getStatus() != NotificationStatus.PUBLISHED) {
            notification.setLastReviewedDate(NotificationService.officialDateToday());
            notification.setStatus(outcome == VerificationOutcome.VERIFIED
                    ? NotificationStatus.VERIFIED : NotificationStatus.DRAFT);
        }
        auditService.record("VERIFY", "Notification", notificationId,
                outcome.name() + "; revision=" + expectedRevision);
        return record;
    }
}
