package com.careerbridge.learning;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "video_audio_tracks")
public class VideoAudioTrack {

    @Id
    @Column(name = "id", length = 191, nullable = false)
    private String id;

    @Column(name = "videoId", length = 191, nullable = false)
    private String videoId;

    @Column(name = "languageCode", length = 16, nullable = false)
    private String languageCode;

    @Column(name = "languageLabel", length = 64, nullable = false)
    private String languageLabel;

    @Column(name = "originalFilename", length = 255)
    private String originalFilename;

    @Column(name = "storageKey", length = 512, nullable = false)
    private String storageKey;

    @Column(name = "hlsAudioKey", length = 512)
    private String hlsAudioKey;

    @Column(name = "mimeType", length = 128)
    private String mimeType;

    @Column(name = "isDefault", nullable = false)
    private Boolean isDefault = false;

    @Column(name = "isProcessed", nullable = false)
    private Boolean isProcessed = false;

    @Column(name = "createdAt", nullable = false, updatable = false)
    private Instant createdAt;

    @PrePersist
    public void onCreate() {
        if (this.id == null || this.id.isBlank()) this.id = UUID.randomUUID().toString();
        if (this.isDefault == null) this.isDefault = false;
        if (this.isProcessed == null) this.isProcessed = false;
        if (this.createdAt == null) this.createdAt = Instant.now();
    }

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }
    public String getVideoId() { return videoId; }
    public void setVideoId(String videoId) { this.videoId = videoId; }
    public String getLanguageCode() { return languageCode; }
    public void setLanguageCode(String languageCode) { this.languageCode = languageCode; }
    public String getLanguageLabel() { return languageLabel; }
    public void setLanguageLabel(String languageLabel) { this.languageLabel = languageLabel; }
    public String getOriginalFilename() { return originalFilename; }
    public void setOriginalFilename(String originalFilename) { this.originalFilename = originalFilename; }
    public String getStorageKey() { return storageKey; }
    public void setStorageKey(String storageKey) { this.storageKey = storageKey; }
    public String getHlsAudioKey() { return hlsAudioKey; }
    public void setHlsAudioKey(String hlsAudioKey) { this.hlsAudioKey = hlsAudioKey; }
    public String getMimeType() { return mimeType; }
    public void setMimeType(String mimeType) { this.mimeType = mimeType; }
    public Boolean getIsDefault() { return isDefault; }
    public void setIsDefault(Boolean isDefault) { this.isDefault = isDefault; }
    public Boolean getIsProcessed() { return isProcessed; }
    public void setIsProcessed(Boolean isProcessed) { this.isProcessed = isProcessed; }
    public Instant getCreatedAt() { return createdAt; }
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }
}
