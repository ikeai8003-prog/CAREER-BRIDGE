package com.careerbridge.healthcare;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface HealthNotificationRepository extends JpaRepository<HealthNotification, String> {
    List<HealthNotification> findByUserEmailAndIsDeletedFalseOrderByCreatedAtDesc(String userEmail);
    List<HealthNotification> findByUserIdAndIsDeletedFalseOrderByCreatedAtDesc(String userId);
    List<HealthNotification> findByUserEmailOrderByCreatedAtDesc(String userEmail);
    List<HealthNotification> findByUserIdOrderByCreatedAtDesc(String userId);
    Optional<HealthNotification> findByIdAndUserEmailIgnoreCase(String id, String userEmail);
    List<HealthNotification> findByIdInAndUserEmailIgnoreCase(List<String> ids, String userEmail);
    void deleteByUserId(String userId);
    void deleteByUserEmail(String userEmail);
}

