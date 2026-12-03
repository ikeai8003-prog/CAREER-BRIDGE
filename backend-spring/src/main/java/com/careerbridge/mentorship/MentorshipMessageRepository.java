package com.careerbridge.mentorship;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface MentorshipMessageRepository extends JpaRepository<MentorshipMessage, String> {
    List<MentorshipMessage> findByRequestIdOrderByCreatedAtAsc(String requestId);
}
