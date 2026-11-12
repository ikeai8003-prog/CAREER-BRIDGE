package com.careerbridge.jobs;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "job")
public class Job {

    @Id
    @Column(name = "id", length = 191, nullable = false)
    private String id;

    @Column(name = "employerId", length = 191, nullable = false)
    private String employerId;

    @Column(name = "title", length = 191, nullable = false)
    private String title;

    @Column(name = "companyName", length = 191, nullable = false)
    private String companyName;

    @Column(name = "companyLogo", columnDefinition = "TEXT")
    private String companyLogo;

    @Column(name = "description", columnDefinition = "TEXT", nullable = false)
    private String description;

    @Column(name = "responsibilities", columnDefinition = "TEXT")
    private String responsibilities;

    @Column(name = "requirements", columnDefinition = "TEXT")
    private String requirements;

    @Column(name = "requiredSkills", columnDefinition = "TEXT", nullable = false)
    private String requiredSkills;

    @Column(name = "location", length = 191, nullable = false)
    private String location;

    @Column(name = "workMode", length = 191, nullable = false)
    private String workMode = "HYBRID";

    @Column(name = "employmentType", length = 191, nullable = false)
    private String employmentType = "RETURNERSHIP";

    @Column(name = "isReturnship", nullable = false)
    private Boolean isReturnship = true;

    @Column(name = "minExperienceYears", nullable = false)
    private Integer minExperienceYears = 2;

    @Column(name = "salaryRange", length = 191)
    private String salaryRange;

    @Column(name = "applicationDeadline")
    private Instant applicationDeadline;

    @Column(name = "status", length = 191, nullable = false)
    private String status = "ACTIVE";

    @Column(name = "adminRemarks", columnDefinition = "TEXT")
    private String adminRemarks;

    @Column(name = "createdAt", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "updatedAt", nullable = false)
    private Instant updatedAt;

    @PrePersist
    public void onCreate() {
        if (this.id == null || this.id.isBlank()) this.id = UUID.randomUUID().toString();
        if (this.workMode == null) this.workMode = "HYBRID";
        if (this.employmentType == null) this.employmentType = "RETURNERSHIP";
        if (this.isReturnship == null) this.isReturnship = true;
        if (this.minExperienceYears == null) this.minExperienceYears = 2;
        if (this.status == null) this.status = "ACTIVE";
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
    public String getEmployerId() { return employerId; }
    public void setEmployerId(String employerId) { this.employerId = employerId; }
    public String getTitle() { return title; }
    public void setTitle(String title) { this.title = title; }
    public String getCompanyName() { return companyName; }
    public void setCompanyName(String companyName) { this.companyName = companyName; }
    public String getCompanyLogo() { return companyLogo; }
    public void setCompanyLogo(String companyLogo) { this.companyLogo = companyLogo; }
    public String getDescription() { return description; }
    public void setDescription(String description) { this.description = description; }
    public String getResponsibilities() { return responsibilities; }
    public void setResponsibilities(String responsibilities) { this.responsibilities = responsibilities; }
    public String getRequirements() { return requirements; }
    public void setRequirements(String requirements) { this.requirements = requirements; }
    public String getRequiredSkills() { return requiredSkills; }
    public void setRequiredSkills(String requiredSkills) { this.requiredSkills = requiredSkills; }
    public String getLocation() { return location; }
    public void setLocation(String location) { this.location = location; }
    public String getWorkMode() { return workMode; }
    public void setWorkMode(String workMode) { this.workMode = workMode; }
    public String getEmploymentType() { return employmentType; }
    public void setEmploymentType(String employmentType) { this.employmentType = employmentType; }
    public Boolean getIsReturnship() { return isReturnship; }
    public void setIsReturnship(Boolean isReturnship) { this.isReturnship = isReturnship; }
    public Integer getMinExperienceYears() { return minExperienceYears; }
    public void setMinExperienceYears(Integer minExperienceYears) { this.minExperienceYears = minExperienceYears; }
    public String getSalaryRange() { return salaryRange; }
    public void setSalaryRange(String salaryRange) { this.salaryRange = salaryRange; }
    public Instant getApplicationDeadline() { return applicationDeadline; }
    public void setApplicationDeadline(Instant applicationDeadline) { this.applicationDeadline = applicationDeadline; }
    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }
    public String getAdminRemarks() { return adminRemarks; }
    public void setAdminRemarks(String adminRemarks) { this.adminRemarks = adminRemarks; }
    public Instant getCreatedAt() { return createdAt; }
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }
    public Instant getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(Instant updatedAt) { this.updatedAt = updatedAt; }
}

