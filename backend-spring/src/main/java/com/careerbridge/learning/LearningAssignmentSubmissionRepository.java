package com.careerbridge.learning;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface LearningAssignmentSubmissionRepository extends JpaRepository<LearningAssignmentSubmission, String> {
    List<LearningAssignmentSubmission> findByUserIdAndModuleIdOrderBySubmittedAtDesc(String userId, String moduleId);
    List<LearningAssignmentSubmission> findByUserIdAndCourseIdOrderBySubmittedAtDesc(String userId, String courseId);
    List<LearningAssignmentSubmission> findByUserIdOrderBySubmittedAtDesc(String userId);
    boolean existsByUserIdAndModuleIdAndPassedTrue(String userId, String moduleId);
    void deleteByModuleId(String moduleId);
    void deleteByCourseId(String courseId);
}
