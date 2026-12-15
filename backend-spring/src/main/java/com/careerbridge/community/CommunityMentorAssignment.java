package com.careerbridge.community;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Index;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;

import java.time.Instant;
import java.util.UUID;

/**
 * Community-specific mentor assignment managed strictly by platform Admins.
 * Kept separate from CommunityMembership so regular membership never grants mentor privileges.
 */
@Entity
@Table(
        name = "community_mentor_assignments",
        uniqueConstraints = {
                @UniqueConstraint(name = "uq_community_mentor", columnNames = {"communityId", "userId"})
        },
        indexes = {
                @Index(name = "idx_cma_comm_status", columnList = "communityId, status"),
                @Index(name = "idx_cma_user_status", columnList = "userId, status")
        }
)
public class CommunityMentorAssignment {

    @Id
    @Column(name = "id", length = 191, nullable = false)
    private String id;

    @Column(name = "communityId", length = 191, nullable = false)
    private String communityId;

    @Column(name = "userId", length = 191, nullable = false)
    private String userId;

    @Column(name = "assignedByAdminId", length = 191)
    private String assignedByAdminId;

    @Column(name = "status", length = 32, nullable = false)
    private String status = "ACTIVE";

    @Column(name = "assignedAt", nullable = false)
    private Instant assignedAt;

    @Column(name = "updatedAt", nullable = false)
    private Instant updatedAt;

    @PrePersist
    public void onCreate() {
        if (this.id == null || this.id.isBlank()) {
            this.id = UUID.randomUUID().toString();
        }
        if (this.status == null || this.status.isBlank()) {
            this.status = "ACTIVE";
        }
        Instant now = Instant.now();
        if (this.assignedAt == null) {
            this.assignedAt = now;
        }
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

    public String getAssignedByAdminId() { return assignedByAdminId; }
    public void setAssignedByAdminId(String assignedByAdminId) { this.assignedByAdminId = assignedByAdminId; }

    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }

    public Instant getAssignedAt() { return assignedAt; }
    public void setAssignedAt(Instant assignedAt) { this.assignedAt = assignedAt; }

    public Instant getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(Instant updatedAt) { this.updatedAt = updatedAt; }
}
