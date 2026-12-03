package com.examtoolkit.notification;

import com.examtoolkit.verification.VerificationOutcome;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;

public interface NotificationRepository extends JpaRepository<Notification, Long> {
    boolean existsByIdentifierAndVersion(String identifier, String version);
    boolean existsByIdentifierAndVersionAndIdNot(String identifier, String version, Long id);
    List<Notification> findByRecruitmentId(Long recruitmentId);
    @Query("""
            select n from Notification n
            where n.recruitment.id = :recruitmentId and n.status = :status
              and exists (
                select r.id from VerificationRecord r
                where r.notification = n and r.outcome = :outcome
                  and not exists (
                    select newer.id from VerificationRecord newer
                    where newer.notification = n
                      and (newer.verifiedAt > r.verifiedAt
                        or (newer.verifiedAt = r.verifiedAt and newer.id > r.id))
                  )
              )
            """)
    List<Notification> findWithLatestVerification(@Param("recruitmentId") Long recruitmentId,
                                                  @Param("status") NotificationStatus status,
                                                  @Param("outcome") VerificationOutcome outcome);
}
