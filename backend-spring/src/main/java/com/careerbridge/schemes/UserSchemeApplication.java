package com.careerbridge.schemes;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(
    name = "user_scheme_application",
    uniqueConstraints = @UniqueConstraint(name = "uq_user_scheme", columnNames = {"user_id", "scheme_id"})
)
public class UserSchemeApplication {

    @Id
    @Column(name = "id", length = 64)
    private String id;

    @Column(name = "user_id", nullable = false, length = 64)
    private String userId;

    @Column(name = "scheme_id", nullable = false, length = 64)
    private String schemeId;

    @Column(name = "status", nullable = false, length = 32)
    private String status = "NOT_APPLIED"; // NOT_APPLIED, APPLIED, APPROVED, REJECTED

    @Column(name = "applied_date", length = 32)
    private String appliedDate;

    @Column(name = "notes", columnDefinition = "TEXT")
    private String notes;

    @Column(name = "created_at", insertable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "updated_at", insertable = false, updatable = false)
    private Instant updatedAt;

    public UserSchemeApplication() {
        this.id = UUID.randomUUID().toString();
    }

    public UserSchemeApplication(String userId, String schemeId) {
        this.id = UUID.randomUUID().toString();
        this.userId = userId;
        this.schemeId = schemeId;
        this.status = "NOT_APPLIED";
    }

    // Getters and Setters
    public String getId() { return id; }
    public void setId(String id) { this.id = id; }

    public String getUserId() { return userId; }
    public void setUserId(String userId) { this.userId = userId; }

    public String getSchemeId() { return schemeId; }
    public void setSchemeId(String schemeId) { this.schemeId = schemeId; }

    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }

    public String getAppliedDate() { return appliedDate; }
    public void setAppliedDate(String appliedDate) { this.appliedDate = appliedDate; }

    public String getNotes() { return notes; }
    public void setNotes(String notes) { this.notes = notes; }

    public Instant getCreatedAt() { return createdAt; }
    public Instant getUpdatedAt() { return updatedAt; }
}
