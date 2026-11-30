package com.careerbridge.healthcare;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "hospital_patient_transfer_log")
public class HospitalPatientTransferLog {

    @Id
    @Column(name = "id", length = 191, nullable = false)
    private String id;

    @Column(name = "patientUserId", length = 191, nullable = false)
    private String patientUserId;

    @Column(name = "patientName", length = 191)
    private String patientName;

    @Column(name = "fromHospitalId", length = 191)
    private String fromHospitalId;

    @Column(name = "fromHospitalName", length = 191)
    private String fromHospitalName;

    @Column(name = "toHospitalId", length = 191, nullable = false)
    private String toHospitalId;

    @Column(name = "toHospitalName", length = 191, nullable = false)
    private String toHospitalName;

    @Column(name = "transferReason", columnDefinition = "TEXT")
    private String transferReason;

    @Column(name = "transferredAt", nullable = false, updatable = false)
    private Instant transferredAt;

    @Column(name = "transferredByUserId", length = 191, nullable = false)
    private String transferredByUserId;

    @PrePersist
    public void prePersist() {
        if (this.id == null || this.id.isBlank()) {
            this.id = UUID.randomUUID().toString();
        }
        if (this.transferredAt == null) {
            this.transferredAt = Instant.now();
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

    public Instant getTransferredAt() { return transferredAt; }
    public void setTransferredAt(Instant transferredAt) { this.transferredAt = transferredAt; }

    public String getTransferredByUserId() { return transferredByUserId; }
    public void setTransferredByUserId(String transferredByUserId) { this.transferredByUserId = transferredByUserId; }
}
