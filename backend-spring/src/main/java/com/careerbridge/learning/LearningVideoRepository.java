package com.careerbridge.learning;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface LearningVideoRepository extends JpaRepository<LearningVideo, String> {
    Optional<LearningVideo> findByLessonId(String lessonId);
    List<LearningVideo> findByLessonIdIn(List<String> lessonIds);
    List<LearningVideo> findBySourceType(String sourceType);
    List<LearningVideo> findByProcessingStatusOrderByUpdatedAtDesc(String processingStatus);
    List<LearningVideo> findAllByOrderByCreatedAtDesc();
}
