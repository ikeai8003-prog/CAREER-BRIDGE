package com.careerbridge.mentorship;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface MentorshipSessionRepository extends JpaRepository<MentorshipSession, String> {
    List<MentorshipSession> findByRequestIdOrderByScheduledAtAsc(String requestId);
    List<MentorshipSession> findByMentorUserIdOrderByScheduledAtAsc(String mentorUserId);
    List<MentorshipSession> findByMenteeIdOrderByScheduledAtAsc(String menteeId);
}
