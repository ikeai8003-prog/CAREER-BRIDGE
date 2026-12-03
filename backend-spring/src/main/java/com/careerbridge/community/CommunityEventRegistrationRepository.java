package com.careerbridge.community;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface CommunityEventRegistrationRepository extends JpaRepository<CommunityEventRegistration, String> {
    Optional<CommunityEventRegistration> findByEventIdAndUserId(String eventId, String userId);
    List<CommunityEventRegistration> findByEventId(String eventId);
    long countByEventIdAndStatus(String eventId, String status);
}
