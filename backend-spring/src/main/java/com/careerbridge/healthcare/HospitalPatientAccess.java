package com.careerbridge.healthcare;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "hospitalpatientaccess")
public class HospitalPatientAccess {

    @Id
    @Column(name = "id", length = 191, nullable = false)
    private String id;

    @Column(name = "hospitalId", length = 191, nullable = false)
    private String hospitalId;

    @Column(name = "patientUserId", length = 191, nullable = false)
    private String patientUserId;

    @Column(name = "accessSource", length = 50, nullable = false)
    private String accessSource = "APPOINTMENT";

    @Column(name = "consentStatus", length = 32, nullable = false)
    private String consentStatus = "GRANTED";

    @Column(name = "shareMedicalRecords", nullable = false)
    private Boolean shareMedicalRecords = true;

    @Column(name = "sharePregnancyTimeline", nullable = false)
    private Boolean sharePregnancyTimeline = true;

    @Column(name = "grantedAt", nullable = false)
    private Instant grantedAt;

    @Column(name = "revokedAt")
    private Instant revokedAt;

    @PrePersist
    public void prePersist() {
        if (this.id == null || this.id.isBlank()) {
            this.id = UUID.randomUUID().toString();
        }
        if (this.grantedAt == null) {
            this.grantedAt = Instant.now();
        }
    }

    public String getId() {
        return id;
    }

    public void setId(String id) {
        this.id = id;
    }

    public String getHospitalId() {
        return hospitalId;
    }

    public void setHospitalId(String hospitalId) {
        this.hospitalId = hospitalId;
    }

    public String getPatientUserId() {
        return patientUserId;
    }

    public void setPatientUserId(String patientUserId) {
        this.patientUserId = patientUserId;
    }

    public String getAccessSource() {
        return accessSource;
    }

    public void setAccessSource(String accessSource) {
        this.accessSource = accessSource;
    }

    public String getConsentStatus() {
        return consentStatus;
    }

    public void setConsentStatus(String consentStatus) {
        this.consentStatus = consentStatus;
    }

    public Boolean getShareMedicalRecords() {
        return shareMedicalRecords;
    }

    public void setShareMedicalRecords(Boolean shareMedicalRecords) {
        this.shareMedicalRecords = shareMedicalRecords;
    }

    public Boolean getSharePregnancyTimeline() {
        return sharePregnancyTimeline;
    }

    public void setSharePregnancyTimeline(Boolean sharePregnancyTimeline) {
        this.sharePregnancyTimeline = sharePregnancyTimeline;
    }

    public Instant getGrantedAt() {
        return grantedAt;
    }

    public void setGrantedAt(Instant grantedAt) {
        this.grantedAt = grantedAt;
    }

    public Instant getRevokedAt() {
        return revokedAt;
    }

    public void setRevokedAt(Instant revokedAt) {
        this.revokedAt = revokedAt;
    }
}

