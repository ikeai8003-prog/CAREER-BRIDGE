package com.careerbridge.jobs;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.List;

public interface JobRepository extends JpaRepository<Job, String> {
    List<Job> findByStatusOrderByCreatedAtDesc(String status);

    @Query("""
            SELECT j FROM Job j
            WHERE UPPER(j.status) = 'ACTIVE'
              AND (j.applicationDeadline IS NULL OR j.applicationDeadline >= :now)
            ORDER BY j.createdAt DESC
            """)
    List<Job> findEligibleActiveJobs(@Param("now") Instant now);

    List<Job> findByEmployerIdOrderByCreatedAtDesc(String employerId);
    List<Job> findAllByOrderByCreatedAtDesc();
    long countByStatus(String status);
    void deleteByEmployerId(String employerId);
}

