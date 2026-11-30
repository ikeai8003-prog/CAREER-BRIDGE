package com.careerbridge.notifications;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface NotificationRepository extends JpaRepository<Notification, String> {

    List<Notification> findTop30ByUserIdOrderByCreatedAtDesc(String userId);

    List<Notification> findByUserIdAndIsDeletedFalseOrderByCreatedAtDesc(String userId);

    List<Notification> findByUserIdAndPlatformAndIsDeletedFalseOrderByCreatedAtDesc(String userId, String platform);

    List<Notification> findByUserIdAndPlatformAndCategoryAndIsDeletedFalseOrderByCreatedAtDesc(String userId, String platform, String category);

    List<Notification> findByUserIdAndIsReadFalseAndIsDeletedFalse(String userId);

    List<Notification> findByUserIdAndPlatformAndIsReadFalseAndIsDeletedFalse(String userId, String platform);

    long countByUserIdAndIsReadFalseAndIsDeletedFalse(String userId);

    long countByUserIdAndPlatformAndIsReadFalseAndIsDeletedFalse(String userId, String platform);

    Optional<Notification> findByIdAndUserId(String id, String userId);

    void deleteByUserId(String userId);
}
