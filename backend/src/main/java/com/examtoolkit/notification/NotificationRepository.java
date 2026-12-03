package com.examtoolkit.notification;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface NotificationRepository extends JpaRepository<Notification, Long> {
    List<Notification> findByRecruitmentId(Long recruitmentId);
    List<Notification> findByRecruitmentIdAndStatus(Long recruitmentId, NotificationStatus status);
}
