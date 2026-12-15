package com.careerbridge.mentorship;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface MentorshipRequestRepository extends JpaRepository<MentorshipRequest, String> {
    List<MentorshipRequest> findByMenteeIdOrderByCreatedAtDesc(String menteeId);
    List<MentorshipRequest> findByMentorUserIdOrderByCreatedAtDesc(String mentorUserId);
    Optional<MentorshipRequest> findByMenteeIdAndMentorUserIdAndStatus(String menteeId, String mentorUserId, String status);
}
