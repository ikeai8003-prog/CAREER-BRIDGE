package com.careerbridge.mentorship;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface MentorProfileRepository extends JpaRepository<MentorProfile, String> {
    Optional<MentorProfile> findByUserId(String userId);
    List<MentorProfile> findByVerificationStatusOrderByVerifiedAtDescCreatedAtDesc(String verificationStatus);
    List<MentorProfile> findAllByOrderByCreatedAtDesc();
}
