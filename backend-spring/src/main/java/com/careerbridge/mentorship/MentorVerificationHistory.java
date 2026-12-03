package com.careerbridge.mentorship;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "mentor_verification_history")
public class MentorVerificationHistory {

    @Id
    @Column(name = "id", length = 191, nullable = false)
    private String id;

    @Column(name = "mentorProfileId", length = 191, nullable = false)
    private String mentorProfileId;

    @Column(name = "userId", length = 191, nullable = false)
    private String userId;

    @Column(name = "adminUserId", length = 191)
    private String adminUserId;

    @Column(name = "action", length = 32, nullable = false)
    private String action;

    @Column(name = "reason", columnDefinition = "TEXT")
    private String reason;

    @Column(name = "createdAt", nullable = false, updatable = false)
    private Instant createdAt;

    @PrePersist
    public void onCreate() {
        if (this.id == null || this.id.isBlank()) this.id = UUID.randomUUID().toString();
        if (this.createdAt == null) this.createdAt = Instant.now();
    }

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }
    public String getMentorProfileId() { return mentorProfileId; }
    public void setMentorProfileId(String mentorProfileId) { this.mentorProfileId = mentorProfileId; }
    public String getUserId() { return userId; }
    public void setUserId(String userId) { this.userId = userId; }
    public String getAdminUserId() { return adminUserId; }
    public void setAdminUserId(String adminUserId) { this.adminUserId = adminUserId; }
    public String getAction() { return action; }
    public void setAction(String action) { this.action = action; }
    public String getReason() { return reason; }
    public void setReason(String reason) { this.reason = reason; }
    public Instant getCreatedAt() { return createdAt; }
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }
}
