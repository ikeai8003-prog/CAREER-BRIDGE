package com.careerbridge.jobs;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface JobDocumentRepository extends JpaRepository<JobDocument, String> {
    Optional<JobDocument> findFirstByJobIdOrderByCreatedAtDesc(String jobId);
    List<JobDocument> findByJobIdOrderByCreatedAtDesc(String jobId);
    List<JobDocument> findByJobIdIn(Collection<String> jobIds);
}

