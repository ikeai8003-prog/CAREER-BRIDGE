package com.careerbridge.mentorship;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface MentorVerificationHistoryRepository extends JpaRepository<MentorVerificationHistory, String> {
    List<MentorVerificationHistory> findByUserIdOrderByCreatedAtDesc(String userId);
    List<MentorVerificationHistory> findAllByOrderByCreatedAtDesc();
}
