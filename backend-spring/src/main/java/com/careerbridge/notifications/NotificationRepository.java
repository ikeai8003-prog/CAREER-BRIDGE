package com.careerbridge.notifications;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface NotificationRepository extends JpaRepository<Notification, String> {
    List<Notification> findTop50ByUserIdAndIsDeletedFalseOrderByCreatedAtDesc(String userId);
    List<Notification> findByUserIdAndIsDeletedFalseOrderByCreatedAtDesc(String userId);
    List<Notification> findByUserIdAndIsReadFalseAndIsDeletedFalse(String userId);
    Optional<Notification> findByIdAndUserId(String id, String userId);
    List<Notification> findByIdInAndUserId(List<String> ids, String userId);
    void deleteByUserId(String userId);
}

