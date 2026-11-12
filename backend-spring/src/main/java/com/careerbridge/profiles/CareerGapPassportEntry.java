package com.careerbridge.profiles;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "careergappassportentry")
public class CareerGapPassportEntry {

    @Id
    @Column(name = "id", length = 191, nullable = false)
    private String id;

    @Column(name = "userId", length = 191, nullable = false)
    private String userId;

    @Column(name = "category", length = 191, nullable = false)
    private String category;

    @Column(name = "title", length = 191, nullable = false)
    private String title;

    @Column(name = "organization", length = 191)
    private String organization;

    @Column(name = "startDate", length = 191)
    private String startDate;

    @Column(name = "endDate", length = 191)
    private String endDate;

    @Column(name = "isOngoing", nullable = false)
    private Boolean isOngoing = false;

    @Column(name = "description", columnDefinition = "TEXT", nullable = false)
    private String description;

    @Column(name = "skillsDemonstrated", columnDefinition = "TEXT")
    private String skillsDemonstrated;

    @Column(name = "evidenceUrl", columnDefinition = "TEXT")
    private String evidenceUrl;

    @Column(name = "sortOrder", nullable = false)
    private Integer sortOrder = 0;

    @Column(name = "createdAt", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "updatedAt", nullable = false)
    private Instant updatedAt;

    @PrePersist
    public void onCreate() {
        if (this.id == null || this.id.isBlank()) this.id = UUID.randomUUID().toString();
        if (this.isOngoing == null) this.isOngoing = false;
        if (this.sortOrder == null) this.sortOrder = 0;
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
    public String getUserId() { return userId; }
    public void setUserId(String userId) { this.userId = userId; }
    public String getCategory() { return category; }
    public void setCategory(String category) { this.category = category; }
    public String getTitle() { return title; }
    public void setTitle(String title) { this.title = title; }
    public String getOrganization() { return organization; }
    public void setOrganization(String organization) { this.organization = organization; }
    public String getStartDate() { return startDate; }
    public void setStartDate(String startDate) { this.startDate = startDate; }
    public String getEndDate() { return endDate; }
    public void setEndDate(String endDate) { this.endDate = endDate; }
    public Boolean getIsOngoing() { return isOngoing; }
    public void setIsOngoing(Boolean isOngoing) { this.isOngoing = isOngoing; }
    public String getDescription() { return description; }
    public void setDescription(String description) { this.description = description; }
    public String getSkillsDemonstrated() { return skillsDemonstrated; }
    public void setSkillsDemonstrated(String skillsDemonstrated) { this.skillsDemonstrated = skillsDemonstrated; }
    public String getEvidenceUrl() { return evidenceUrl; }
    public void setEvidenceUrl(String evidenceUrl) { this.evidenceUrl = evidenceUrl; }
    public Integer getSortOrder() { return sortOrder; }
    public void setSortOrder(Integer sortOrder) { this.sortOrder = sortOrder; }
    public Instant getCreatedAt() { return createdAt; }
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }
    public Instant getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(Instant updatedAt) { this.updatedAt = updatedAt; }
}

