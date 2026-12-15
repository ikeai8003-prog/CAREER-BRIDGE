package com.careerbridge.learning;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface VideoNoteRepository extends JpaRepository<VideoNote, String> {
    List<VideoNote> findByUserIdAndVideoIdOrderByTimestampSecondsAsc(String userId, String videoId);
    List<VideoNote> findByUserIdOrderByUpdatedAtDesc(String userId);
    Optional<VideoNote> findByIdAndUserId(String id, String userId);
    void deleteByVideoId(String videoId);
}
