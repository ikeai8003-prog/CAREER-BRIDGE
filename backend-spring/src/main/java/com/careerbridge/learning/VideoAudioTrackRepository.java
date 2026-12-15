package com.careerbridge.learning;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface VideoAudioTrackRepository extends JpaRepository<VideoAudioTrack, String> {
    List<VideoAudioTrack> findByVideoIdOrderByIsDefaultDescLanguageLabelAsc(String videoId);
    List<VideoAudioTrack> findByVideoIdIn(List<String> videoIds);
    void deleteByVideoId(String videoId);
}
