package com.careerbridge.learning;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface VideoProcessingJobRepository extends JpaRepository<VideoProcessingJob, String> {
    List<VideoProcessingJob> findByVideoIdOrderByCreatedAtDesc(String videoId);
    Optional<VideoProcessingJob> findTopByVideoIdOrderByCreatedAtDesc(String videoId);
    List<VideoProcessingJob> findByStatusOrderByCreatedAtDesc(String status);
    void deleteByVideoId(String videoId);
}
