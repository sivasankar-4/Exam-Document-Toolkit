package com.examtoolkit.verification;

import com.examtoolkit.common.ApiException;
import com.examtoolkit.notification.Notification;
import com.examtoolkit.notification.NotificationRepository;
import com.examtoolkit.notification.NotificationStatus;
import com.examtoolkit.notification.PublicationRequirements;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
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

    public VerificationService(VerificationRecordRepository recordRepository,
                               NotificationRepository notificationRepository) {
        this.recordRepository = recordRepository;
        this.notificationRepository = notificationRepository;
    }

    public List<VerificationRecord> history(Long notificationId) {
        return recordRepository.findByNotificationIdOrderByVerifiedAtDescIdDesc(notificationId);
    }

    @Transactional
    public VerificationRecord verify(Long notificationId, String verifiedBy, VerificationOutcome outcome,
                                     String notes) {
        Notification notification = notificationRepository.findById(notificationId)
                .orElseThrow(() -> ApiException.notFound("Notification", notificationId));
        if (notification.getStatus() == NotificationStatus.SUPERSEDED) {
            throw ApiException.conflict("A superseded notification cannot be verified");
        }
        if (outcome == VerificationOutcome.VERIFIED) {
            PublicationRequirements.requireOfficialDetails(notification);
        }
        VerificationRecord record = recordRepository.save(
                new VerificationRecord(notification, verifiedBy, outcome, notes));
        notification.setLastReviewedDate(LocalDate.now());
        if (outcome == VerificationOutcome.VERIFIED && notification.getStatus() == NotificationStatus.DRAFT) {
            notification.setStatus(NotificationStatus.VERIFIED);
        }
        notificationRepository.save(notification);
        return record;
    }
}
