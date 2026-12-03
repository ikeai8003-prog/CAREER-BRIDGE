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
@Table(name = "mentorship_requests")
public class MentorshipRequest {

    @Id
    @Column(name = "id", length = 191, nullable = false)
    private String id;

    @Column(name = "menteeId", length = 191, nullable = false)
    private String menteeId;

    @Column(name = "mentorUserId", length = 191, nullable = false)
    private String mentorUserId;

    @Column(name = "reason", columnDefinition = "TEXT", nullable = false)
    private String reason;

    @Column(name = "preferredTopics", length = 512)
    private String preferredTopics;

    @Column(name = "status", length = 32, nullable = false)
    private String status = "PENDING";

    @Column(name = "responseNote", columnDefinition = "TEXT")
    private String responseNote;

    @Column(name = "createdAt", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "updatedAt", nullable = false)
    private Instant updatedAt;

    @PrePersist
    public void onCreate() {
        if (this.id == null || this.id.isBlank()) this.id = UUID.randomUUID().toString();
        if (this.status == null || this.status.isBlank()) this.status = "PENDING";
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
    public String getMenteeId() { return menteeId; }
    public void setMenteeId(String menteeId) { this.menteeId = menteeId; }
    public String getMentorUserId() { return mentorUserId; }
    public void setMentorUserId(String mentorUserId) { this.mentorUserId = mentorUserId; }
    public String getReason() { return reason; }
    public void setReason(String reason) { this.reason = reason; }
    public String getPreferredTopics() { return preferredTopics; }
    public void setPreferredTopics(String preferredTopics) { this.preferredTopics = preferredTopics; }
    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }
    public String getResponseNote() { return responseNote; }
    public void setResponseNote(String responseNote) { this.responseNote = responseNote; }
    public Instant getCreatedAt() { return createdAt; }
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }
    public Instant getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(Instant updatedAt) { this.updatedAt = updatedAt; }
}
