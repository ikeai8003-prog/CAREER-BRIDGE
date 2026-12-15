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
@Table(name = "mentor_profiles")
public class MentorProfile {

    @Id
    @Column(name = "id", length = 191, nullable = false)
    private String id;

    @Column(name = "userId", length = 191, nullable = false, unique = true)
    private String userId;

    @Column(name = "companyName", length = 191)
    private String companyName;

    @Column(name = "currentJobRole", length = 191, nullable = false)
    private String currentJobRole;

    @Column(name = "industry", length = 191, nullable = false)
    private String industry;

    @Column(name = "yearsExperience", nullable = false)
    private Integer yearsExperience = 0;

    @Column(name = "skills", columnDefinition = "TEXT", nullable = false)
    private String skills;

    @Column(name = "mentorshipAreas", columnDefinition = "TEXT", nullable = false)
    private String mentorshipAreas;

    @Column(name = "languages", length = 255)
    private String languages;

    @Column(name = "bio", columnDefinition = "TEXT", nullable = false)
    private String bio;

    @Column(name = "linkedinUrl", length = 512)
    private String linkedinUrl;

    @Column(name = "supportingInfo", columnDefinition = "TEXT")
    private String supportingInfo;

    @Column(name = "availabilityStatus", length = 32, nullable = false)
    private String availabilityStatus = "AVAILABLE";

    @Column(name = "availabilityNotes", columnDefinition = "TEXT")
    private String availabilityNotes;

    @Column(name = "verificationStatus", length = 32, nullable = false)
    private String verificationStatus = "PENDING";

    @Column(name = "addedMethod", length = 32, nullable = false)
    private String addedMethod = "APPLICATION";

    @Column(name = "addedByAdminId", length = 191)
    private String addedByAdminId;

    @Column(name = "isActive", nullable = false)
    private Boolean isActive = true;

    @Column(name = "resumeDocumentKey", length = 255)
    private String resumeDocumentKey;

    @Column(name = "resumeFilename", length = 255)
    private String resumeFilename;

    @Column(name = "rejectionReason", columnDefinition = "TEXT")
    private String rejectionReason;

    @Column(name = "verifiedAt")
    private Instant verifiedAt;

    @Column(name = "createdAt", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "updatedAt", nullable = false)
    private Instant updatedAt;

    @PrePersist
    public void onCreate() {
        if (this.id == null || this.id.isBlank()) this.id = UUID.randomUUID().toString();
        if (this.yearsExperience == null) this.yearsExperience = 0;
        if (this.availabilityStatus == null || this.availabilityStatus.isBlank()) this.availabilityStatus = "AVAILABLE";
        if (this.verificationStatus == null || this.verificationStatus.isBlank()) this.verificationStatus = "PENDING";
        if (this.addedMethod == null || this.addedMethod.isBlank()) this.addedMethod = "APPLICATION";
        if (this.isActive == null) this.isActive = true;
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
    public String getUserId() { return userId; }
    public void setUserId(String userId) { this.userId = userId; }
    public String getCompanyName() { return companyName; }
    public void setCompanyName(String companyName) { this.companyName = companyName; }
    public String getCurrentJobRole() { return currentJobRole; }
    public void setCurrentJobRole(String currentJobRole) { this.currentJobRole = currentJobRole; }
    public String getIndustry() { return industry; }
    public void setIndustry(String industry) { this.industry = industry; }
    public Integer getYearsExperience() { return yearsExperience; }
    public void setYearsExperience(Integer yearsExperience) { this.yearsExperience = yearsExperience; }
    public String getSkills() { return skills; }
    public void setSkills(String skills) { this.skills = skills; }
    public String getMentorshipAreas() { return mentorshipAreas; }
    public void setMentorshipAreas(String mentorshipAreas) { this.mentorshipAreas = mentorshipAreas; }
    public String getLanguages() { return languages; }
    public void setLanguages(String languages) { this.languages = languages; }
    public String getBio() { return bio; }
    public void setBio(String bio) { this.bio = bio; }
    public String getLinkedinUrl() { return linkedinUrl; }
    public void setLinkedinUrl(String linkedinUrl) { this.linkedinUrl = linkedinUrl; }
    public String getSupportingInfo() { return supportingInfo; }
    public void setSupportingInfo(String supportingInfo) { this.supportingInfo = supportingInfo; }
    public String getAvailabilityStatus() { return availabilityStatus; }
    public void setAvailabilityStatus(String availabilityStatus) { this.availabilityStatus = availabilityStatus; }
    public String getAvailabilityNotes() { return availabilityNotes; }
    public void setAvailabilityNotes(String availabilityNotes) { this.availabilityNotes = availabilityNotes; }
    public String getVerificationStatus() { return verificationStatus; }
    public void setVerificationStatus(String verificationStatus) { this.verificationStatus = verificationStatus; }
    public String getAddedMethod() { return addedMethod; }
    public void setAddedMethod(String addedMethod) { this.addedMethod = addedMethod; }
    public String getAddedByAdminId() { return addedByAdminId; }
    public void setAddedByAdminId(String addedByAdminId) { this.addedByAdminId = addedByAdminId; }
    public Boolean getIsActive() { return isActive; }
    public void setIsActive(Boolean isActive) { this.isActive = isActive; }
    public String getResumeDocumentKey() { return resumeDocumentKey; }
    public void setResumeDocumentKey(String resumeDocumentKey) { this.resumeDocumentKey = resumeDocumentKey; }
    public String getResumeFilename() { return resumeFilename; }
    public void setResumeFilename(String resumeFilename) { this.resumeFilename = resumeFilename; }
    public String getRejectionReason() { return rejectionReason; }
    public void setRejectionReason(String rejectionReason) { this.rejectionReason = rejectionReason; }
    public Instant getVerifiedAt() { return verifiedAt; }
    public void setVerifiedAt(Instant verifiedAt) { this.verifiedAt = verifiedAt; }
    public Instant getCreatedAt() { return createdAt; }
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }
    public Instant getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(Instant updatedAt) { this.updatedAt = updatedAt; }
}
