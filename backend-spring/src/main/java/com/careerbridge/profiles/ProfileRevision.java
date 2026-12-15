package com.careerbridge.profiles;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "profile_revisions")
public class ProfileRevision {

    @Id
    @Column(name = "id", length = 191, nullable = false)
    private String id;

    @Column(name = "organizationType", length = 32, nullable = false)
    private String organizationType; // HOSPITAL | COMPANY

    @Column(name = "organizationId", length = 191, nullable = false)
    private String organizationId;

    @Column(name = "organizationName", length = 191, nullable = false)
    private String organizationName;

    @Column(name = "revisionNumber", nullable = false)
    private Integer revisionNumber = 1;

    @Column(name = "status", length = 32, nullable = false)
    private String status = "PENDING_APPROVAL"; // PENDING_APPROVAL | APPROVED | REJECTED | NOT_SUBMITTED

    @Column(name = "previousDataJson", columnDefinition = "TEXT", nullable = false)
    private String previousDataJson;

    @Column(name = "proposedDataJson", columnDefinition = "TEXT", nullable = false)
    private String proposedDataJson;

    @Column(name = "changedFieldsJson", columnDefinition = "TEXT")
    private String changedFieldsJson;

    @Column(name = "submittedByUserId", length = 191, nullable = false)
    private String submittedByUserId;

    @Column(name = "submittedByName", length = 191)
    private String submittedByName;

    @Column(name = "submittedByEmail", length = 191)
    private String submittedByEmail;

    @Column(name = "submittedAt", nullable = false)
    private Instant submittedAt;

    @Column(name = "reviewedByUserId", length = 191)
    private String reviewedByUserId;

    @Column(name = "reviewedByName", length = 191)
    private String reviewedByName;

    @Column(name = "reviewedAt")
    private Instant reviewedAt;

    @Column(name = "rejectionReason", columnDefinition = "TEXT")
    private String rejectionReason;

    @Column(name = "adminNotes", columnDefinition = "TEXT")
    private String adminNotes;

    @Column(name = "createdAt", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "updatedAt", nullable = false)
    private Instant updatedAt;

    @PrePersist
    public void onCreate() {
        if (this.id == null || this.id.isBlank()) {
            this.id = UUID.randomUUID().toString();
        }
        if (this.revisionNumber == null) this.revisionNumber = 1;
        if (this.status == null || this.status.isBlank()) this.status = "PENDING_APPROVAL";
        Instant now = Instant.now();
        if (this.submittedAt == null) this.submittedAt = now;
        if (this.createdAt == null) this.createdAt = now;
        this.updatedAt = now;
    }

    @PreUpdate
    public void onUpdate() {
        this.updatedAt = Instant.now();
    }

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }

    public String getOrganizationType() { return organizationType; }
    public void setOrganizationType(String organizationType) { this.organizationType = organizationType; }

    public String getOrganizationId() { return organizationId; }
    public void setOrganizationId(String organizationId) { this.organizationId = organizationId; }

    public String getOrganizationName() { return organizationName; }
    public void setOrganizationName(String organizationName) { this.organizationName = organizationName; }

    public Integer getRevisionNumber() { return revisionNumber; }
    public void setRevisionNumber(Integer revisionNumber) { this.revisionNumber = revisionNumber; }

    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }

    public String getPreviousDataJson() { return previousDataJson; }
    public void setPreviousDataJson(String previousDataJson) { this.previousDataJson = previousDataJson; }

    public String getProposedDataJson() { return proposedDataJson; }
    public void setProposedDataJson(String proposedDataJson) { this.proposedDataJson = proposedDataJson; }

    public String getChangedFieldsJson() { return changedFieldsJson; }
    public void setChangedFieldsJson(String changedFieldsJson) { this.changedFieldsJson = changedFieldsJson; }

    public String getSubmittedByUserId() { return submittedByUserId; }
    public void setSubmittedByUserId(String submittedByUserId) { this.submittedByUserId = submittedByUserId; }

    public String getSubmittedByName() { return submittedByName; }
    public void setSubmittedByName(String submittedByName) { this.submittedByName = submittedByName; }

    public String getSubmittedByEmail() { return submittedByEmail; }
    public void setSubmittedByEmail(String submittedByEmail) { this.submittedByEmail = submittedByEmail; }

    public Instant getSubmittedAt() { return submittedAt; }
    public void setSubmittedAt(Instant submittedAt) { this.submittedAt = submittedAt; }

    public String getReviewedByUserId() { return reviewedByUserId; }
    public void setReviewedByUserId(String reviewedByUserId) { this.reviewedByUserId = reviewedByUserId; }

    public String getReviewedByName() { return reviewedByName; }
    public void setReviewedByName(String reviewedByName) { this.reviewedByName = reviewedByName; }

    public Instant getReviewedAt() { return reviewedAt; }
    public void setReviewedAt(Instant reviewedAt) { this.reviewedAt = reviewedAt; }

    public String getRejectionReason() { return rejectionReason; }
    public void setRejectionReason(String rejectionReason) { this.rejectionReason = rejectionReason; }

    public String getAdminNotes() { return adminNotes; }
    public void setAdminNotes(String adminNotes) { this.adminNotes = adminNotes; }

    public Instant getCreatedAt() { return createdAt; }
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }

    public Instant getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(Instant updatedAt) { this.updatedAt = updatedAt; }
}
