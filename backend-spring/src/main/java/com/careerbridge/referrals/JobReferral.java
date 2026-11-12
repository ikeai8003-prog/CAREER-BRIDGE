package com.careerbridge.referrals;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "jobreferral")
public class JobReferral {

    @Id
    @Column(name = "id", length = 191, nullable = false)
    private String id;

    @Column(name = "referrerId", length = 191, nullable = false)
    private String referrerId;

    @Column(name = "candidateName", length = 191, nullable = false)
    private String candidateName;

    @Column(name = "candidateEmail", length = 191, nullable = false)
    private String candidateEmail;

    @Column(name = "candidatePhone", length = 191)
    private String candidatePhone;

    @Column(name = "companyName", length = 191, nullable = false)
    private String companyName;

    @Column(name = "jobTitle", length = 191, nullable = false)
    private String jobTitle;

    @Column(name = "jobLocation", length = 191)
    private String jobLocation;

    @Column(name = "jobDescription", columnDefinition = "TEXT", nullable = false)
    private String jobDescription;

    @Column(name = "referralLink", columnDefinition = "TEXT")
    private String referralLink;

    @Column(name = "additionalNotes", columnDefinition = "TEXT")
    private String additionalNotes;

    @Column(name = "status", length = 191, nullable = false)
    private String status = "PENDING";

    @Column(name = "adminRemarks", columnDefinition = "TEXT")
    private String adminRemarks;

    @Column(name = "reviewedByAdminId", length = 191)
    private String reviewedByAdminId;

    @Column(name = "reviewedAt")
    private Instant reviewedAt;

    @Column(name = "createdAt", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "updatedAt", nullable = false)
    private Instant updatedAt;

    @PrePersist
    public void onCreate() {
        if (this.id == null || this.id.isBlank()) {
            this.id = UUID.randomUUID().toString();
        }
        if (this.status == null || this.status.isBlank()) {
            this.status = "PENDING";
        }
        Instant now = Instant.now();
        if (this.createdAt == null) {
            this.createdAt = now;
        }
        this.updatedAt = now;
    }

    @PreUpdate
    public void onUpdate() {
        this.updatedAt = Instant.now();
    }

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }

    public String getReferrerId() { return referrerId; }
    public void setReferrerId(String referrerId) { this.referrerId = referrerId; }

    public String getCandidateName() { return candidateName; }
    public void setCandidateName(String candidateName) { this.candidateName = candidateName; }

    public String getCandidateEmail() { return candidateEmail; }
    public void setCandidateEmail(String candidateEmail) { this.candidateEmail = candidateEmail; }

    public String getCandidatePhone() { return candidatePhone; }
    public void setCandidatePhone(String candidatePhone) { this.candidatePhone = candidatePhone; }

    public String getCompanyName() { return companyName; }
    public void setCompanyName(String companyName) { this.companyName = companyName; }

    public String getJobTitle() { return jobTitle; }
    public void setJobTitle(String jobTitle) { this.jobTitle = jobTitle; }

    public String getJobLocation() { return jobLocation; }
    public void setJobLocation(String jobLocation) { this.jobLocation = jobLocation; }

    public String getJobDescription() { return jobDescription; }
    public void setJobDescription(String jobDescription) { this.jobDescription = jobDescription; }

    public String getReferralLink() { return referralLink; }
    public void setReferralLink(String referralLink) { this.referralLink = referralLink; }

    public String getAdditionalNotes() { return additionalNotes; }
    public void setAdditionalNotes(String additionalNotes) { this.additionalNotes = additionalNotes; }

    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }

    public String getAdminRemarks() { return adminRemarks; }
    public void setAdminRemarks(String adminRemarks) { this.adminRemarks = adminRemarks; }

    public String getReviewedByAdminId() { return reviewedByAdminId; }
    public void setReviewedByAdminId(String reviewedByAdminId) { this.reviewedByAdminId = reviewedByAdminId; }

    public Instant getReviewedAt() { return reviewedAt; }
    public void setReviewedAt(Instant reviewedAt) { this.reviewedAt = reviewedAt; }

    public Instant getCreatedAt() { return createdAt; }
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }

    public Instant getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(Instant updatedAt) { this.updatedAt = updatedAt; }
}

