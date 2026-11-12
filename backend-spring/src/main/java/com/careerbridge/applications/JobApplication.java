package com.careerbridge.applications;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "jobapplication")
public class JobApplication {

    @Id
    @Column(name = "id", length = 191, nullable = false)
    private String id;

    @Column(name = "jobId", length = 191, nullable = false)
    private String jobId;

    @Column(name = "userId", length = 191, nullable = false)
    private String userId;

    @Column(name = "status", length = 191, nullable = false)
    private String status = "APPLIED";

    @Column(name = "coverLetter", columnDefinition = "TEXT")
    private String coverLetter;

    @Column(name = "includePassport", nullable = false)
    private Boolean includePassport = true;

    @Column(name = "resumeUrl", columnDefinition = "TEXT")
    private String resumeUrl;

    @Column(name = "employerNotes", columnDefinition = "TEXT")
    private String employerNotes;

    @Column(name = "appliedAt", nullable = false, updatable = false)
    private Instant appliedAt;

    @Column(name = "updatedAt", nullable = false)
    private Instant updatedAt;

    @PrePersist
    public void onCreate() {
        if (this.id == null || this.id.isBlank()) this.id = UUID.randomUUID().toString();
        if (this.status == null) this.status = "APPLIED";
        if (this.includePassport == null) this.includePassport = true;
        Instant now = Instant.now();
        if (this.appliedAt == null) this.appliedAt = now;
        this.updatedAt = now;
    }

    @PreUpdate
    public void onUpdate() {
        this.updatedAt = Instant.now();
    }

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }
    public String getJobId() { return jobId; }
    public void setJobId(String jobId) { this.jobId = jobId; }
    public String getUserId() { return userId; }
    public void setUserId(String userId) { this.userId = userId; }
    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }
    public String getCoverLetter() { return coverLetter; }
    public void setCoverLetter(String coverLetter) { this.coverLetter = coverLetter; }
    public Boolean getIncludePassport() { return includePassport; }
    public void setIncludePassport(Boolean includePassport) { this.includePassport = includePassport; }
    public String getResumeUrl() { return resumeUrl; }
    public void setResumeUrl(String resumeUrl) { this.resumeUrl = resumeUrl; }
    public String getEmployerNotes() { return employerNotes; }
    public void setEmployerNotes(String employerNotes) { this.employerNotes = employerNotes; }
    public Instant getAppliedAt() { return appliedAt; }
    public void setAppliedAt(Instant appliedAt) { this.appliedAt = appliedAt; }
    public Instant getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(Instant updatedAt) { this.updatedAt = updatedAt; }
}

