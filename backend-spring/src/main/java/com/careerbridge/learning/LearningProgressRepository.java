package com.careerbridge.learning;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface LearningProgressRepository extends JpaRepository<LearningProgress, String> {
    List<LearningProgress> findByUserId(String userId);
    List<LearningProgress> findByCourseId(String courseId);
    List<LearningProgress> findByLastWatchedLessonId(String lastWatchedLessonId);
    Optional<LearningProgress> findByUserIdAndCourseId(String userId, String courseId);
    void deleteByUserId(String userId);
    void deleteByCourseId(String courseId);
}

