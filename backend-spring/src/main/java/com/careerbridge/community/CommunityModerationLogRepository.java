package com.careerbridge.community;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface CommunityModerationLogRepository extends JpaRepository<CommunityModerationLog, String> {
    List<CommunityModerationLog> findAllByOrderByCreatedAtDesc();
    List<CommunityModerationLog> findByCommunityIdOrderByCreatedAtDesc(String communityId);
}
