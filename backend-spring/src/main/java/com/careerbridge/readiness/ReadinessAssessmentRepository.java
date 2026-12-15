package com.careerbridge.readiness;

import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import java.time.Instant;
import java.util.List;
import java.util.Optional;

interface ReadinessAssessmentRepository extends JpaRepository<ReadinessAssessment, String> {
    Optional<ReadinessAssessment> findByIdAndUserId(String id, String userId);
    /** Autosave and exam events arrive at the same time; the row lock stops one overwriting the other. */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select a from ReadinessAssessment a where a.id = ?1 and a.userId = ?2")
    Optional<ReadinessAssessment> lockByIdAndUserId(String id, String userId);
    List<ReadinessAssessment> findTop100BySubmittedAtIsNotNullAndModeNotOrderBySubmittedAtDesc(String mode);
    Optional<ReadinessAssessment> findFirstByUserIdAndSubmittedAtIsNullOrderByCreatedAtDesc(String userId);
    List<ReadinessAssessment> findTop10ByUserIdAndSubmittedAtIsNotNullOrderByCreatedAtDesc(String userId);
    long countByUserIdAndCreatedAtAfter(String userId, Instant since);
}
