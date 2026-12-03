package com.careerbridge.mentorship;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "mentorship_sessions")
public class MentorshipSession {

    @Id
    @Column(name = "id", length = 191, nullable = false)
    private String id;

    @Column(name = "requestId", length = 191, nullable = false)
    private String requestId;

    @Column(name = "mentorUserId", length = 191, nullable = false)
    private String mentorUserId;

    @Column(name = "menteeId", length = 191, nullable = false)
    private String menteeId;

    @Column(name = "title", length = 191, nullable = false)
    private String title;

    @Column(name = "scheduledAt", nullable = false)
    private Instant scheduledAt;

    @Column(name = "durationMinutes", nullable = false)
    private Integer durationMinutes = 45;

    @Column(name = "meetingLink", length = 512)
    private String meetingLink;

    @Column(name = "notes", columnDefinition = "TEXT")
    private String notes;

    @Column(name = "status", length = 32, nullable = false)
    private String status = "SCHEDULED";

    @Column(name = "createdAt", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "updatedAt", nullable = false)
    private Instant updatedAt;

    @PrePersist
    public void onCreate() {
        if (this.id == null || this.id.isBlank()) this.id = UUID.randomUUID().toString();
        if (this.durationMinutes == null) this.durationMinutes = 45;
        if (this.status == null || this.status.isBlank()) this.status = "SCHEDULED";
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
    public String getRequestId() { return requestId; }
    public void setRequestId(String requestId) { this.requestId = requestId; }
    public String getMentorUserId() { return mentorUserId; }
    public void setMentorUserId(String mentorUserId) { this.mentorUserId = mentorUserId; }
    public String getMenteeId() { return menteeId; }
    public void setMenteeId(String menteeId) { this.menteeId = menteeId; }
    public String getTitle() { return title; }
    public void setTitle(String title) { this.title = title; }
    public Instant getScheduledAt() { return scheduledAt; }
    public void setScheduledAt(Instant scheduledAt) { this.scheduledAt = scheduledAt; }
    public Integer getDurationMinutes() { return durationMinutes; }
    public void setDurationMinutes(Integer durationMinutes) { this.durationMinutes = durationMinutes; }
    public String getMeetingLink() { return meetingLink; }
    public void setMeetingLink(String meetingLink) { this.meetingLink = meetingLink; }
    public String getNotes() { return notes; }
    public void setNotes(String notes) { this.notes = notes; }
    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }
    public Instant getCreatedAt() { return createdAt; }
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }
    public Instant getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(Instant updatedAt) { this.updatedAt = updatedAt; }
}
