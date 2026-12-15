package com.careerbridge.learning;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "learning_lesson_completions")
public class LearningLessonCompletion {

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

    @Column(name = "completionType", length = 64, nullable = false)
    private String completionType = "LESSON_READ";

    @Column(name = "completedAt", nullable = false)
    private Instant completedAt;

    @PrePersist
    public void onCreate() {
        if (this.id == null || this.id.isBlank()) this.id = UUID.randomUUID().toString();
        if (this.completionType == null || this.completionType.isBlank()) this.completionType = "LESSON_READ";
        if (this.completedAt == null) this.completedAt = Instant.now();
    }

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
    public String getCompletionType() { return completionType; }
    public void setCompletionType(String completionType) { this.completionType = completionType; }
    public Instant getCompletedAt() { return completedAt; }
    public void setCompletedAt(Instant completedAt) { this.completedAt = completedAt; }
}
