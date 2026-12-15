package com.careerbridge.healthrecords;

import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;

/** User reminder (medicine, test, appointment). Fired as an in-app notification by ReminderScheduler. */
@Entity
@Table(name = "reminder", indexes = @Index(name = "idx_reminder_due", columnList = "active,nextDueAt"))
public class Reminder {
    @Id @Column(name = "id", length = 191, nullable = false) private String id;
    @Column(name = "userId", length = 191, nullable = false) private String userId;
    @Column(name = "title", length = 191, nullable = false) private String title;
    @Column(name = "notes", length = 500) private String notes;
    @Column(name = "type", length = 20, nullable = false) private String type = "OTHER";
    @Column(name = "repeatRule", length = 10, nullable = false) private String repeatRule = "NONE";
    @Column(name = "nextDueAt", nullable = false) private Instant nextDueAt;
    @Column(name = "active", nullable = false) private Boolean active = true;
    @Column(name = "lastFiredAt") private Instant lastFiredAt;
    @Column(name = "source", length = 20) private String source;
    @Column(name = "createdAt", nullable = false, updatable = false) private Instant createdAt;
    @Column(name = "updatedAt", nullable = false) private Instant updatedAt;

    @PrePersist
    void onCreate() {
        if (id == null || id.isBlank()) id = UUID.randomUUID().toString();
        createdAt = updatedAt = Instant.now();
    }

    @PreUpdate
    void onUpdate() { updatedAt = Instant.now(); }

    public String getId() { return id; }
    public String getUserId() { return userId; }
    public void setUserId(String v) { userId = v; }
    public String getTitle() { return title; }
    public void setTitle(String v) { title = v; }
    public String getNotes() { return notes; }
    public void setNotes(String v) { notes = v; }
    public String getType() { return type; }
    public void setType(String v) { type = v; }
    public String getRepeatRule() { return repeatRule; }
    public void setRepeatRule(String v) { repeatRule = v; }
    public Instant getNextDueAt() { return nextDueAt; }
    public void setNextDueAt(Instant v) { nextDueAt = v; }
    public Boolean getActive() { return active; }
    public void setActive(Boolean v) { active = v; }
    public Instant getLastFiredAt() { return lastFiredAt; }
    public void setLastFiredAt(Instant v) { lastFiredAt = v; }
    public String getSource() { return source; }
    public void setSource(String v) { source = v; }
    public Instant getCreatedAt() { return createdAt; }
    public Instant getUpdatedAt() { return updatedAt; }
}
