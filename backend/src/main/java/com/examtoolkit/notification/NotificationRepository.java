package com.examtoolkit.notification;

import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

public interface NotificationRepository extends JpaRepository<Notification, Long> {
    boolean existsByIdentifierAndVersion(String identifier, String version);
    boolean existsByIdentifierAndVersionAndIdNot(String identifier, String version, Long id);
    List<Notification> findByRecruitmentId(Long recruitmentId);
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select n from Notification n where n.id = :id")
    Optional<Notification> findForUpdate(@Param("id") Long id);

    // Shared public read predicate. Every use binds :today using the India release date.
    String PUBLIC_PREDICATE = """
            n.status = com.examtoolkit.notification.NotificationStatus.PUBLISHED
            and n.publicationDate <= :today
            and lower(n.officialUrl) like 'https://%'
            and exists (
                select r.id from VerificationRecord r
                where r.notification = n
                  and r.contentRevision = n.contentRevision
                  and r.outcome = com.examtoolkit.verification.VerificationOutcome.VERIFIED
                  and not exists (
                    select newer.id from VerificationRecord newer
                    where newer.notification = n
                      and (newer.verifiedAt > r.verifiedAt
                        or (newer.verifiedAt = r.verifiedAt and newer.id > r.id))
                  )
            )
            """;

    @Query("select n from Notification n where n.recruitment.id = :recruitmentId and " + PUBLIC_PREDICATE)
    List<Notification> findPublicByRecruitment(@Param("recruitmentId") Long recruitmentId,
                                                @Param("today") LocalDate today);

    @Query("select n from Notification n where n.id = :id and " + PUBLIC_PREDICATE)
    Optional<Notification> findPublicById(@Param("id") Long id, @Param("today") LocalDate today);
}
