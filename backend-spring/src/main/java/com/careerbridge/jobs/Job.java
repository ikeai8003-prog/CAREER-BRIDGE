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

    @Column(name = "companyId", length = 191)
    private String companyId;

    @Column(name = "jobRole", length = 191)
    private String jobRole;

    @Column(name = "title", length = 191, nullable = false)
    private String title;

    @Column(name = "companyName", length = 191, nullable = false)
    private String companyName;

    @Column(name = "companyLogo", columnDefinition = "TEXT")
    private String companyLogo;

    @Column(name = "description", columnDefinition = "TEXT", nullable = false)
    private String description;

    @Column(name = "descriptionFormat", length = 32)
    private String descriptionFormat = "HTML";

    @Column(name = "department", length = 191)
    private String department;

    @Column(name = "responsibilities", columnDefinition = "TEXT")
    private String responsibilities;

    @Column(name = "responsibilitiesListJson", columnDefinition = "TEXT")
    private String responsibilitiesListJson;

    @Column(name = "requirements", columnDefinition = "TEXT")
    private String requirements;

    @Column(name = "requiredSkills", columnDefinition = "TEXT", nullable = false)
    private String requiredSkills;

    @Column(name = "requiredSkillsListJson", columnDefinition = "TEXT")
    private String requiredSkillsListJson;

    @Column(name = "qualificationsListJson", columnDefinition = "TEXT")
    private String qualificationsListJson;

    @Column(name = "benefitsListJson", columnDefinition = "TEXT")
    private String benefitsListJson;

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

    @Column(name = "requiredExperience", length = 191)
    private String requiredExperience;

    @Column(name = "workingHours", length = 191)
    private String workingHours;

    @Column(name = "flexibleWorkingHours")
    private Boolean flexibleWorkingHours = false;

    @Column(name = "partTimeAvailable")
    private Boolean partTimeAvailable = false;

    @Column(name = "careerBreakFriendly")
    private Boolean careerBreakFriendly = true;

    @Column(name = "maternityReturnerFriendly")
    private Boolean maternityReturnerFriendly = false;

    @Column(name = "trainingAndRejoiningSupport", columnDefinition = "TEXT")
    private String trainingAndRejoiningSupport;

    @Column(name = "numberOfOpenings")
    private Integer numberOfOpenings = 1;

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
    public String getCompanyId() { return companyId; }
    public void setCompanyId(String companyId) { this.companyId = companyId; }
    public String getJobRole() { return jobRole; }
    public void setJobRole(String jobRole) { this.jobRole = jobRole; }
    public String getTitle() { return title; }
    public void setTitle(String title) { this.title = title; }
    public String getCompanyName() { return companyName; }
    public void setCompanyName(String companyName) { this.companyName = companyName; }
    public String getCompanyLogo() { return companyLogo; }
    public void setCompanyLogo(String companyLogo) { this.companyLogo = companyLogo; }
    public String getDescription() { return description; }
    public void setDescription(String description) { this.description = description; }
    public String getDescriptionFormat() { return descriptionFormat; }
    public void setDescriptionFormat(String descriptionFormat) { this.descriptionFormat = descriptionFormat; }
    public String getDepartment() { return department; }
    public void setDepartment(String department) { this.department = department; }
    public String getResponsibilities() { return responsibilities; }
    public void setResponsibilities(String responsibilities) { this.responsibilities = responsibilities; }
    public String getResponsibilitiesListJson() { return responsibilitiesListJson; }
    public void setResponsibilitiesListJson(String responsibilitiesListJson) { this.responsibilitiesListJson = responsibilitiesListJson; }
    public String getRequirements() { return requirements; }
    public void setRequirements(String requirements) { this.requirements = requirements; }
    public String getRequiredSkills() { return requiredSkills; }
    public void setRequiredSkills(String requiredSkills) { this.requiredSkills = requiredSkills; }
    public String getRequiredSkillsListJson() { return requiredSkillsListJson; }
    public void setRequiredSkillsListJson(String requiredSkillsListJson) { this.requiredSkillsListJson = requiredSkillsListJson; }
    public String getQualificationsListJson() { return qualificationsListJson; }
    public void setQualificationsListJson(String qualificationsListJson) { this.qualificationsListJson = qualificationsListJson; }
    public String getBenefitsListJson() { return benefitsListJson; }
    public void setBenefitsListJson(String benefitsListJson) { this.benefitsListJson = benefitsListJson; }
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
    public String getRequiredExperience() { return requiredExperience; }
    public void setRequiredExperience(String requiredExperience) { this.requiredExperience = requiredExperience; }
    public String getWorkingHours() { return workingHours; }
    public void setWorkingHours(String workingHours) { this.workingHours = workingHours; }
    public Boolean getFlexibleWorkingHours() { return flexibleWorkingHours; }
    public void setFlexibleWorkingHours(Boolean flexibleWorkingHours) { this.flexibleWorkingHours = flexibleWorkingHours; }
    public Boolean getPartTimeAvailable() { return partTimeAvailable; }
    public void setPartTimeAvailable(Boolean partTimeAvailable) { this.partTimeAvailable = partTimeAvailable; }
    public Boolean getCareerBreakFriendly() { return careerBreakFriendly; }
    public void setCareerBreakFriendly(Boolean careerBreakFriendly) { this.careerBreakFriendly = careerBreakFriendly; }
    public Boolean getMaternityReturnerFriendly() { return maternityReturnerFriendly; }
    public void setMaternityReturnerFriendly(Boolean maternityReturnerFriendly) { this.maternityReturnerFriendly = maternityReturnerFriendly; }
    public String getTrainingAndRejoiningSupport() { return trainingAndRejoiningSupport; }
    public void setTrainingAndRejoiningSupport(String trainingAndRejoiningSupport) { this.trainingAndRejoiningSupport = trainingAndRejoiningSupport; }
    public Integer getNumberOfOpenings() { return numberOfOpenings; }
    public void setNumberOfOpenings(Integer numberOfOpenings) { this.numberOfOpenings = numberOfOpenings; }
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

