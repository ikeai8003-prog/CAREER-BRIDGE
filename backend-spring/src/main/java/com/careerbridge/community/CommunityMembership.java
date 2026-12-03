package com.careerbridge.community;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "community_memberships", uniqueConstraints = {
        @UniqueConstraint(name = "uq_community_user", columnNames = {"communityId", "userId"})
})
public class CommunityMembership {

    @Id
    @Column(name = "id", length = 191, nullable = false)
    private String id;

    @Column(name = "communityId", length = 191, nullable = false)
    private String communityId;

    @Column(name = "userId", length = 191, nullable = false)
    private String userId;

    @Column(name = "role", length = 32, nullable = false)
    private String role = "MEMBER";

    @Column(name = "status", length = 32, nullable = false)
    private String status = "ACTIVE";

    @Column(name = "suspendedReason", columnDefinition = "TEXT")
    private String suspendedReason;

    @Column(name = "joinedAt", nullable = false)
    private Instant joinedAt;

    @Column(name = "updatedAt", nullable = false)
    private Instant updatedAt;

    @PrePersist
    public void onCreate() {
        if (this.id == null || this.id.isBlank()) this.id = UUID.randomUUID().toString();
        if (this.role == null || this.role.isBlank()) this.role = "MEMBER";
        if (this.status == null || this.status.isBlank()) this.status = "ACTIVE";
        Instant now = Instant.now();
        if (this.joinedAt == null) this.joinedAt = now;
        this.updatedAt = now;
    }

    @PreUpdate
    public void onUpdate() {
        this.updatedAt = Instant.now();
    }

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }
    public String getCommunityId() { return communityId; }
    public void setCommunityId(String communityId) { this.communityId = communityId; }
    public String getUserId() { return userId; }
    public void setUserId(String userId) { this.userId = userId; }
    public String getRole() { return role; }
    public void setRole(String role) { this.role = role; }
    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }
    public String getSuspendedReason() { return suspendedReason; }
    public void setSuspendedReason(String suspendedReason) { this.suspendedReason = suspendedReason; }
    public Instant getJoinedAt() { return joinedAt; }
    public void setJoinedAt(Instant joinedAt) { this.joinedAt = joinedAt; }
    public Instant getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(Instant updatedAt) { this.updatedAt = updatedAt; }
}
