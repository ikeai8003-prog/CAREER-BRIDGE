package com.careerbridge.training;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;

interface LearningPathRepository extends JpaRepository<LearningPath, String> {
    List<LearningPath> findByUserIdOrderByCreatedAtDesc(String userId);
    Optional<LearningPath> findByIdAndUserId(String id, String userId);
}

interface LearningModuleRepository extends JpaRepository<LearningModule, String> {
    List<LearningModule> findByPathIdOrderByPositionAsc(String pathId);
}

interface ExamAttemptRepository extends JpaRepository<ExamAttempt, String> {
    Optional<ExamAttempt> findByIdAndUserId(String id, String userId);
    List<ExamAttempt> findByUserIdAndPathIdOrderByCreatedAtDesc(String userId, String pathId);
    List<ExamAttempt> findByUserIdOrderByCreatedAtDesc(String userId);
}
