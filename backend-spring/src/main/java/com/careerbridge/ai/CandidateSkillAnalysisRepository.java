package com.careerbridge.ai;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface CandidateSkillAnalysisRepository extends JpaRepository<CandidateSkillAnalysis, String> {
    Optional<CandidateSkillAnalysis> findFirstByUserIdOrderByCreatedAtDesc(String userId);
    List<CandidateSkillAnalysis> findByUserIdOrderByCreatedAtDesc(String userId);
    void deleteByUserId(String userId);
}

