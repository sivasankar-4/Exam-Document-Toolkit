package com.examtoolkit.verification;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface VerificationRecordRepository extends JpaRepository<VerificationRecord, Long> {
    List<VerificationRecord> findByNotificationIdOrderByVerifiedAtDescIdDesc(Long notificationId);
    Optional<VerificationRecord> findFirstByNotificationIdOrderByVerifiedAtDescIdDesc(Long notificationId);
}
