package com.careerbridge.learning;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface LearningSkillRepository extends JpaRepository<LearningSkill, String> {
    List<LearningSkill> findAllByOrderByNameAsc();
    List<LearningSkill> findByIsActiveTrueOrderByNameAsc();
    Optional<LearningSkill> findBySlugIgnoreCase(String slug);
}
