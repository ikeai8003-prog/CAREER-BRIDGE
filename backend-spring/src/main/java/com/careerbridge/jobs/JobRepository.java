package com.careerbridge.jobs;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface JobRepository extends JpaRepository<Job, String> {
    List<Job> findByStatusOrderByCreatedAtDesc(String status);
    List<Job> findByEmployerIdOrderByCreatedAtDesc(String employerId);
    List<Job> findAllByOrderByCreatedAtDesc();
    long countByStatus(String status);
    void deleteByEmployerId(String employerId);
}

