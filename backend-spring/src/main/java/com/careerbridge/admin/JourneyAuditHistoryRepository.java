package com.careerbridge.admin;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface JourneyAuditHistoryRepository extends JpaRepository<JourneyAuditHistory, String> {
    List<JourneyAuditHistory> findByUserIdOrderByCreatedAtDesc(String userId);
    List<JourneyAuditHistory> findAllByOrderByCreatedAtDesc();
    void deleteByUserId(String userId);
}

