package com.careerbridge.community;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface CommunityMembershipRepository extends JpaRepository<CommunityMembership, String> {
    Optional<CommunityMembership> findByCommunityIdAndUserId(String communityId, String userId);
    List<CommunityMembership> findByCommunityIdOrderByJoinedAtDesc(String communityId);
    List<CommunityMembership> findByCommunityIdAndStatusOrderByJoinedAtDesc(String communityId, String status);
    List<CommunityMembership> findByUserIdAndStatusOrderByJoinedAtDesc(String userId, String status);
    long countByCommunityIdAndStatus(String communityId, String status);
}
