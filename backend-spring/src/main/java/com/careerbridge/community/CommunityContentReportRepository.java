package com.careerbridge.community;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface CommunityContentReportRepository extends JpaRepository<CommunityContentReport, String> {
    List<CommunityContentReport> findAllByOrderByCreatedAtDesc();
    List<CommunityContentReport> findByStatusOrderByCreatedAtDesc(String status);
    List<CommunityContentReport> findByCommunityIdOrderByCreatedAtDesc(String communityId);
}
