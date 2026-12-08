package com.careerbridge.learning;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface LessonResourceLinkRepository extends JpaRepository<LessonResourceLink, String> {
    List<LessonResourceLink> findByLessonIdOrderBySortOrderAscCreatedAtAsc(String lessonId);
    List<LessonResourceLink> findByLessonIdInOrderBySortOrderAscCreatedAtAsc(List<String> lessonIds);
    List<LessonResourceLink> findByCourseIdOrderBySortOrderAscCreatedAtAsc(String courseId);
    void deleteByLessonId(String lessonId);
    void deleteByCourseId(String courseId);
}
