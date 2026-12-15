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
@Table(name = "video_progress")
public class VideoProgress {

    @Id
    @Column(name = "id", length = 191, nullable = false)
    private String id;

    @Column(name = "userId", length = 191, nullable = false)
    private String userId;

    @Column(name = "courseId", length = 191, nullable = false)
    private String courseId;

    @Column(name = "moduleId", length = 191, nullable = false)
    private String moduleId;

    @Column(name = "lessonId", length = 191, nullable = false)
    private String lessonId;

    @Column(name = "videoId", length = 191, nullable = false)
    private String videoId;

    @Column(name = "sourceType", length = 32, nullable = false)
    private String sourceType = "UPLOADED";

    @Column(name = "lastPlaybackPosition", nullable = false)
    private Double lastPlaybackPosition = 0.0;

    @Column(name = "durationSeconds", nullable = false)
    private Integer durationSeconds = 0;

    @Column(name = "uniqueWatchedSeconds", nullable = false)
    private Integer uniqueWatchedSeconds = 0;

    @Column(name = "completionPercentage", nullable = false)
    private Double completionPercentage = 0.0;

    @Column(name = "completionStatus", length = 32, nullable = false)
    private String completionStatus = "NOT_STARTED";

    @Column(name = "completedAt")
    private Instant completedAt;

    @Column(name = "lastWatchedAt", nullable = false)
    private Instant lastWatchedAt;

    @Column(name = "syncVersion", nullable = false)
    private Long syncVersion = 1L;

    @Column(name = "lastDeviceId", length = 191)
    private String lastDeviceId;

    @Column(name = "createdAt", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "updatedAt", nullable = false)
    private Instant updatedAt;

    @PrePersist
    public void onCreate() {
        if (this.id == null || this.id.isBlank()) this.id = UUID.randomUUID().toString();
        if (this.sourceType == null || this.sourceType.isBlank()) this.sourceType = "UPLOADED";
        if (this.lastPlaybackPosition == null) this.lastPlaybackPosition = 0.0;
        if (this.durationSeconds == null) this.durationSeconds = 0;
        if (this.uniqueWatchedSeconds == null) this.uniqueWatchedSeconds = 0;
        if (this.completionPercentage == null) this.completionPercentage = 0.0;
        if (this.completionStatus == null || this.completionStatus.isBlank()) this.completionStatus = "NOT_STARTED";
        if (this.syncVersion == null) this.syncVersion = 1L;
        Instant now = Instant.now();
        if (this.lastWatchedAt == null) this.lastWatchedAt = now;
        if (this.createdAt == null) this.createdAt = now;
        this.updatedAt = now;
    }

    @PreUpdate
    public void onUpdate() { this.updatedAt = Instant.now(); }

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }
    public String getUserId() { return userId; }
    public void setUserId(String userId) { this.userId = userId; }
    public String getCourseId() { return courseId; }
    public void setCourseId(String courseId) { this.courseId = courseId; }
    public String getModuleId() { return moduleId; }
    public void setModuleId(String moduleId) { this.moduleId = moduleId; }
    public String getLessonId() { return lessonId; }
    public void setLessonId(String lessonId) { this.lessonId = lessonId; }
    public String getVideoId() { return videoId; }
    public void setVideoId(String videoId) { this.videoId = videoId; }
    public String getSourceType() { return sourceType; }
    public void setSourceType(String sourceType) { this.sourceType = sourceType; }
    public Double getLastPlaybackPosition() { return lastPlaybackPosition; }
    public void setLastPlaybackPosition(Double lastPlaybackPosition) { this.lastPlaybackPosition = lastPlaybackPosition; }
    public Integer getDurationSeconds() { return durationSeconds; }
    public void setDurationSeconds(Integer durationSeconds) { this.durationSeconds = durationSeconds; }
    public Integer getUniqueWatchedSeconds() { return uniqueWatchedSeconds; }
    public void setUniqueWatchedSeconds(Integer uniqueWatchedSeconds) { this.uniqueWatchedSeconds = uniqueWatchedSeconds; }
    public Double getCompletionPercentage() { return completionPercentage; }
    public void setCompletionPercentage(Double completionPercentage) { this.completionPercentage = completionPercentage; }
    public String getCompletionStatus() { return completionStatus; }
    public void setCompletionStatus(String completionStatus) { this.completionStatus = completionStatus; }
    public Instant getCompletedAt() { return completedAt; }
    public void setCompletedAt(Instant completedAt) { this.completedAt = completedAt; }
    public Instant getLastWatchedAt() { return lastWatchedAt; }
    public void setLastWatchedAt(Instant lastWatchedAt) { this.lastWatchedAt = lastWatchedAt; }
    public Long getSyncVersion() { return syncVersion; }
    public void setSyncVersion(Long syncVersion) { this.syncVersion = syncVersion; }
    public String getLastDeviceId() { return lastDeviceId; }
    public void setLastDeviceId(String lastDeviceId) { this.lastDeviceId = lastDeviceId; }
    public Instant getCreatedAt() { return createdAt; }
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }
    public Instant getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(Instant updatedAt) { this.updatedAt = updatedAt; }
}
