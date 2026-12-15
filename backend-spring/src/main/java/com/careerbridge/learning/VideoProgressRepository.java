package com.careerbridge.learning;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface VideoProgressRepository extends JpaRepository<VideoProgress, String> {
    Optional<VideoProgress> findByUserIdAndVideoId(String userId, String videoId);
    Optional<VideoProgress> findByUserIdAndLessonId(String userId, String lessonId);
    List<VideoProgress> findByUserIdOrderByLastWatchedAtDesc(String userId);
    List<VideoProgress> findByUserIdAndCourseId(String userId, String courseId);
    List<VideoProgress> findByUserIdAndModuleId(String userId, String moduleId);
    List<VideoProgress> findByVideoId(String videoId);
    void deleteByVideoId(String videoId);
    void deleteByLessonId(String lessonId);
    void deleteByCourseId(String courseId);
}
