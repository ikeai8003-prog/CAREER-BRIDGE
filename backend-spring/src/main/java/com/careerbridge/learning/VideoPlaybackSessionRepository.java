package com.careerbridge.learning;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface VideoPlaybackSessionRepository extends JpaRepository<VideoPlaybackSession, String> {
    List<VideoPlaybackSession> findByUserIdAndVideoIdAndIsActiveTrueOrderByLastHeartbeatAtDesc(String userId, String videoId);
    Optional<VideoPlaybackSession> findByUserIdAndDeviceIdAndVideoId(String userId, String deviceId, String videoId);
    List<VideoPlaybackSession> findByVideoId(String videoId);
    void deleteByVideoId(String videoId);
}
