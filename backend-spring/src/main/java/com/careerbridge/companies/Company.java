package com.careerbridge.companies;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "companies")
public class Company {

    @Id
    @Column(name = "id", length = 191, nullable = false)
    private String id;

    @Column(name = "ownerUserId", length = 191, nullable = false, unique = true)
    private String ownerUserId;

    @Column(name = "name", length = 191, nullable = false)
    private String name;

    @Column(name = "industry", length = 191)
    private String industry;

    @Column(name = "location", length = 191)
    private String location;

    @Column(name = "website", length = 512)
    private String website;

    @Column(name = "description", columnDefinition = "TEXT")
    private String description;

    @Column(name = "registrationNumber", length = 191)
    private String registrationNumber;

    @Column(name = "companySize", length = 128)
    private String companySize;

    @Column(name = "address", columnDefinition = "TEXT")
    private String address;

    @Column(name = "contactPerson", length = 191)
    private String contactPerson;

    @Column(name = "contactEmail", length = 191)
    private String contactEmail;

    @Column(name = "contactPhone", length = 64)
    private String contactPhone;

    @Column(name = "hiringInfo", columnDefinition = "TEXT")
    private String hiringInfo;

    @Column(name = "logoUrl", columnDefinition = "TEXT")
    private String logoUrl;

    @Column(name = "verificationDocumentsUrl", columnDefinition = "TEXT")
    private String verificationDocumentsUrl;

    @Column(name = "profileApprovalStatus", length = 64)
    private String profileApprovalStatus = "APPROVED";

    @Column(name = "verificationStatus", length = 64, nullable = false)
    private String verificationStatus = "PENDING";

    @Column(name = "verificationRemarks", columnDefinition = "TEXT")
    private String verificationRemarks;

    @Column(name = "verifiedByAdminId", length = 191)
    private String verifiedByAdminId;

    @Column(name = "verifiedAt")
    private Instant verifiedAt;

    @Column(name = "createdAt", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "updatedAt", nullable = false)
    private Instant updatedAt;

    @PrePersist
    public void onCreate() {
        if (this.id == null || this.id.isBlank()) {
            this.id = UUID.randomUUID().toString();
        }
        if (this.verificationStatus == null || this.verificationStatus.isBlank()) {
            this.verificationStatus = "PENDING";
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

    public String getOwnerUserId() { return ownerUserId; }
    public void setOwnerUserId(String ownerUserId) { this.ownerUserId = ownerUserId; }

    public String getName() { return name; }
    public void setName(String name) { this.name = name; }

    public String getIndustry() { return industry; }
    public void setIndustry(String industry) { this.industry = industry; }

    public String getLocation() { return location; }
    public void setLocation(String location) { this.location = location; }

    public String getWebsite() { return website; }
    public void setWebsite(String website) { this.website = website; }

    public String getDescription() { return description; }
    public void setDescription(String description) { this.description = description; }

    public String getRegistrationNumber() { return registrationNumber; }
    public void setRegistrationNumber(String registrationNumber) { this.registrationNumber = registrationNumber; }

    public String getCompanySize() { return companySize; }
    public void setCompanySize(String companySize) { this.companySize = companySize; }

    public String getAddress() { return address; }
    public void setAddress(String address) { this.address = address; }

    public String getContactPerson() { return contactPerson; }
    public void setContactPerson(String contactPerson) { this.contactPerson = contactPerson; }

    public String getContactEmail() { return contactEmail; }
    public void setContactEmail(String contactEmail) { this.contactEmail = contactEmail; }

    public String getContactPhone() { return contactPhone; }
    public void setContactPhone(String contactPhone) { this.contactPhone = contactPhone; }

    public String getHiringInfo() { return hiringInfo; }
    public void setHiringInfo(String hiringInfo) { this.hiringInfo = hiringInfo; }

    public String getLogoUrl() { return logoUrl; }
    public void setLogoUrl(String logoUrl) { this.logoUrl = logoUrl; }

    public String getVerificationDocumentsUrl() { return verificationDocumentsUrl; }
    public void setVerificationDocumentsUrl(String verificationDocumentsUrl) { this.verificationDocumentsUrl = verificationDocumentsUrl; }

    public String getProfileApprovalStatus() { return profileApprovalStatus; }
    public void setProfileApprovalStatus(String profileApprovalStatus) { this.profileApprovalStatus = profileApprovalStatus; }

    public String getVerificationStatus() { return verificationStatus; }
    public void setVerificationStatus(String verificationStatus) { this.verificationStatus = verificationStatus; }

    public String getVerificationRemarks() { return verificationRemarks; }
    public void setVerificationRemarks(String verificationRemarks) { this.verificationRemarks = verificationRemarks; }

    public String getVerifiedByAdminId() { return verifiedByAdminId; }
    public void setVerifiedByAdminId(String verifiedByAdminId) { this.verifiedByAdminId = verifiedByAdminId; }

    public Instant getVerifiedAt() { return verifiedAt; }
    public void setVerifiedAt(Instant verifiedAt) { this.verifiedAt = verifiedAt; }

    public Instant getCreatedAt() { return createdAt; }
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }

    public Instant getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(Instant updatedAt) { this.updatedAt = updatedAt; }
}

