package com.careerbridge.community;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface CommunityMessageRepository extends JpaRepository<CommunityMessage, String> {
    List<CommunityMessage> findByCommunityIdOrderByCreatedAtAsc(String communityId);
    List<CommunityMessage> findByCommunityIdOrderByCreatedAtDesc(String communityId);
    long countByCommunityIdAndIsModeratedFalse(String communityId);
}
