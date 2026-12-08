package com.careerbridge.learning;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "video_subtitle_tracks")
public class VideoSubtitleTrack {

    @Id
    @Column(name = "id", length = 191, nullable = false)
    private String id;

    @Column(name = "videoId", length = 191, nullable = false)
    private String videoId;

    @Column(name = "languageCode", length = 16, nullable = false)
    private String languageCode;

    @Column(name = "languageLabel", length = 64, nullable = false)
    private String languageLabel;

    @Column(name = "sourceFormat", length = 16, nullable = false)
    private String sourceFormat = "VTT";

    @Column(name = "originalFilename", length = 255)
    private String originalFilename;

    @Column(name = "storageKey", length = 512)
    private String storageKey;

    @Column(name = "vttStorageKey", length = 512)
    private String vttStorageKey;

    @Column(name = "vttContent", columnDefinition = "TEXT")
    private String vttContent;

    @Column(name = "isDefault", nullable = false)
    private Boolean isDefault = false;

    @Column(name = "createdAt", nullable = false, updatable = false)
    private Instant createdAt;

    @PrePersist
    public void onCreate() {
        if (this.id == null || this.id.isBlank()) this.id = UUID.randomUUID().toString();
        if (this.sourceFormat == null || this.sourceFormat.isBlank()) this.sourceFormat = "VTT";
        if (this.isDefault == null) this.isDefault = false;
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
    public String getSourceFormat() { return sourceFormat; }
    public void setSourceFormat(String sourceFormat) { this.sourceFormat = sourceFormat; }
    public String getOriginalFilename() { return originalFilename; }
    public void setOriginalFilename(String originalFilename) { this.originalFilename = originalFilename; }
    public String getStorageKey() { return storageKey; }
    public void setStorageKey(String storageKey) { this.storageKey = storageKey; }
    public String getVttStorageKey() { return vttStorageKey; }
    public void setVttStorageKey(String vttStorageKey) { this.vttStorageKey = vttStorageKey; }
    public String getVttContent() { return vttContent; }
    public void setVttContent(String vttContent) { this.vttContent = vttContent; }
    public Boolean getIsDefault() { return isDefault; }
    public void setIsDefault(Boolean isDefault) { this.isDefault = isDefault; }
    public Instant getCreatedAt() { return createdAt; }
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }
}
