package com.careerbridge.applications;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface JobApplicationRepository extends JpaRepository<JobApplication, String> {
    Optional<JobApplication> findByJobIdAndUserId(String jobId, String userId);
    List<JobApplication> findByJobIdOrderByAppliedAtDesc(String jobId);
    List<JobApplication> findByUserIdOrderByAppliedAtDesc(String userId);
    long countByJobId(String jobId);
    long countByJobIdIn(List<String> jobIds);
    long countByJobIdInAndStatus(List<String> jobIds, String status);
    long countByStatus(String status);
    void deleteByJobId(String jobId);
    void deleteByUserId(String userId);
}

