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
@Table(name = "learning_modules")
public class LearningModule {

    @Id
    @Column(name = "id", length = 191, nullable = false)
    private String id;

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

    @Column(name = "passingQuizScore", nullable = false)
    private Integer passingQuizScore = 70;

    @Column(name = "assignmentTitle", length = 191)
    private String assignmentTitle;

    @Column(name = "assignmentInstructions", columnDefinition = "TEXT")
    private String assignmentInstructions;

    @Column(name = "assignmentRequired", nullable = false)
    private Boolean assignmentRequired = false;

    @Column(name = "assignmentType", length = 32, nullable = false)
    private String assignmentType = "QUIZ";

    @Column(name = "createdAt", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "updatedAt", nullable = false)
    private Instant updatedAt;

    @PrePersist
    public void onCreate() {
        if (this.id == null || this.id.isBlank()) this.id = UUID.randomUUID().toString();
        if (this.sortOrder == null) this.sortOrder = 1;
        if (this.isRequired == null) this.isRequired = true;
        if (this.passingQuizScore == null) this.passingQuizScore = 70;
        if (this.assignmentRequired == null) this.assignmentRequired = false;
        if (this.assignmentType == null || this.assignmentType.isBlank()) this.assignmentType = "QUIZ";
        Instant now = Instant.now();
        if (this.createdAt == null) this.createdAt = now;
        this.updatedAt = now;
    }

    @PreUpdate
    public void onUpdate() { this.updatedAt = Instant.now(); }

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }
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
    public Integer getPassingQuizScore() { return passingQuizScore; }
    public void setPassingQuizScore(Integer passingQuizScore) { this.passingQuizScore = passingQuizScore; }
    public String getAssignmentTitle() { return assignmentTitle; }
    public void setAssignmentTitle(String assignmentTitle) { this.assignmentTitle = assignmentTitle; }
    public String getAssignmentInstructions() { return assignmentInstructions; }
    public void setAssignmentInstructions(String assignmentInstructions) { this.assignmentInstructions = assignmentInstructions; }
    public Boolean getAssignmentRequired() { return assignmentRequired; }
    public void setAssignmentRequired(Boolean assignmentRequired) { this.assignmentRequired = assignmentRequired; }
    public String getAssignmentType() { return assignmentType; }
    public void setAssignmentType(String assignmentType) { this.assignmentType = assignmentType; }
    public Instant getCreatedAt() { return createdAt; }
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }
    public Instant getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(Instant updatedAt) { this.updatedAt = updatedAt; }
}
