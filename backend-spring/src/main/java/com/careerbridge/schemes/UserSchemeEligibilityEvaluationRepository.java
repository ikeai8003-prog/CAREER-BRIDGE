package com.careerbridge.schemes;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface UserSchemeEligibilityEvaluationRepository extends JpaRepository<UserSchemeEligibilityEvaluation, String> {
    List<UserSchemeEligibilityEvaluation> findByUserIdOrderByEvaluatedAtDesc(String userId);
    Optional<UserSchemeEligibilityEvaluation> findFirstByUserIdAndSchemeIdOrderByEvaluatedAtDesc(String userId, String schemeId);
}
