package com.careerbridge.ai;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface CareerInterviewSessionRepository extends JpaRepository<CareerInterviewSession, String> {

    List<CareerInterviewSession> findByUserIdOrderByCreatedAtDesc(String userId);

    List<CareerInterviewSession> findByUserIdAndShareWithHrConsentTrueAndStatusOrderByCreatedAtDesc(
            String userId,
            String status
    );
}
