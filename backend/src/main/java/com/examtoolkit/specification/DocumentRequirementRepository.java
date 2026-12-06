package com.examtoolkit.specification;

import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface DocumentRequirementRepository extends JpaRepository<DocumentRequirement, Long> {
    @Query("select r.notification.id from DocumentRequirement r where r.id = :id")
    Optional<Long> findOwnerId(@Param("id") Long id);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select r from DocumentRequirement r where r.id = :id")
    Optional<DocumentRequirement> findForUpdate(@Param("id") Long id);

    @EntityGraph(attributePaths = {"documentType", "notification"})
    List<DocumentRequirement> findByNotificationIdOrderByDisplayOrderAscIdAsc(Long notificationId);
}
