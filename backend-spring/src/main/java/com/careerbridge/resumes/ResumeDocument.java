package com.careerbridge.resumes;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "resume_documents")
public class ResumeDocument {

    @Id
    @Column(name = "id", length = 191, nullable = false)
    private String id;

    @Column(name = "userId", length = 191, nullable = false)
    private String userId;

    @Column(name = "fileName", length = 255, nullable = false)
    private String fileName;

    @Column(name = "storageKey", length = 512, nullable = false)
    private String storageKey;

    @Column(name = "publicUrl", length = 512, nullable = false)
    private String publicUrl;

    @Column(name = "storageProvider", length = 64, nullable = false)
    private String storageProvider = "LOCAL";

    @Column(name = "mimeType", length = 191, nullable = false)
    private String mimeType;

    @Column(name = "fileSize", nullable = false)
    private Long fileSize = 0L;

    @Column(name = "parsingStatus", length = 64, nullable = false)
    private String parsingStatus = "PENDING";

    @Column(name = "extractedTextPreview", columnDefinition = "TEXT")
    private String extractedTextPreview;

    @Column(name = "extractedSkillsJson", columnDefinition = "TEXT")
    private String extractedSkillsJson;

    @Column(name = "experienceYearsEstimate")
    private Integer experienceYearsEstimate;

    @Column(name = "isPrimary", nullable = false)
    private Boolean isPrimary = true;

    @Column(name = "createdAt", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "updatedAt", nullable = false)
    private Instant updatedAt;

    @PrePersist
    public void onCreate() {
        if (this.id == null || this.id.isBlank()) {
            this.id = UUID.randomUUID().toString();
        }
        if (this.storageProvider == null || this.storageProvider.isBlank()) {
            this.storageProvider = "LOCAL";
        }
        if (this.parsingStatus == null || this.parsingStatus.isBlank()) {
            this.parsingStatus = "PENDING";
        }
        if (this.fileSize == null) {
            this.fileSize = 0L;
        }
        if (this.isPrimary == null) {
            this.isPrimary = true;
        }
        Instant now = Instant.now();
        if (this.createdAt == null) {
            this.createdAt = now;
        }
        this.updatedAt = now;
    }

    @PreUpdate
    public void onUpdate() {
        this.updatedAt = Instant.now();
    }

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }

    public String getUserId() { return userId; }
    public void setUserId(String userId) { this.userId = userId; }

    public String getFileName() { return fileName; }
    public void setFileName(String fileName) { this.fileName = fileName; }

    public String getStorageKey() { return storageKey; }
    public void setStorageKey(String storageKey) { this.storageKey = storageKey; }

    public String getPublicUrl() { return publicUrl; }
    public void setPublicUrl(String publicUrl) { this.publicUrl = publicUrl; }

    public String getStorageProvider() { return storageProvider; }
    public void setStorageProvider(String storageProvider) { this.storageProvider = storageProvider; }

    public String getMimeType() { return mimeType; }
    public void setMimeType(String mimeType) { this.mimeType = mimeType; }

    public Long getFileSize() { return fileSize; }
    public void setFileSize(Long fileSize) { this.fileSize = fileSize; }

    public String getParsingStatus() { return parsingStatus; }
    public void setParsingStatus(String parsingStatus) { this.parsingStatus = parsingStatus; }

    public String getExtractedTextPreview() { return extractedTextPreview; }
    public void setExtractedTextPreview(String extractedTextPreview) { this.extractedTextPreview = extractedTextPreview; }

    public String getExtractedSkillsJson() { return extractedSkillsJson; }
    public void setExtractedSkillsJson(String extractedSkillsJson) { this.extractedSkillsJson = extractedSkillsJson; }

    public Integer getExperienceYearsEstimate() { return experienceYearsEstimate; }
    public void setExperienceYearsEstimate(Integer experienceYearsEstimate) { this.experienceYearsEstimate = experienceYearsEstimate; }

    public Boolean getIsPrimary() { return isPrimary; }
    public void setIsPrimary(Boolean isPrimary) { this.isPrimary = isPrimary; }

    public Instant getCreatedAt() { return createdAt; }
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }

    public Instant getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(Instant updatedAt) { this.updatedAt = updatedAt; }
}

