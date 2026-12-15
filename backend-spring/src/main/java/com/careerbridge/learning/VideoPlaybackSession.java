package com.careerbridge.learning;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "video_playback_sessions")
public class VideoPlaybackSession {

    @Id
    @Column(name = "id", length = 191, nullable = false)
    private String id;

    @Column(name = "userId", length = 191, nullable = false)
    private String userId;

    @Column(name = "videoId", length = 191, nullable = false)
    private String videoId;

    @Column(name = "lessonId", length = 191, nullable = false)
    private String lessonId;

    @Column(name = "deviceId", length = 191, nullable = false)
    private String deviceId;

    @Column(name = "deviceLabel", length = 191)
    private String deviceLabel;

    @Column(name = "clientIp", length = 64)
    private String clientIp;

    @Column(name = "startedAt", nullable = false, updatable = false)
    private Instant startedAt;

    @Column(name = "lastHeartbeatAt", nullable = false)
    private Instant lastHeartbeatAt;

    @Column(name = "endedAt")
    private Instant endedAt;

    @Column(name = "isActive", nullable = false)
    private Boolean isActive = true;

    @PrePersist
    public void onCreate() {
        if (this.id == null || this.id.isBlank()) this.id = UUID.randomUUID().toString();
        Instant now = Instant.now();
        if (this.startedAt == null) this.startedAt = now;
        if (this.lastHeartbeatAt == null) this.lastHeartbeatAt = now;
        if (this.isActive == null) this.isActive = true;
    }

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }
    public String getUserId() { return userId; }
    public void setUserId(String userId) { this.userId = userId; }
    public String getVideoId() { return videoId; }
    public void setVideoId(String videoId) { this.videoId = videoId; }
    public String getLessonId() { return lessonId; }
    public void setLessonId(String lessonId) { this.lessonId = lessonId; }
    public String getDeviceId() { return deviceId; }
    public void setDeviceId(String deviceId) { this.deviceId = deviceId; }
    public String getDeviceLabel() { return deviceLabel; }
    public void setDeviceLabel(String deviceLabel) { this.deviceLabel = deviceLabel; }
    public String getClientIp() { return clientIp; }
    public void setClientIp(String clientIp) { this.clientIp = clientIp; }
    public Instant getStartedAt() { return startedAt; }
    public void setStartedAt(Instant startedAt) { this.startedAt = startedAt; }
    public Instant getLastHeartbeatAt() { return lastHeartbeatAt; }
    public void setLastHeartbeatAt(Instant lastHeartbeatAt) { this.lastHeartbeatAt = lastHeartbeatAt; }
    public Instant getEndedAt() { return endedAt; }
    public void setEndedAt(Instant endedAt) { this.endedAt = endedAt; }
    public Boolean getIsActive() { return isActive; }
    public void setIsActive(Boolean isActive) { this.isActive = isActive; }
}
