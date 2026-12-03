package com.examtoolkit.specification;

import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface DocumentRequirementRepository extends JpaRepository<DocumentRequirement, Long> {
    @EntityGraph(attributePaths = {"documentType", "notification"})
    List<DocumentRequirement> findByNotificationIdOrderByDisplayOrderAscIdAsc(Long notificationId);
}
