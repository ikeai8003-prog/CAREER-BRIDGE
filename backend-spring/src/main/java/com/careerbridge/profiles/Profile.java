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
@Table(name = "profile")
public class Profile {

    @Id
    @Column(name = "id", length = 191, nullable = false)
    private String id;

    @Column(name = "userId", length = 191, nullable = false, unique = true)
    private String userId;

    @Column(name = "fullName", length = 191, nullable = false)
    private String fullName;

    @Column(name = "phone", length = 191)
    private String phone;

    @Column(name = "phoneCountryCode", length = 16)
    private String phoneCountryCode;

    @Column(name = "phoneNationalNumber", length = 32)
    private String phoneNationalNumber;

    @Column(name = "headline", columnDefinition = "TEXT")
    private String headline;

    @Column(name = "bio", columnDefinition = "TEXT")
    private String bio;

    @Column(name = "lifeSituation", length = 191)
    private String lifeSituation = "CAREER_BREAK_RETURN";

    @Column(name = "pregnancyStage", length = 191)
    private String pregnancyStage;

    @Column(name = "expectedDeliveryDate", length = 191)
    private String expectedDeliveryDate;

    @Column(name = "healthcareSupportPreferences", columnDefinition = "TEXT")
    private String healthcareSupportPreferences;

    @Column(name = "postpartumSupportPreferences", columnDefinition = "TEXT")
    private String postpartumSupportPreferences;

    @Column(name = "additionalSupportRequirements", columnDefinition = "TEXT")
    private String additionalSupportRequirements;

    @Column(name = "leaveStartDate", length = 191)
    private String leaveStartDate;

    @Column(name = "expectedReturnDate", length = 191)
    private String expectedReturnDate;

    @Column(name = "childcarePreference", columnDefinition = "TEXT")
    private String childcarePreference;

    @Column(name = "preferredHospitalId", length = 191)
    private String preferredHospitalId;

    @Column(name = "preferredHospitalName", length = 191)
    private String preferredHospitalName;

    @Column(name = "previousRole", length = 191)
    private String previousRole;

    @Column(name = "previousCompany", length = 191)
    private String previousCompany;

    @Column(name = "previousCTC", length = 191)
    private String previousCTC;

    @Column(name = "previousIndustry", length = 191)
    private String previousIndustry;

    @Column(name = "previousEmploymentDetails", columnDefinition = "TEXT")
    private String previousEmploymentDetails;

    @Column(name = "yearsExperience")
    private Integer yearsExperience = 0;

    @Column(name = "breakStartDate", length = 191)
    private String breakStartDate;

    @Column(name = "breakDuration", length = 191)
    private String breakDuration;

    @Column(name = "breakReason", length = 191)
    private String breakReason;

    @Column(name = "breakReasonOther", columnDefinition = "TEXT")
    private String breakReasonOther;

    @Column(name = "isPlaced", nullable = false)
    private Boolean isPlaced = false;

    @Column(name = "placementEmployer", length = 191)
    private String placementEmployer;

    @Column(name = "placementJobTitle", length = 191)
    private String placementJobTitle;

    @Column(name = "placementDate")
    private Instant placementDate;

    @Column(name = "placementVerified", nullable = false)
    private Boolean placementVerified = false;

    @Column(name = "placementStatus", length = 191)
    private String placementStatus = "VERIFIED";

    @Column(name = "skills", columnDefinition = "TEXT")
    private String skills;

    @Column(name = "careerGoals", columnDefinition = "TEXT")
    private String careerGoals;

    @Column(name = "targetRole", length = 191)
    private String targetRole;

    @Column(name = "preferredLocation", length = 191)
    private String preferredLocation;

    @Column(name = "locationCountry", length = 128)
    private String locationCountry;

    @Column(name = "locationState", length = 128)
    private String locationState;

    @Column(name = "locationCity", length = 128)
    private String locationCity;

    @Column(name = "workPreference", length = 191)
    private String workPreference = "HYBRID";

    @Column(name = "availability", length = 191)
    private String availability = "Flexible hours";

    @Column(name = "preferredLearning", columnDefinition = "TEXT")
    private String preferredLearning;

    @Column(name = "education", length = 128)
    private String education;

    @Column(name = "preferredLanguage", length = 64)
    private String preferredLanguage = "en";

    @Column(name = "privacyAccepted", nullable = false)
    private Boolean privacyAccepted = false;

    @Column(name = "termsAccepted", nullable = false)
    private Boolean termsAccepted = false;

    @Column(name = "onboardingStatus", length = 64, nullable = false)
    private String onboardingStatus = "INCOMPLETE";

    @Column(name = "onboardingCompleted", nullable = false)
    private Boolean onboardingCompleted = false;

    @Column(name = "readinessScore", nullable = false)
    private Integer readinessScore = 65;

    @Column(name = "profileVisibility", length = 191, nullable = false)
    private String profileVisibility = "EMPLOYERS_ONLY";

    @Column(name = "consentAccepted", nullable = false)
    private Boolean consentAccepted = true;

    @Column(name = "consentDate")
    private Instant consentDate;

    @Column(name = "createdAt", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "updatedAt", nullable = false)
    private Instant updatedAt;

    @PrePersist
    public void onCreate() {
        if (this.id == null || this.id.isBlank()) {
            this.id = UUID.randomUUID().toString();
        }
        if (this.isPlaced == null) this.isPlaced = false;
        if (this.placementVerified == null) this.placementVerified = false;
        if (this.consentAccepted == null) this.consentAccepted = true;
        if (this.privacyAccepted == null) this.privacyAccepted = false;
        if (this.termsAccepted == null) this.termsAccepted = false;
        if (this.onboardingCompleted == null) this.onboardingCompleted = false;
        if (this.onboardingStatus == null || this.onboardingStatus.isBlank()) this.onboardingStatus = "INCOMPLETE";
        if (this.preferredLanguage == null || this.preferredLanguage.isBlank()) this.preferredLanguage = "en";
        if (this.readinessScore == null) this.readinessScore = 65;
        if (this.profileVisibility == null) this.profileVisibility = "EMPLOYERS_ONLY";
        if (this.workPreference == null) this.workPreference = "HYBRID";
        if (this.availability == null) this.availability = "Flexible hours";
        Instant now = Instant.now();
        if (this.consentDate == null) this.consentDate = now;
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
    public String getFullName() { return fullName; }
    public void setFullName(String fullName) { this.fullName = fullName; }
    public String getPhone() { return phone; }
    public void setPhone(String phone) { this.phone = phone; }
    public String getPhoneCountryCode() { return phoneCountryCode; }
    public void setPhoneCountryCode(String phoneCountryCode) { this.phoneCountryCode = phoneCountryCode; }
    public String getPhoneNationalNumber() { return phoneNationalNumber; }
    public void setPhoneNationalNumber(String phoneNationalNumber) { this.phoneNationalNumber = phoneNationalNumber; }
    public String getHeadline() { return headline; }
    public void setHeadline(String headline) { this.headline = headline; }
    public String getBio() { return bio; }
    public void setBio(String bio) { this.bio = bio; }
    public String getLifeSituation() { return lifeSituation; }
    public void setLifeSituation(String lifeSituation) { this.lifeSituation = lifeSituation; }
    public String getPregnancyStage() { return pregnancyStage; }
    public void setPregnancyStage(String pregnancyStage) { this.pregnancyStage = pregnancyStage; }
    public String getExpectedDeliveryDate() { return expectedDeliveryDate; }
    public void setExpectedDeliveryDate(String expectedDeliveryDate) { this.expectedDeliveryDate = expectedDeliveryDate; }
    public String getHealthcareSupportPreferences() { return healthcareSupportPreferences; }
    public void setHealthcareSupportPreferences(String healthcareSupportPreferences) { this.healthcareSupportPreferences = healthcareSupportPreferences; }
    public String getPostpartumSupportPreferences() { return postpartumSupportPreferences; }
    public void setPostpartumSupportPreferences(String postpartumSupportPreferences) { this.postpartumSupportPreferences = postpartumSupportPreferences; }
    public String getAdditionalSupportRequirements() { return additionalSupportRequirements; }
    public void setAdditionalSupportRequirements(String additionalSupportRequirements) { this.additionalSupportRequirements = additionalSupportRequirements; }
    public String getLeaveStartDate() { return leaveStartDate; }
    public void setLeaveStartDate(String leaveStartDate) { this.leaveStartDate = leaveStartDate; }
    public String getExpectedReturnDate() { return expectedReturnDate; }
    public void setExpectedReturnDate(String expectedReturnDate) { this.expectedReturnDate = expectedReturnDate; }
    public String getChildcarePreference() { return childcarePreference; }
    public void setChildcarePreference(String childcarePreference) { this.childcarePreference = childcarePreference; }
    public String getPreferredHospitalId() { return preferredHospitalId; }
    public void setPreferredHospitalId(String preferredHospitalId) { this.preferredHospitalId = preferredHospitalId; }
    public String getPreferredHospitalName() { return preferredHospitalName; }
    public void setPreferredHospitalName(String preferredHospitalName) { this.preferredHospitalName = preferredHospitalName; }
    public String getPreviousRole() { return previousRole; }
    public void setPreviousRole(String previousRole) { this.previousRole = previousRole; }
    public String getPreviousCompany() { return previousCompany; }
    public void setPreviousCompany(String previousCompany) { this.previousCompany = previousCompany; }
    public String getPreviousCTC() { return previousCTC; }
    public void setPreviousCTC(String previousCTC) { this.previousCTC = previousCTC; }
    public String getPreviousIndustry() { return previousIndustry; }
    public void setPreviousIndustry(String previousIndustry) { this.previousIndustry = previousIndustry; }
    public String getPreviousEmploymentDetails() { return previousEmploymentDetails; }
    public void setPreviousEmploymentDetails(String previousEmploymentDetails) { this.previousEmploymentDetails = previousEmploymentDetails; }
    public Integer getYearsExperience() { return yearsExperience; }
    public void setYearsExperience(Integer yearsExperience) { this.yearsExperience = yearsExperience; }
    public String getBreakStartDate() { return breakStartDate; }
    public void setBreakStartDate(String breakStartDate) { this.breakStartDate = breakStartDate; }
    public String getBreakDuration() { return breakDuration; }
    public void setBreakDuration(String breakDuration) { this.breakDuration = breakDuration; }
    public String getBreakReason() { return breakReason; }
    public void setBreakReason(String breakReason) { this.breakReason = breakReason; }
    public String getBreakReasonOther() { return breakReasonOther; }
    public void setBreakReasonOther(String breakReasonOther) { this.breakReasonOther = breakReasonOther; }
    public Boolean getIsPlaced() { return isPlaced; }
    public void setIsPlaced(Boolean isPlaced) { this.isPlaced = isPlaced; }
    public String getPlacementEmployer() { return placementEmployer; }
    public void setPlacementEmployer(String placementEmployer) { this.placementEmployer = placementEmployer; }
    public String getPlacementJobTitle() { return placementJobTitle; }
    public void setPlacementJobTitle(String placementJobTitle) { this.placementJobTitle = placementJobTitle; }
    public Instant getPlacementDate() { return placementDate; }
    public void setPlacementDate(Instant placementDate) { this.placementDate = placementDate; }
    public Boolean getPlacementVerified() { return placementVerified; }
    public void setPlacementVerified(Boolean placementVerified) { this.placementVerified = placementVerified; }
    public String getPlacementStatus() { return placementStatus; }
    public void setPlacementStatus(String placementStatus) { this.placementStatus = placementStatus; }
    public String getSkills() { return skills; }
    public void setSkills(String skills) { this.skills = skills; }
    public String getCareerGoals() { return careerGoals; }
    public void setCareerGoals(String careerGoals) { this.careerGoals = careerGoals; }
    public String getTargetRole() { return targetRole; }
    public void setTargetRole(String targetRole) { this.targetRole = targetRole; }
    public String getPreferredLocation() { return preferredLocation; }
    public void setPreferredLocation(String preferredLocation) { this.preferredLocation = preferredLocation; }
    public String getLocationCountry() { return locationCountry; }
    public void setLocationCountry(String locationCountry) { this.locationCountry = locationCountry; }
    public String getLocationState() { return locationState; }
    public void setLocationState(String locationState) { this.locationState = locationState; }
    public String getLocationCity() { return locationCity; }
    public void setLocationCity(String locationCity) { this.locationCity = locationCity; }
    public String getWorkPreference() { return workPreference; }
    public void setWorkPreference(String workPreference) { this.workPreference = workPreference; }
    public String getAvailability() { return availability; }
    public void setAvailability(String availability) { this.availability = availability; }
    public String getPreferredLearning() { return preferredLearning; }
    public void setPreferredLearning(String preferredLearning) { this.preferredLearning = preferredLearning; }
    public String getEducation() { return education; }
    public void setEducation(String education) { this.education = education; }
    public String getPreferredLanguage() { return preferredLanguage; }
    public void setPreferredLanguage(String preferredLanguage) { this.preferredLanguage = preferredLanguage; }
    public Boolean getPrivacyAccepted() { return privacyAccepted; }
    public void setPrivacyAccepted(Boolean privacyAccepted) { this.privacyAccepted = privacyAccepted; }
    public Boolean getTermsAccepted() { return termsAccepted; }
    public void setTermsAccepted(Boolean termsAccepted) { this.termsAccepted = termsAccepted; }
    public String getOnboardingStatus() { return onboardingStatus; }
    public void setOnboardingStatus(String onboardingStatus) { this.onboardingStatus = onboardingStatus; }
    public Boolean getOnboardingCompleted() { return onboardingCompleted; }
    public void setOnboardingCompleted(Boolean onboardingCompleted) { this.onboardingCompleted = onboardingCompleted; }
    public Integer getReadinessScore() { return readinessScore; }
    public void setReadinessScore(Integer readinessScore) { this.readinessScore = readinessScore; }
    public String getProfileVisibility() { return profileVisibility; }
    public void setProfileVisibility(String profileVisibility) { this.profileVisibility = profileVisibility; }
    public Boolean getConsentAccepted() { return consentAccepted; }
    public void setConsentAccepted(Boolean consentAccepted) { this.consentAccepted = consentAccepted; }
    public Instant getConsentDate() { return consentDate; }
    public void setConsentDate(Instant consentDate) { this.consentDate = consentDate; }
    public Instant getCreatedAt() { return createdAt; }
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }
    public Instant getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(Instant updatedAt) { this.updatedAt = updatedAt; }
}

