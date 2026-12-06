package com.examtoolkit.notification;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface OfficialSourceRepository extends JpaRepository<OfficialSource, Long> {
    Optional<OfficialSource> findByIdAndNotificationId(Long id, Long notificationId);
    List<OfficialSource> findByNotificationId(Long notificationId);
}
