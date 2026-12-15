package com.careerbridge.community;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface CommunityResourceRepository extends JpaRepository<CommunityResource, String> {
    List<CommunityResource> findByCommunityIdOrderByCreatedAtDesc(String communityId);
}
