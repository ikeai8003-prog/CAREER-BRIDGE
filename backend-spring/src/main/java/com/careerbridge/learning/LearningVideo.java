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
@Table(name = "learning_videos")
public class LearningVideo {

    @Id
    @Column(name = "id", length = 191, nullable = false)
    private String id;

    @Column(name = "lessonId", length = 191, nullable = false, unique = true)
    private String lessonId;

    @Column(name = "sourceType", length = 32, nullable = false)
    private String sourceType;

    @Column(name = "externalProvider", length = 32, nullable = false)
    private String externalProvider = "CAREERBRIDGE";

    @Column(name = "externalVideoId", length = 64)
    private String externalVideoId;

    @Column(name = "externalUrl", length = 512)
    private String externalUrl;

    @Column(name = "title", length = 191, nullable = false)
    private String title;

    @Column(name = "description", columnDefinition = "TEXT")
    private String description;

    @Column(name = "originalFilename", length = 255)
    private String originalFilename;

    @Column(name = "storageKey", length = 512)
    private String storageKey;

    @Column(name = "mimeType", length = 128)
    private String mimeType;

    @Column(name = "fileSizeBytes")
    private Long fileSizeBytes;

    @Column(name = "codecInfo", length = 255)
    private String codecInfo;

    @Column(name = "hlsMasterKey", length = 512)
    private String hlsMasterKey;

    @Column(name = "thumbnailKey", length = 512)
    private String thumbnailKey;

    @Column(name = "durationSeconds", nullable = false)
    private Integer durationSeconds = 0;

    @Column(name = "availableQualitiesJson", columnDefinition = "TEXT")
    private String availableQualitiesJson;

    @Column(name = "defaultAudioLanguage", length = 16, nullable = false)
    private String defaultAudioLanguage = "en";

    @Column(name = "defaultSubtitleLanguage", length = 16)
    private String defaultSubtitleLanguage;

    @Column(name = "isRequiredForCompletion", nullable = false)
    private Boolean isRequiredForCompletion = true;

    @Column(name = "trackingCapability", length = 48, nullable = false)
    private String trackingCapability = "STRICT_HLS";

    @Column(name = "processingStatus", length = 32, nullable = false)
    private String processingStatus = "UPLOADING";

    @Column(name = "processingError", columnDefinition = "TEXT")
    private String processingError;

    @Column(name = "publicationStatus", length = 32, nullable = false)
    private String publicationStatus = "DRAFT";

    @Column(name = "viewCount", nullable = false)
    private Long viewCount = 0L;

    @Column(name = "createdByAdminId", length = 191)
    private String createdByAdminId;

    @Column(name = "publishedAt")
    private Instant publishedAt;

    @Column(name = "createdAt", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "updatedAt", nullable = false)
    private Instant updatedAt;

    @PrePersist
    public void onCreate() {
        if (this.id == null || this.id.isBlank()) this.id = UUID.randomUUID().toString();
        if (this.externalProvider == null || this.externalProvider.isBlank()) {
            this.externalProvider = "YOUTUBE".equalsIgnoreCase(this.sourceType) ? "YOUTUBE" : "CAREERBRIDGE";
        }
        if (this.durationSeconds == null) this.durationSeconds = 0;
        if (this.defaultAudioLanguage == null || this.defaultAudioLanguage.isBlank()) this.defaultAudioLanguage = "en";
        if (this.isRequiredForCompletion == null) this.isRequiredForCompletion = !"YOUTUBE".equalsIgnoreCase(this.sourceType);
        if (this.trackingCapability == null || this.trackingCapability.isBlank()) {
            this.trackingCapability = "YOUTUBE".equalsIgnoreCase(this.sourceType) ? "PROVIDER_OBSERVED_OPTIONAL" : "STRICT_HLS";
        }
        if (this.processingStatus == null || this.processingStatus.isBlank()) this.processingStatus = "UPLOADING";
        if (this.publicationStatus == null || this.publicationStatus.isBlank()) this.publicationStatus = "DRAFT";
        if (this.viewCount == null) this.viewCount = 0L;
        Instant now = Instant.now();
        if (this.createdAt == null) this.createdAt = now;
        this.updatedAt = now;
    }

    @PreUpdate
    public void onUpdate() { this.updatedAt = Instant.now(); }

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }
    public String getLessonId() { return lessonId; }
    public void setLessonId(String lessonId) { this.lessonId = lessonId; }
    public String getSourceType() { return sourceType; }
    public void setSourceType(String sourceType) { this.sourceType = sourceType; }
    public String getExternalProvider() { return externalProvider; }
    public void setExternalProvider(String externalProvider) { this.externalProvider = externalProvider; }
    public String getExternalVideoId() { return externalVideoId; }
    public void setExternalVideoId(String externalVideoId) { this.externalVideoId = externalVideoId; }
    public String getExternalUrl() { return externalUrl; }
    public void setExternalUrl(String externalUrl) { this.externalUrl = externalUrl; }
    public String getTitle() { return title; }
    public void setTitle(String title) { this.title = title; }
    public String getDescription() { return description; }
    public void setDescription(String description) { this.description = description; }
    public String getOriginalFilename() { return originalFilename; }
    public void setOriginalFilename(String originalFilename) { this.originalFilename = originalFilename; }
    public String getStorageKey() { return storageKey; }
    public void setStorageKey(String storageKey) { this.storageKey = storageKey; }
    public String getMimeType() { return mimeType; }
    public void setMimeType(String mimeType) { this.mimeType = mimeType; }
    public Long getFileSizeBytes() { return fileSizeBytes; }
    public void setFileSizeBytes(Long fileSizeBytes) { this.fileSizeBytes = fileSizeBytes; }
    public String getCodecInfo() { return codecInfo; }
    public void setCodecInfo(String codecInfo) { this.codecInfo = codecInfo; }
    public String getHlsMasterKey() { return hlsMasterKey; }
    public void setHlsMasterKey(String hlsMasterKey) { this.hlsMasterKey = hlsMasterKey; }
    public String getThumbnailKey() { return thumbnailKey; }
    public void setThumbnailKey(String thumbnailKey) { this.thumbnailKey = thumbnailKey; }
    public Integer getDurationSeconds() { return durationSeconds; }
    public void setDurationSeconds(Integer durationSeconds) { this.durationSeconds = durationSeconds; }
    public String getAvailableQualitiesJson() { return availableQualitiesJson; }
    public void setAvailableQualitiesJson(String availableQualitiesJson) { this.availableQualitiesJson = availableQualitiesJson; }
    public String getDefaultAudioLanguage() { return defaultAudioLanguage; }
    public void setDefaultAudioLanguage(String defaultAudioLanguage) { this.defaultAudioLanguage = defaultAudioLanguage; }
    public String getDefaultSubtitleLanguage() { return defaultSubtitleLanguage; }
    public void setDefaultSubtitleLanguage(String defaultSubtitleLanguage) { this.defaultSubtitleLanguage = defaultSubtitleLanguage; }
    public Boolean getIsRequiredForCompletion() { return isRequiredForCompletion; }
    public void setIsRequiredForCompletion(Boolean isRequiredForCompletion) { this.isRequiredForCompletion = isRequiredForCompletion; }
    public String getTrackingCapability() { return trackingCapability; }
    public void setTrackingCapability(String trackingCapability) { this.trackingCapability = trackingCapability; }
    public String getProcessingStatus() { return processingStatus; }
    public void setProcessingStatus(String processingStatus) { this.processingStatus = processingStatus; }
    public String getProcessingError() { return processingError; }
    public void setProcessingError(String processingError) { this.processingError = processingError; }
    public String getPublicationStatus() { return publicationStatus; }
    public void setPublicationStatus(String publicationStatus) { this.publicationStatus = publicationStatus; }
    public Long getViewCount() { return viewCount; }
    public void setViewCount(Long viewCount) { this.viewCount = viewCount; }
    public String getCreatedByAdminId() { return createdByAdminId; }
    public void setCreatedByAdminId(String createdByAdminId) { this.createdByAdminId = createdByAdminId; }
    public Instant getPublishedAt() { return publishedAt; }
    public void setPublishedAt(Instant publishedAt) { this.publishedAt = publishedAt; }
    public Instant getCreatedAt() { return createdAt; }
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }
    public Instant getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(Instant updatedAt) { this.updatedAt = updatedAt; }
}
