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
@Table(name = "appointment_reschedule_requests")
public class AppointmentRescheduleRequest {

    @Id
    @Column(name = "id", length = 191, nullable = false)
    private String id;

    @Column(name = "appointmentId", length = 191, nullable = false)
    private String appointmentId;

    @Column(name = "hospitalId", length = 191, nullable = false)
    private String hospitalId;

    @Column(name = "patientUserId", length = 191, nullable = false)
    private String patientUserId;

    @Column(name = "requestedByRole", length = 32, nullable = false)
    private String requestedByRole = "PATIENT";

    @Column(name = "originalDate", length = 32, nullable = false)
    private String originalDate;

    @Column(name = "originalTime", length = 32, nullable = false)
    private String originalTime;

    @Column(name = "requestedDate", length = 32, nullable = false)
    private String requestedDate;

    @Column(name = "requestedTime", length = 32, nullable = false)
    private String requestedTime;

    @Column(name = "requestedDoctorStaffId", length = 191)
    private String requestedDoctorStaffId;

    @Column(name = "requestedDoctorName", length = 191)
    private String requestedDoctorName;

    @Column(name = "requestedRoomNumber", length = 64)
    private String requestedRoomNumber;

    @Column(name = "reason", columnDefinition = "TEXT")
    private String reason;

    @Column(name = "rejectionReason", columnDefinition = "TEXT")
    private String rejectionReason;

    @Column(name = "status", length = 32, nullable = false)
    private String status = "PENDING";

    @Column(name = "reviewedByUserId", length = 191)
    private String reviewedByUserId;

    @Column(name = "reviewedAt")
    private Instant reviewedAt;

    @Column(name = "createdAt", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "updatedAt", nullable = false)
    private Instant updatedAt;

    @PrePersist
    public void onCreate() {
        if (this.id == null || this.id.isBlank()) this.id = UUID.randomUUID().toString();
        if (this.requestedByRole == null || this.requestedByRole.isBlank()) this.requestedByRole = "PATIENT";
        if (this.status == null || this.status.isBlank()) this.status = "PENDING";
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
    public String getAppointmentId() { return appointmentId; }
    public void setAppointmentId(String appointmentId) { this.appointmentId = appointmentId; }
    public String getHospitalId() { return hospitalId; }
    public void setHospitalId(String hospitalId) { this.hospitalId = hospitalId; }
    public String getPatientUserId() { return patientUserId; }
    public void setPatientUserId(String patientUserId) { this.patientUserId = patientUserId; }
    public String getRequestedByRole() { return requestedByRole; }
    public void setRequestedByRole(String requestedByRole) { this.requestedByRole = requestedByRole; }
    public String getOriginalDate() { return originalDate; }
    public void setOriginalDate(String originalDate) { this.originalDate = originalDate; }
    public String getOriginalTime() { return originalTime; }
    public void setOriginalTime(String originalTime) { this.originalTime = originalTime; }
    public String getRequestedDate() { return requestedDate; }
    public void setRequestedDate(String requestedDate) { this.requestedDate = requestedDate; }
    public String getRequestedTime() { return requestedTime; }
    public void setRequestedTime(String requestedTime) { this.requestedTime = requestedTime; }
    public String getRequestedDoctorStaffId() { return requestedDoctorStaffId; }
    public void setRequestedDoctorStaffId(String requestedDoctorStaffId) { this.requestedDoctorStaffId = requestedDoctorStaffId; }
    public String getRequestedDoctorName() { return requestedDoctorName; }
    public void setRequestedDoctorName(String requestedDoctorName) { this.requestedDoctorName = requestedDoctorName; }
    public String getRequestedRoomNumber() { return requestedRoomNumber; }
    public void setRequestedRoomNumber(String requestedRoomNumber) { this.requestedRoomNumber = requestedRoomNumber; }
    public String getReason() { return reason; }
    public void setReason(String reason) { this.reason = reason; }
    public String getRejectionReason() { return rejectionReason; }
    public void setRejectionReason(String rejectionReason) { this.rejectionReason = rejectionReason; }
    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }
    public String getReviewedByUserId() { return reviewedByUserId; }
    public void setReviewedByUserId(String reviewedByUserId) { this.reviewedByUserId = reviewedByUserId; }
    public Instant getReviewedAt() { return reviewedAt; }
    public void setReviewedAt(Instant reviewedAt) { this.reviewedAt = reviewedAt; }
    public Instant getCreatedAt() { return createdAt; }
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }
    public Instant getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(Instant updatedAt) { this.updatedAt = updatedAt; }
}
