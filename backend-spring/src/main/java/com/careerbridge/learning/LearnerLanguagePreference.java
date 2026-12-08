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
@Table(name = "learner_language_preferences")
public class LearnerLanguagePreference {

    @Id
    @Column(name = "id", length = 191, nullable = false)
    private String id;

    @Column(name = "userId", length = 191, nullable = false, unique = true)
    private String userId;

    @Column(name = "preferredAudioLanguage", length = 16, nullable = false)
    private String preferredAudioLanguage = "en";

    @Column(name = "preferredSubtitleLanguage", length = 16)
    private String preferredSubtitleLanguage;

    @Column(name = "preferredPlaybackSpeed", nullable = false)
    private Double preferredPlaybackSpeed = 1.0;

    @Column(name = "preferredQuality", length = 16, nullable = false)
    private String preferredQuality = "auto";

    @Column(name = "weeklyGoalMinutes", nullable = false)
    private Integer weeklyGoalMinutes = 120;

    @Column(name = "updatedAt", nullable = false)
    private Instant updatedAt;

    @PrePersist
    public void onCreate() {
        if (this.id == null || this.id.isBlank()) this.id = UUID.randomUUID().toString();
        if (this.preferredAudioLanguage == null || this.preferredAudioLanguage.isBlank()) this.preferredAudioLanguage = "en";
        if (this.preferredPlaybackSpeed == null) this.preferredPlaybackSpeed = 1.0;
        if (this.preferredQuality == null || this.preferredQuality.isBlank()) this.preferredQuality = "auto";
        if (this.weeklyGoalMinutes == null) this.weeklyGoalMinutes = 120;
        this.updatedAt = Instant.now();
    }

    @PreUpdate
    public void onUpdate() { this.updatedAt = Instant.now(); }

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }
    public String getUserId() { return userId; }
    public void setUserId(String userId) { this.userId = userId; }
    public String getPreferredAudioLanguage() { return preferredAudioLanguage; }
    public void setPreferredAudioLanguage(String preferredAudioLanguage) { this.preferredAudioLanguage = preferredAudioLanguage; }
    public String getPreferredSubtitleLanguage() { return preferredSubtitleLanguage; }
    public void setPreferredSubtitleLanguage(String preferredSubtitleLanguage) { this.preferredSubtitleLanguage = preferredSubtitleLanguage; }
    public Double getPreferredPlaybackSpeed() { return preferredPlaybackSpeed; }
    public void setPreferredPlaybackSpeed(Double preferredPlaybackSpeed) { this.preferredPlaybackSpeed = preferredPlaybackSpeed; }
    public String getPreferredQuality() { return preferredQuality; }
    public void setPreferredQuality(String preferredQuality) { this.preferredQuality = preferredQuality; }
    public Integer getWeeklyGoalMinutes() { return weeklyGoalMinutes; }
    public void setWeeklyGoalMinutes(Integer weeklyGoalMinutes) { this.weeklyGoalMinutes = weeklyGoalMinutes; }
    public Instant getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(Instant updatedAt) { this.updatedAt = updatedAt; }
}
