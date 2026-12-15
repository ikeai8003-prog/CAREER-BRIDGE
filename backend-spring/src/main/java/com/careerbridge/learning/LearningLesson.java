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
@Table(name = "learning_lessons")
public class LearningLesson {

    @Id
    @Column(name = "id", length = 191, nullable = false)
    private String id;

    @Column(name = "moduleId", length = 191, nullable = false)
    private String moduleId;

    @Column(name = "courseId", length = 191, nullable = false)
    private String courseId;

    @Column(name = "title", length = 191, nullable = false)
    private String title;

    @Column(name = "description", columnDefinition = "TEXT")
    private String description;

    @Column(name = "sortOrder", nullable = false)
    private Integer sortOrder = 1;

    @Column(name = "isRequired", nullable = false)
    private Boolean isRequired = true;

    @Column(name = "lessonType", length = 32, nullable = false)
    private String lessonType = "VIDEO";

    @Column(name = "resourceUrl", length = 512)
    private String resourceUrl;

    @Column(name = "supplementaryNotes", columnDefinition = "TEXT")
    private String supplementaryNotes;

    @Column(name = "durationSeconds", nullable = false)
    private Integer durationSeconds = 0;

    @Column(name = "createdAt", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "updatedAt", nullable = false)
    private Instant updatedAt;

    @PrePersist
    public void onCreate() {
        if (this.id == null || this.id.isBlank()) this.id = UUID.randomUUID().toString();
        if (this.sortOrder == null) this.sortOrder = 1;
        if (this.isRequired == null) this.isRequired = true;
        if (this.lessonType == null || this.lessonType.isBlank()) this.lessonType = "VIDEO";
        if (this.durationSeconds == null) this.durationSeconds = 0;
        Instant now = Instant.now();
        if (this.createdAt == null) this.createdAt = now;
        this.updatedAt = now;
    }

    @PreUpdate
    public void onUpdate() { this.updatedAt = Instant.now(); }

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }
    public String getModuleId() { return moduleId; }
    public void setModuleId(String moduleId) { this.moduleId = moduleId; }
    public String getCourseId() { return courseId; }
    public void setCourseId(String courseId) { this.courseId = courseId; }
    public String getTitle() { return title; }
    public void setTitle(String title) { this.title = title; }
    public String getDescription() { return description; }
    public void setDescription(String description) { this.description = description; }
    public Integer getSortOrder() { return sortOrder; }
    public void setSortOrder(Integer sortOrder) { this.sortOrder = sortOrder; }
    public Boolean getIsRequired() { return isRequired; }
    public void setIsRequired(Boolean isRequired) { this.isRequired = isRequired; }
    public String getLessonType() { return lessonType; }
    public void setLessonType(String lessonType) { this.lessonType = lessonType; }
    public String getResourceUrl() { return resourceUrl; }
    public void setResourceUrl(String resourceUrl) { this.resourceUrl = resourceUrl; }
    public String getSupplementaryNotes() { return supplementaryNotes; }
    public void setSupplementaryNotes(String supplementaryNotes) { this.supplementaryNotes = supplementaryNotes; }
    public Integer getDurationSeconds() { return durationSeconds; }
    public void setDurationSeconds(Integer durationSeconds) { this.durationSeconds = durationSeconds; }
    public Instant getCreatedAt() { return createdAt; }
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }
    public Instant getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(Instant updatedAt) { this.updatedAt = updatedAt; }
}
