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
@Table(name = "hospitalappointment")
public class HospitalAppointment {

    @Id
    @Column(name = "id", length = 191, nullable = false)
    private String id;

    @Column(name = "hospitalId", length = 191, nullable = false)
    private String hospitalId;

    @Column(name = "patientUserId", length = 191, nullable = false)
    private String patientUserId;

    @Column(name = "doctorStaffId", length = 191)
    private String doctorStaffId;

    @Column(name = "doctorName", length = 191)
    private String doctorName;

    @Column(name = "appointmentDate", length = 32, nullable = false)
    private String appointmentDate;

    @Column(name = "appointmentTime", length = 32, nullable = false)
    private String appointmentTime;

    @Column(name = "visitType", length = 64, nullable = false)
    private String visitType = "ANTENATAL_CHECKUP";

    @Column(name = "purpose", length = 255)
    private String purpose;

    @Column(name = "status", length = 32, nullable = false)
    private String status = "PENDING";

    @Column(name = "roomNumber", length = 64)
    private String roomNumber;

    @Column(name = "notes", columnDefinition = "TEXT")
    private String notes;

    @Column(name = "approvalType", length = 64)
    private String approvalType;

    @Column(name = "autoApprovalEvaluationJson", columnDefinition = "TEXT")
    private String autoApprovalEvaluationJson;

    @Column(name = "failureReason", columnDefinition = "TEXT")
    private String failureReason;

    @Column(name = "timezone", length = 64)
    private String timezone;

    @Column(name = "scheduledAtUtc")
    private Instant scheduledAtUtc;

    @Column(name = "createdAt", nullable = false)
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
        if (this.updatedAt == null) this.updatedAt = now;
    }

    @PreUpdate
    public void preUpdate() {
        this.updatedAt = Instant.now();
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

    public String getDoctorStaffId() {
        return doctorStaffId;
    }

    public void setDoctorStaffId(String doctorStaffId) {
        this.doctorStaffId = doctorStaffId;
    }

    public String getDoctorName() {
        return doctorName;
    }

    public void setDoctorName(String doctorName) {
        this.doctorName = doctorName;
    }

    public String getAppointmentDate() {
        return appointmentDate;
    }

    public void setAppointmentDate(String appointmentDate) {
        this.appointmentDate = appointmentDate;
    }

    public String getAppointmentTime() {
        return appointmentTime;
    }

    public void setAppointmentTime(String appointmentTime) {
        this.appointmentTime = appointmentTime;
    }

    public String getVisitType() {
        return visitType;
    }

    public void setVisitType(String visitType) {
        this.visitType = visitType;
    }

    public String getPurpose() {
        return purpose;
    }

    public void setPurpose(String purpose) {
        this.purpose = purpose;
    }

    public String getStatus() {
        return status;
    }

    public void setStatus(String status) {
        this.status = status;
    }

    public String getRoomNumber() {
        return roomNumber;
    }

    public void setRoomNumber(String roomNumber) {
        this.roomNumber = roomNumber;
    }

    public String getNotes() {
        return notes;
    }

    public void setNotes(String notes) {
        this.notes = notes;
    }

    public String getApprovalType() {
        return approvalType;
    }

    public void setApprovalType(String approvalType) {
        this.approvalType = approvalType;
    }

    public String getAutoApprovalEvaluationJson() {
        return autoApprovalEvaluationJson;
    }

    public void setAutoApprovalEvaluationJson(String autoApprovalEvaluationJson) {
        this.autoApprovalEvaluationJson = autoApprovalEvaluationJson;
    }

    public String getFailureReason() {
        return failureReason;
    }

    public void setFailureReason(String failureReason) {
        this.failureReason = failureReason;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }

    public void setCreatedAt(Instant createdAt) {
        this.createdAt = createdAt;
    }

    public Instant getUpdatedAt() {
        return updatedAt;
    }

    public void setUpdatedAt(Instant updatedAt) {
        this.updatedAt = updatedAt;
    }

    public String getTimezone() {
        return timezone;
    }

    public void setTimezone(String timezone) {
        this.timezone = timezone;
    }

    public Instant getScheduledAtUtc() {
        return scheduledAtUtc;
    }

    public void setScheduledAtUtc(Instant scheduledAtUtc) {
        this.scheduledAtUtc = scheduledAtUtc;
    }
}

