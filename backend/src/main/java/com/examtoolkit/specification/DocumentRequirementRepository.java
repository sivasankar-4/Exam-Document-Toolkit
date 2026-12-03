package com.examtoolkit.specification;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface DocumentRequirementRepository extends JpaRepository<DocumentRequirement, Long> {
    List<DocumentRequirement> findByNotificationIdOrderByDisplayOrderAscIdAsc(Long notificationId);
}
