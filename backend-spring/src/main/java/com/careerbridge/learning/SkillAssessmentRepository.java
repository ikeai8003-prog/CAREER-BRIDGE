package com.careerbridge.learning;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface SkillAssessmentRepository extends JpaRepository<SkillAssessment, String> {
    List<SkillAssessment> findTop20ByUserIdOrderByCreatedAtDesc(String userId);
}
