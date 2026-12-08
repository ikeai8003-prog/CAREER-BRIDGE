package com.careerbridge.learning;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface ModulePracticeAttemptRepository extends JpaRepository<ModulePracticeAttempt, String> {
    List<ModulePracticeAttempt> findByUserIdAndModuleIdOrderByAttemptedAtDesc(String userId, String moduleId);
    List<ModulePracticeAttempt> findByUserIdOrderByAttemptedAtDesc(String userId);
    void deleteByModuleId(String moduleId);
}
