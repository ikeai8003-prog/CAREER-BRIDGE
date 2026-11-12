package com.careerbridge.community;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface PostReportRepository extends JpaRepository<PostReport, String> {
    List<PostReport> findByOrderByCreatedAtDesc();
    long countByStatus(String status);
    void deleteByPostId(String postId);
    void deleteByReporterId(String reporterId);
}

