package com.careerbridge.jobs;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface SavedJobRepository extends JpaRepository<SavedJob, String> {
    Optional<SavedJob> findByUserIdAndJobId(String userId, String jobId);
    List<SavedJob> findByUserIdOrderBySavedAtDesc(String userId);
    void deleteByJobId(String jobId);
    void deleteByUserId(String userId);
}

