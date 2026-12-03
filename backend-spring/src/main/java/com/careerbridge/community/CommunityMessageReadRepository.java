package com.careerbridge.community;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface CommunityMessageReadRepository extends JpaRepository<CommunityMessageRead, String> {
    Optional<CommunityMessageRead> findByCommunityIdAndUserId(String communityId, String userId);
    List<CommunityMessageRead> findByCommunityId(String communityId);
}
