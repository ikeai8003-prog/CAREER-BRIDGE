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
@Table(name = "course")
public class Course {

    @Id
    @Column(name = "id", length = 191, nullable = false)
    private String id;

    @Column(name = "title", length = 191, nullable = false)
    private String title;

    @Column(name = "description", columnDefinition = "TEXT", nullable = false)
    private String description;

    @Column(name = "category", length = 191, nullable = false)
    private String category;

    @Column(name = "difficulty", length = 191, nullable = false)
    private String difficulty;

    @Column(name = "duration", length = 191, nullable = false)
    private String duration;

    @Column(name = "provider", length = 191, nullable = false)
    private String provider;

    @Column(name = "isFree", nullable = false)
    private Boolean isFree = true;

    @Column(name = "url", columnDefinition = "TEXT")
    private String url;

    @Column(name = "targetRoles", columnDefinition = "TEXT")
    private String targetRoles;

    @Column(name = "tags", columnDefinition = "TEXT")
    private String tags;

    @Column(name = "skillId", length = 191)
    private String skillId;

    @Column(name = "skillName", length = 191)
    private String skillName;

    @Column(name = "thumbnailUrl", length = 512)
    private String thumbnailUrl;

    @Column(name = "publicationStatus", length = 32, nullable = false)
    private String publicationStatus = "PUBLISHED";

    @Column(name = "createdByAdminId", length = 191)
    private String createdByAdminId;

    @Column(name = "createdAt", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "updatedAt", nullable = false)
    private Instant updatedAt;

    @PrePersist
    public void onCreate() {
        if (this.id == null || this.id.isBlank()) {
            this.id = UUID.randomUUID().toString();
        }
        if (this.description == null) this.description = "";
        if (this.category == null || this.category.isBlank()) this.category = "Technology";
        if (this.difficulty == null || this.difficulty.isBlank()) this.difficulty = "Beginner";
        if (this.duration == null || this.duration.isBlank()) this.duration = "Self-paced";
        if (this.provider == null || this.provider.isBlank()) this.provider = "CareerBridge Academy";
        if (this.publicationStatus == null || this.publicationStatus.isBlank()) this.publicationStatus = "PUBLISHED";
        if (this.isFree == null) this.isFree = true;
        Instant now = Instant.now();
        if (this.createdAt == null) this.createdAt = now;
        this.updatedAt = now;
    }

    @PreUpdate
    public void onUpdate() {
        this.updatedAt = Instant.now();
    }

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }

    public String getTitle() { return title; }
    public void setTitle(String title) { this.title = title; }

    public String getDescription() { return description; }
    public void setDescription(String description) { this.description = description; }

    public String getCategory() { return category; }
    public void setCategory(String category) { this.category = category; }

    public String getDifficulty() { return difficulty; }
    public void setDifficulty(String difficulty) { this.difficulty = difficulty; }

    public String getDuration() { return duration; }
    public void setDuration(String duration) { this.duration = duration; }

    public String getProvider() { return provider; }
    public void setProvider(String provider) { this.provider = provider; }

    public Boolean getIsFree() { return isFree; }
    public void setIsFree(Boolean isFree) { this.isFree = isFree; }

    public String getUrl() { return url; }
    public void setUrl(String url) { this.url = url; }

    public String getTargetRoles() { return targetRoles; }
    public void setTargetRoles(String targetRoles) { this.targetRoles = targetRoles; }

    public String getTags() { return tags; }
    public void setTags(String tags) { this.tags = tags; }

    public String getSkillId() { return skillId; }
    public void setSkillId(String skillId) { this.skillId = skillId; }

    public String getSkillName() { return skillName; }
    public void setSkillName(String skillName) { this.skillName = skillName; }

    public String getThumbnailUrl() { return thumbnailUrl; }
    public void setThumbnailUrl(String thumbnailUrl) { this.thumbnailUrl = thumbnailUrl; }

    public String getPublicationStatus() { return publicationStatus; }
    public void setPublicationStatus(String publicationStatus) { this.publicationStatus = publicationStatus; }

    public String getCreatedByAdminId() { return createdByAdminId; }
    public void setCreatedByAdminId(String createdByAdminId) { this.createdByAdminId = createdByAdminId; }

    public Instant getCreatedAt() { return createdAt; }
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }

    public Instant getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(Instant updatedAt) { this.updatedAt = updatedAt; }
}

