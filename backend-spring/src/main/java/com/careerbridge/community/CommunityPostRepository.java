package com.careerbridge.community;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface CommunityPostRepository extends JpaRepository<CommunityPost, String> {
    List<CommunityPost> findAllByOrderByCreatedAtDesc();
    List<CommunityPost> findByCommunityIdOrderByCreatedAtDesc(String communityId);
    long countByCommunityIdAndIsModeratedFalse(String communityId);
    void deleteByUserId(String userId);
}

