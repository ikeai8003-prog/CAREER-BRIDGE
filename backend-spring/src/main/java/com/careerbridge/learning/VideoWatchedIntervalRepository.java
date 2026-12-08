package com.careerbridge.learning;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface VideoWatchedIntervalRepository extends JpaRepository<VideoWatchedInterval, String> {
    List<VideoWatchedInterval> findByUserIdAndVideoIdOrderByStartSecondAsc(String userId, String videoId);
    void deleteByUserIdAndVideoId(String userId, String videoId);
    void deleteByVideoId(String videoId);
}
