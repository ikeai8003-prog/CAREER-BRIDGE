package com.careerbridge.learning;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "video_processing_jobs")
public class VideoProcessingJob {

    @Id
    @Column(name = "id", length = 191, nullable = false)
    private String id;

    @Column(name = "videoId", length = 191, nullable = false)
    private String videoId;

    @Column(name = "jobType", length = 32, nullable = false)
    private String jobType = "TRANSCODE_HLS";

    @Column(name = "status", length = 32, nullable = false)
    private String status = "QUEUED";

    @Column(name = "progressPercent", nullable = false)
    private Integer progressPercent = 0;

    @Column(name = "attempts", nullable = false)
    private Integer attempts = 0;

    @Column(name = "maxAttempts", nullable = false)
    private Integer maxAttempts = 3;

    @Column(name = "errorMessage", columnDefinition = "TEXT")
    private String errorMessage;

    @Column(name = "commandSummary", columnDefinition = "TEXT")
    private String commandSummary;

    @Column(name = "startedAt")
    private Instant startedAt;

    @Column(name = "completedAt")
    private Instant completedAt;

    @Column(name = "createdAt", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "updatedAt", nullable = false)
    private Instant updatedAt;

    @PrePersist
    public void onCreate() {
        if (this.id == null || this.id.isBlank()) this.id = UUID.randomUUID().toString();
        if (this.jobType == null || this.jobType.isBlank()) this.jobType = "TRANSCODE_HLS";
        if (this.status == null || this.status.isBlank()) this.status = "QUEUED";
        if (this.progressPercent == null) this.progressPercent = 0;
        if (this.attempts == null) this.attempts = 0;
        if (this.maxAttempts == null) this.maxAttempts = 3;
        Instant now = Instant.now();
        if (this.createdAt == null) this.createdAt = now;
        this.updatedAt = now;
    }

    @PreUpdate
    public void onUpdate() { this.updatedAt = Instant.now(); }

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }
    public String getVideoId() { return videoId; }
    public void setVideoId(String videoId) { this.videoId = videoId; }
    public String getJobType() { return jobType; }
    public void setJobType(String jobType) { this.jobType = jobType; }
    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }
    public Integer getProgressPercent() { return progressPercent; }
    public void setProgressPercent(Integer progressPercent) { this.progressPercent = progressPercent; }
    public Integer getAttempts() { return attempts; }
    public void setAttempts(Integer attempts) { this.attempts = attempts; }
    public Integer getMaxAttempts() { return maxAttempts; }
    public void setMaxAttempts(Integer maxAttempts) { this.maxAttempts = maxAttempts; }
    public String getErrorMessage() { return errorMessage; }
    public void setErrorMessage(String errorMessage) { this.errorMessage = errorMessage; }
    public String getCommandSummary() { return commandSummary; }
    public void setCommandSummary(String commandSummary) { this.commandSummary = commandSummary; }
    public Instant getStartedAt() { return startedAt; }
    public void setStartedAt(Instant startedAt) { this.startedAt = startedAt; }
    public Instant getCompletedAt() { return completedAt; }
    public void setCompletedAt(Instant completedAt) { this.completedAt = completedAt; }
    public Instant getCreatedAt() { return createdAt; }
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }
    public Instant getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(Instant updatedAt) { this.updatedAt = updatedAt; }
}
