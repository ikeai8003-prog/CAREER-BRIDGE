package com.careerbridge.ai;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface JobMatchScoreRepository extends JpaRepository<JobMatchScore, String> {
    Optional<JobMatchScore> findByUserIdAndJobId(String userId, String jobId);
    List<JobMatchScore> findByUserIdOrderByMatchScoreDesc(String userId);
    List<JobMatchScore> findByJobIdOrderByMatchScoreDesc(String jobId);
    void deleteByUserId(String userId);
    void deleteByJobId(String jobId);
}

