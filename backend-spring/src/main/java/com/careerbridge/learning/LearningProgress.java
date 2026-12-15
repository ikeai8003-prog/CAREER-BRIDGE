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
@Table(name = "learningprogress")
public class LearningProgress {

    @Id
    @Column(name = "id", length = 191, nullable = false)
    private String id;

    @Column(name = "userId", length = 191, nullable = false)
    private String userId;

    @Column(name = "courseId", length = 191, nullable = false)
    private String courseId;

    @Column(name = "status", length = 191, nullable = false)
    private String status = "IN_PROGRESS";

    @Column(name = "progressPercent", nullable = false)
    private Integer progressPercent = 0;

    @Column(name = "completedLessons", nullable = false)
    private Integer completedLessons = 0;

    @Column(name = "totalLessons", nullable = false)
    private Integer totalLessons = 8;

    @Column(name = "completedAt")
    private Instant completedAt;

    @Column(name = "notes", columnDefinition = "TEXT")
    private String notes;

    @Column(name = "lastWatchedLessonId", length = 191)
    private String lastWatchedLessonId;

    @Column(name = "lastWatchedAt")
    private Instant lastWatchedAt;

    @Column(name = "weeklyGoalMinutes", nullable = false)
    private Integer weeklyGoalMinutes = 120;

    @Column(name = "streakDays", nullable = false)
    private Integer streakDays = 0;

    @Column(name = "lastActivityDate", length = 32)
    private String lastActivityDate;

    @Column(name = "createdAt", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "updatedAt", nullable = false)
    private Instant updatedAt;

    @PrePersist
    public void onCreate() {
        if (this.id == null || this.id.isBlank()) {
            this.id = UUID.randomUUID().toString();
        }
        if (this.status == null) this.status = "IN_PROGRESS";
        if (this.progressPercent == null) this.progressPercent = 0;
        if (this.completedLessons == null) this.completedLessons = 0;
        if (this.totalLessons == null) this.totalLessons = 8;
        if (this.weeklyGoalMinutes == null) this.weeklyGoalMinutes = 120;
        if (this.streakDays == null) this.streakDays = 0;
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

    public String getCourseId() { return courseId; }
    public void setCourseId(String courseId) { this.courseId = courseId; }

    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }

    public Integer getProgressPercent() { return progressPercent; }
    public void setProgressPercent(Integer progressPercent) { this.progressPercent = progressPercent; }

    public Integer getCompletedLessons() { return completedLessons; }
    public void setCompletedLessons(Integer completedLessons) { this.completedLessons = completedLessons; }

    public Integer getTotalLessons() { return totalLessons; }
    public void setTotalLessons(Integer totalLessons) { this.totalLessons = totalLessons; }

    public Instant getCompletedAt() { return completedAt; }
    public void setCompletedAt(Instant completedAt) { this.completedAt = completedAt; }

    public String getNotes() { return notes; }
    public void setNotes(String notes) { this.notes = notes; }

    public String getLastWatchedLessonId() { return lastWatchedLessonId; }
    public void setLastWatchedLessonId(String lastWatchedLessonId) { this.lastWatchedLessonId = lastWatchedLessonId; }

    public Instant getLastWatchedAt() { return lastWatchedAt; }
    public void setLastWatchedAt(Instant lastWatchedAt) { this.lastWatchedAt = lastWatchedAt; }

    public Integer getWeeklyGoalMinutes() { return weeklyGoalMinutes; }
    public void setWeeklyGoalMinutes(Integer weeklyGoalMinutes) { this.weeklyGoalMinutes = weeklyGoalMinutes; }

    public Integer getStreakDays() { return streakDays; }
    public void setStreakDays(Integer streakDays) { this.streakDays = streakDays; }

    public String getLastActivityDate() { return lastActivityDate; }
    public void setLastActivityDate(String lastActivityDate) { this.lastActivityDate = lastActivityDate; }

    public Instant getCreatedAt() { return createdAt; }
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }

    public Instant getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(Instant updatedAt) { this.updatedAt = updatedAt; }
}

