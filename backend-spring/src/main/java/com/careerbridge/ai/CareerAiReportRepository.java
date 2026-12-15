package com.careerbridge.ai;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface CareerAiReportRepository extends JpaRepository<CareerAiReport, String> {

    Optional<CareerAiReport> findFirstByUserIdAndStatusOrderByCreatedAtDesc(String userId, String status);

    Optional<CareerAiReport> findByIdAndUserId(String id, String userId);

    List<CareerAiReport> findByUserIdOrderByCreatedAtDesc(String userId);

    void deleteByResumeDocumentId(String resumeDocumentId);

    void deleteByUserId(String userId);

    long countByResumeDocumentId(String resumeDocumentId);
}
