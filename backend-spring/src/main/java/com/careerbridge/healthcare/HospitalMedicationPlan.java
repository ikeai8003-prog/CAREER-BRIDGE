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
@Table(name = "hospitalmedicationplan")
public class HospitalMedicationPlan {

    @Id
    @Column(name = "id", length = 191, nullable = false)
    private String id;

    @Column(name = "hospitalId", length = 191, nullable = false)
    private String hospitalId;

    @Column(name = "patientUserId", length = 191, nullable = false)
    private String patientUserId;

    @Column(name = "prescribedByStaffId", length = 191)
    private String prescribedByStaffId;

    @Column(name = "prescribedByName", length = 191)
    private String prescribedByName;

    @Column(name = "medicationName", length = 191, nullable = false)
    private String medicationName;

    @Column(name = "dosage", length = 128, nullable = false)
    private String dosage;

    @Column(name = "frequency", length = 128, nullable = false)
    private String frequency;

    @Column(name = "timingSlot", length = 64, nullable = false)
    private String timingSlot = "MORNING";

    @Column(name = "startDate", length = 32, nullable = false)
    private String startDate;

    @Column(name = "endDate", length = 32)
    private String endDate;

    @Column(name = "instructions", columnDefinition = "TEXT")
    private String instructions;

    @Column(name = "prescriptionUrl", columnDefinition = "TEXT")
    private String prescriptionUrl;

    @Column(name = "prescribedByDoctorId", length = 191)
    private String prescribedByDoctorId;

    @Column(name = "status", length = 32, nullable = false)
    private String status = "ACTIVE";

    @Column(name = "createdAt", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "updatedAt", nullable = false)
    private Instant updatedAt;

    @PrePersist
    public void prePersist() {
        if (this.id == null || this.id.isBlank()) {
            this.id = UUID.randomUUID().toString();
        }
        Instant now = Instant.now();
        if (this.createdAt == null) this.createdAt = now;
        this.updatedAt = now;
    }

    @PreUpdate
    public void preUpdate() {
        this.updatedAt = Instant.now();
    }

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }

    public String getHospitalId() { return hospitalId; }
    public void setHospitalId(String hospitalId) { this.hospitalId = hospitalId; }

    public String getPatientUserId() { return patientUserId; }
    public void setPatientUserId(String patientUserId) { this.patientUserId = patientUserId; }

    public String getPrescribedByStaffId() { return prescribedByStaffId; }
    public void setPrescribedByStaffId(String prescribedByStaffId) { this.prescribedByStaffId = prescribedByStaffId; }

    public String getPrescribedByName() { return prescribedByName; }
    public void setPrescribedByName(String prescribedByName) { this.prescribedByName = prescribedByName; }

    public String getMedicationName() { return medicationName; }
    public void setMedicationName(String medicationName) { this.medicationName = medicationName; }

    public String getDosage() { return dosage; }
    public void setDosage(String dosage) { this.dosage = dosage; }

    public String getFrequency() { return frequency; }
    public void setFrequency(String frequency) { this.frequency = frequency; }

    public String getTimingSlot() { return timingSlot; }
    public void setTimingSlot(String timingSlot) { this.timingSlot = timingSlot; }

    public String getStartDate() { return startDate; }
    public void setStartDate(String startDate) { this.startDate = startDate; }

    public String getEndDate() { return endDate; }
    public void setEndDate(String endDate) { this.endDate = endDate; }

    public String getInstructions() { return instructions; }
    public void setInstructions(String instructions) { this.instructions = instructions; }

    public String getPrescriptionUrl() { return prescriptionUrl; }
    public void setPrescriptionUrl(String prescriptionUrl) { this.prescriptionUrl = prescriptionUrl; }

    public String getPrescribedByDoctorId() { return prescribedByDoctorId; }
    public void setPrescribedByDoctorId(String prescribedByDoctorId) { this.prescribedByDoctorId = prescribedByDoctorId; }

    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }

    public Instant getCreatedAt() { return createdAt; }
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }

    public Instant getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(Instant updatedAt) { this.updatedAt = updatedAt; }
}

