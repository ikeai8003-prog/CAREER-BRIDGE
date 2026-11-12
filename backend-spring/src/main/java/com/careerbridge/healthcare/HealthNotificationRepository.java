package com.careerbridge.healthcare;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface HealthNotificationRepository extends JpaRepository<HealthNotification, String> {
    List<HealthNotification> findByUserEmailOrderByCreatedAtDesc(String userEmail);
    List<HealthNotification> findByUserIdOrderByCreatedAtDesc(String userId);
    void deleteByUserId(String userId);
    void deleteByUserEmail(String userEmail);
}

