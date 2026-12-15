package com.careerbridge.learning;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface LearningLessonRepository extends JpaRepository<LearningLesson, String> {
    List<LearningLesson> findByModuleIdOrderBySortOrderAsc(String moduleId);
    List<LearningLesson> findByCourseIdOrderBySortOrderAsc(String courseId);
    List<LearningLesson> findByModuleIdInOrderBySortOrderAsc(List<String> moduleIds);
    void deleteByModuleId(String moduleId);
}
