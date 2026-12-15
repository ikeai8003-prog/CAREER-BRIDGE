package com.careerbridge.learning;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface LearningLessonCompletionRepository extends JpaRepository<LearningLessonCompletion, String> {
    Optional<LearningLessonCompletion> findByUserIdAndLessonId(String userId, String lessonId);
    boolean existsByUserIdAndLessonId(String userId, String lessonId);
    List<LearningLessonCompletion> findByUserIdAndCourseId(String userId, String courseId);
    List<LearningLessonCompletion> findByUserId(String userId);
    void deleteByLessonId(String lessonId);
    void deleteByCourseId(String courseId);
}
