package com.careerbridge.learning;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface VideoBookmarkRepository extends JpaRepository<VideoBookmark, String> {
    List<VideoBookmark> findByUserIdAndVideoIdOrderByTimestampSecondsAsc(String userId, String videoId);
    List<VideoBookmark> findByUserIdAndLessonIdOrderByTimestampSecondsAsc(String userId, String lessonId);
    List<VideoBookmark> findByUserIdOrderByUpdatedAtDesc(String userId);
    Optional<VideoBookmark> findByIdAndUserId(String id, String userId);
    void deleteByVideoId(String videoId);
    void deleteByLessonId(String lessonId);
}
