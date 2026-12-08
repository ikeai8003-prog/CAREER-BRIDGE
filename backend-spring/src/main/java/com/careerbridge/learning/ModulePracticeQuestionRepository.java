package com.careerbridge.learning;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface ModulePracticeQuestionRepository extends JpaRepository<ModulePracticeQuestion, String> {
    List<ModulePracticeQuestion> findByModuleIdOrderBySortOrderAsc(String moduleId);
    void deleteByModuleId(String moduleId);
}
