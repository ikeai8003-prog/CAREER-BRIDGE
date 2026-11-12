package com.careerbridge.resumes;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface ResumeDocumentRepository extends JpaRepository<ResumeDocument, String> {
    List<ResumeDocument> findByUserIdOrderByCreatedAtDesc(String userId);
    Optional<ResumeDocument> findFirstByUserIdOrderByIsPrimaryDescCreatedAtDesc(String userId);
    void deleteByUserId(String userId);
}

