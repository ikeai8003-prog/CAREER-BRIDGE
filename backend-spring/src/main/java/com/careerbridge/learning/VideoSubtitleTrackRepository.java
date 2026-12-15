package com.careerbridge.learning;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface VideoSubtitleTrackRepository extends JpaRepository<VideoSubtitleTrack, String> {
    List<VideoSubtitleTrack> findByVideoIdOrderByIsDefaultDescLanguageLabelAsc(String videoId);
    List<VideoSubtitleTrack> findByVideoIdIn(List<String> videoIds);
    void deleteByVideoId(String videoId);
}
