package com.careerbridge.community;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface CommunityEventRepository extends JpaRepository<CommunityEvent, String> {
    List<CommunityEvent> findByCommunityIdOrderByEventDateAsc(String communityId);
}
