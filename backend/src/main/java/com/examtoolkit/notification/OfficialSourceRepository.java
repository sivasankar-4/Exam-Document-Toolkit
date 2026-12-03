package com.examtoolkit.notification;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface OfficialSourceRepository extends JpaRepository<OfficialSource, Long> {
    List<OfficialSource> findByNotificationId(Long notificationId);
}
