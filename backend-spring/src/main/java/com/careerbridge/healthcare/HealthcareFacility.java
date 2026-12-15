package com.careerbridge.healthcare;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "healthcarefacility")
public class HealthcareFacility {

    @Id
    @Column(name = "id", length = 191, nullable = false)
    private String id;

    @Column(name = "name", length = 191, nullable = false)
    private String name;

    @Column(name = "facilityType", length = 191, nullable = false)
    private String facilityType = "HOSPITAL";

    @Column(name = "location", columnDefinition = "TEXT", nullable = false)
    private String location;

    @Column(name = "city", length = 191, nullable = false)
    private String city = "Bengaluru";

    @Column(name = "specialties", columnDefinition = "TEXT", nullable = false)
    private String specialties;

    @Column(name = "phone", length = 191, nullable = false)
    private String phone;

    @Column(name = "emergencyPhone", length = 191)
    private String emergencyPhone;

    @Column(name = "websiteUrl", columnDefinition = "TEXT")
    private String websiteUrl;

    @Column(name = "appointmentUrl", columnDefinition = "TEXT")
    private String appointmentUrl;

    @Column(name = "distanceEstimate", length = 191)
    private String distanceEstimate;

    @Column(name = "rating", nullable = false)
    private Double rating = 4.8;

    @Column(name = "isVerified", nullable = false)
    private Boolean isVerified = true;

    @Column(name = "isActive", nullable = false)
    private Boolean isActive = true;

    @Column(name = "ownerUserId", length = 191)
    private String ownerUserId;

    @Column(name = "registrationNumber", length = 191)
    private String registrationNumber;

    @Column(name = "email", length = 191)
    private String email;

    @Column(name = "verificationStatus", length = 64, nullable = false)
    private String verificationStatus = "VERIFIED";

    @Column(name = "contactPersonName", length = 191)
    private String contactPersonName;

    @Column(name = "state", length = 191)
    private String state;

    @Column(name = "registrationCertificateUrl", columnDefinition = "TEXT")
    private String registrationCertificateUrl;

    @Column(name = "verificationDocumentsUrl", columnDefinition = "TEXT")
    private String verificationDocumentsUrl;

    @Column(name = "rejectionReason", columnDefinition = "TEXT")
    private String rejectionReason;

    @Column(name = "maternityServicesJson", columnDefinition = "TEXT")
    private String maternityServicesJson;

    @Column(name = "workingHoursJson", columnDefinition = "TEXT")
    private String workingHoursJson;

    @Column(name = "description", columnDefinition = "TEXT")
    private String description;

    @Column(name = "facilitiesJson", columnDefinition = "TEXT")
    private String facilitiesJson;

    @Column(name = "profileApprovalStatus", length = 64)
    private String profileApprovalStatus = "APPROVED";

    @Column(name = "timezone", length = 64)
    private String timezone = "Asia/Kolkata";

    @Column(name = "createdAt", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "updatedAt", nullable = false)
    private Instant updatedAt;

    @PrePersist
    public void onCreate() {
        if (this.id == null || this.id.isBlank()) {
            this.id = UUID.randomUUID().toString();
        }
        if (this.facilityType == null) this.facilityType = "HOSPITAL";
        if (this.city == null) this.city = "Bengaluru";
        if (this.rating == null) this.rating = 4.8;
        if (this.isVerified == null) this.isVerified = true;
        if (this.isActive == null) this.isActive = true;
        if (this.verificationStatus == null) this.verificationStatus = Boolean.TRUE.equals(this.isVerified) ? "VERIFIED" : "PENDING";
        if (this.timezone == null || this.timezone.isBlank()) this.timezone = "Asia/Kolkata";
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

    public String getName() { return name; }
    public void setName(String name) { this.name = name; }

    public String getFacilityType() { return facilityType; }
    public void setFacilityType(String facilityType) { this.facilityType = facilityType; }

    public String getLocation() { return location; }
    public void setLocation(String location) { this.location = location; }

    public String getCity() { return city; }
    public void setCity(String city) { this.city = city; }

    public String getSpecialties() { return specialties; }
    public void setSpecialties(String specialties) { this.specialties = specialties; }

    public String getPhone() { return phone; }
    public void setPhone(String phone) { this.phone = phone; }

    public String getEmergencyPhone() { return emergencyPhone; }
    public void setEmergencyPhone(String emergencyPhone) { this.emergencyPhone = emergencyPhone; }

    public String getWebsiteUrl() { return websiteUrl; }
    public void setWebsiteUrl(String websiteUrl) { this.websiteUrl = websiteUrl; }

    public String getAppointmentUrl() { return appointmentUrl; }
    public void setAppointmentUrl(String appointmentUrl) { this.appointmentUrl = appointmentUrl; }

    public String getDistanceEstimate() { return distanceEstimate; }
    public void setDistanceEstimate(String distanceEstimate) { this.distanceEstimate = distanceEstimate; }

    public Double getRating() { return rating; }
    public void setRating(Double rating) { this.rating = rating; }

    public Boolean getIsVerified() { return isVerified; }
    public void setIsVerified(Boolean isVerified) { this.isVerified = isVerified; }

    public Boolean getIsActive() { return isActive; }
    public void setIsActive(Boolean isActive) { this.isActive = isActive; }

    public String getOwnerUserId() { return ownerUserId; }
    public void setOwnerUserId(String ownerUserId) { this.ownerUserId = ownerUserId; }

    public String getRegistrationNumber() { return registrationNumber; }
    public void setRegistrationNumber(String registrationNumber) { this.registrationNumber = registrationNumber; }

    public String getEmail() { return email; }
    public void setEmail(String email) { this.email = email; }

    public String getVerificationStatus() { return verificationStatus; }
    public void setVerificationStatus(String verificationStatus) { this.verificationStatus = verificationStatus; }

    public boolean isVerificationApproved() {
        return Boolean.TRUE.equals(this.isVerified)
                && ("VERIFIED".equalsIgnoreCase(this.verificationStatus)
                || "APPROVED".equalsIgnoreCase(this.verificationStatus));
    }

    public String getContactPersonName() { return contactPersonName; }
    public void setContactPersonName(String contactPersonName) { this.contactPersonName = contactPersonName; }

    public String getState() { return state; }
    public void setState(String state) { this.state = state; }

    public String getRegistrationCertificateUrl() { return registrationCertificateUrl; }
    public void setRegistrationCertificateUrl(String registrationCertificateUrl) { this.registrationCertificateUrl = registrationCertificateUrl; }

    public String getVerificationDocumentsUrl() { return verificationDocumentsUrl; }
    public void setVerificationDocumentsUrl(String verificationDocumentsUrl) { this.verificationDocumentsUrl = verificationDocumentsUrl; }

    public String getRejectionReason() { return rejectionReason; }
    public void setRejectionReason(String rejectionReason) { this.rejectionReason = rejectionReason; }

    public String getMaternityServicesJson() { return maternityServicesJson; }
    public void setMaternityServicesJson(String maternityServicesJson) { this.maternityServicesJson = maternityServicesJson; }

    public String getWorkingHoursJson() { return workingHoursJson; }
    public void setWorkingHoursJson(String workingHoursJson) { this.workingHoursJson = workingHoursJson; }

    public String getDescription() { return description; }
    public void setDescription(String description) { this.description = description; }

    public String getFacilitiesJson() { return facilitiesJson; }
    public void setFacilitiesJson(String facilitiesJson) { this.facilitiesJson = facilitiesJson; }

    public String getProfileApprovalStatus() { return profileApprovalStatus; }
    public void setProfileApprovalStatus(String profileApprovalStatus) { this.profileApprovalStatus = profileApprovalStatus; }

    public String getTimezone() { return timezone; }
    public void setTimezone(String timezone) { this.timezone = timezone; }

    public Instant getCreatedAt() { return createdAt; }
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }

    public Instant getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(Instant updatedAt) { this.updatedAt = updatedAt; }
}

