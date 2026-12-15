package com.careerbridge.community;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface CommunityMentorAssignmentRepository extends JpaRepository<CommunityMentorAssignment, String> {

    Optional<CommunityMentorAssignment> findByCommunityIdAndUserId(String communityId, String userId);

    boolean existsByCommunityIdAndUserIdAndStatus(String communityId, String userId, String status);

    List<CommunityMentorAssignment> findByCommunityIdAndStatusOrderByAssignedAtDesc(String communityId, String status);

    List<CommunityMentorAssignment> findByUserIdAndStatusOrderByAssignedAtDesc(String userId, String status);

    List<CommunityMentorAssignment> findByCommunityIdOrderByAssignedAtDesc(String communityId);
}
