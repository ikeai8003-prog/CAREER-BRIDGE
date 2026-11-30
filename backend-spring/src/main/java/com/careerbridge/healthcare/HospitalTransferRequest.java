package com.careerbridge.healthcare;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "hospitaltransferrequest")
public class HospitalTransferRequest {

    @Id
    @Column(name = "id", length = 191, nullable = false)
    private String id;

    @Column(name = "patientUserId", length = 191, nullable = false)
    private String patientUserId;

    @Column(name = "patientName", length = 191, nullable = false)
    private String patientName;

    @Column(name = "fromHospitalId", length = 191, nullable = false)
    private String fromHospitalId;

    @Column(name = "fromHospitalName", length = 191, nullable = false)
    private String fromHospitalName;

    @Column(name = "toHospitalId", length = 191, nullable = false)
    private String toHospitalId;

    @Column(name = "toHospitalName", length = 191, nullable = false)
    private String toHospitalName;

    @Column(name = "transferReason", columnDefinition = "TEXT", nullable = false)
    private String transferReason;

    @Column(name = "medicalRecordConsent", nullable = false)
    private Boolean medicalRecordConsent = true;

    @Column(name = "status", length = 64, nullable = false)
    private String status = "PENDING"; // PENDING, APPROVED, REJECTED, CANCELLED, COMPLETED

    @Column(name = "reviewedByUserId", length = 191)
    private String reviewedByUserId;

    @Column(name = "reviewedByName", length = 191)
    private String reviewedByName;

    @Column(name = "rejectionReason", columnDefinition = "TEXT")
    private String rejectionReason;

    @Column(name = "requestedAt", nullable = false, updatable = false)
    private Instant requestedAt;

    @Column(name = "reviewedAt")
    private Instant reviewedAt;

    @Column(name = "completedAt")
    private Instant completedAt;

    @PrePersist
    public void prePersist() {
        if (this.id == null || this.id.isBlank()) {
            this.id = UUID.randomUUID().toString();
        }
        if (this.requestedAt == null) {
            this.requestedAt = Instant.now();
        }
    }

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }

    public String getPatientUserId() { return patientUserId; }
    public void setPatientUserId(String patientUserId) { this.patientUserId = patientUserId; }

    public String getPatientName() { return patientName; }
    public void setPatientName(String patientName) { this.patientName = patientName; }

    public String getFromHospitalId() { return fromHospitalId; }
    public void setFromHospitalId(String fromHospitalId) { this.fromHospitalId = fromHospitalId; }

    public String getFromHospitalName() { return fromHospitalName; }
    public void setFromHospitalName(String fromHospitalName) { this.fromHospitalName = fromHospitalName; }

    public String getToHospitalId() { return toHospitalId; }
    public void setToHospitalId(String toHospitalId) { this.toHospitalId = toHospitalId; }

    public String getToHospitalName() { return toHospitalName; }
    public void setToHospitalName(String toHospitalName) { this.toHospitalName = toHospitalName; }

    public String getTransferReason() { return transferReason; }
    public void setTransferReason(String transferReason) { this.transferReason = transferReason; }

    public Boolean getMedicalRecordConsent() { return medicalRecordConsent; }
    public void setMedicalRecordConsent(Boolean medicalRecordConsent) { this.medicalRecordConsent = medicalRecordConsent; }

    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }

    public String getReviewedByUserId() { return reviewedByUserId; }
    public void setReviewedByUserId(String reviewedByUserId) { this.reviewedByUserId = reviewedByUserId; }

    public String getReviewedByName() { return reviewedByName; }
    public void setReviewedByName(String reviewedByName) { this.reviewedByName = reviewedByName; }

    public String getRejectionReason() { return rejectionReason; }
    public void setRejectionReason(String rejectionReason) { this.rejectionReason = rejectionReason; }

    public Instant getRequestedAt() { return requestedAt; }
    public void setRequestedAt(Instant requestedAt) { this.requestedAt = requestedAt; }

    public Instant getReviewedAt() { return reviewedAt; }
    public void setReviewedAt(Instant reviewedAt) { this.reviewedAt = reviewedAt; }

    public Instant getCompletedAt() { return completedAt; }
    public void setCompletedAt(Instant completedAt) { this.completedAt = completedAt; }
}
