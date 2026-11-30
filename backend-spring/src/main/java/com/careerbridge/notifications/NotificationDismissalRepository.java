package com.careerbridge.notifications;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Set;

@Repository
public interface NotificationDismissalRepository extends JpaRepository<NotificationDismissal, String> {
    List<NotificationDismissal> findByUserId(String userId);
    boolean existsByUserIdAndNotificationId(String userId, String notificationId);
    void deleteByUserId(String userId);
    void deleteByUserIdAndNotificationIdIn(String userId, List<String> notificationIds);
}

