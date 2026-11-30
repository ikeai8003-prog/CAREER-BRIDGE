package com.careerbridge.healthcare;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "appointment_approval_audit")
public class AppointmentApprovalAudit {

    @Id
    @Column(name = "id", length = 191, nullable = false)
    private String id;

    @Column(name = "appointmentId", length = 191)
    private String appointmentId;

    @Column(name = "hospitalId", length = 191, nullable = false)
    private String hospitalId;

    @Column(name = "doctorStaffId", length = 191)
    private String doctorStaffId;

    @Column(name = "requestedDate", length = 32, nullable = false)
    private String requestedDate;

    @Column(name = "requestedTime", length = 32, nullable = false)
    private String requestedTime;

    @Column(name = "evaluatedConditionsJson", columnDefinition = "TEXT")
    private String evaluatedConditionsJson;

    @Column(name = "approvalDecision", length = 64, nullable = false)
    private String approvalDecision;

    @Column(name = "approvalType", length = 64, nullable = false)
    private String approvalType;

    @Column(name = "ruleVersion", length = 32, nullable = false)
    private String ruleVersion = "v2.0-doctor-availability";

    @Column(name = "failureReason", columnDefinition = "TEXT")
    private String failureReason;

    @Column(name = "createdAt", nullable = false)
    private Instant createdAt;

    @PrePersist
    public void prePersist() {
        if (this.id == null || this.id.isBlank()) {
            this.id = UUID.randomUUID().toString();
        }
        if (this.ruleVersion == null || this.ruleVersion.isBlank()) {
            this.ruleVersion = "v2.0-doctor-availability";
        }
        if (this.createdAt == null) {
            this.createdAt = Instant.now();
        }
    }

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }

    public String getAppointmentId() { return appointmentId; }
    public void setAppointmentId(String appointmentId) { this.appointmentId = appointmentId; }

    public String getHospitalId() { return hospitalId; }
    public void setHospitalId(String hospitalId) { this.hospitalId = hospitalId; }

    public String getDoctorStaffId() { return doctorStaffId; }
    public void setDoctorStaffId(String doctorStaffId) { this.doctorStaffId = doctorStaffId; }

    public String getRequestedDate() { return requestedDate; }
    public void setRequestedDate(String requestedDate) { this.requestedDate = requestedDate; }

    public String getRequestedTime() { return requestedTime; }
    public void setRequestedTime(String requestedTime) { this.requestedTime = requestedTime; }

    public String getEvaluatedConditionsJson() { return evaluatedConditionsJson; }
    public void setEvaluatedConditionsJson(String evaluatedConditionsJson) { this.evaluatedConditionsJson = evaluatedConditionsJson; }

    public String getApprovalDecision() { return approvalDecision; }
    public void setApprovalDecision(String approvalDecision) { this.approvalDecision = approvalDecision; }

    public String getApprovalType() { return approvalType; }
    public void setApprovalType(String approvalType) { this.approvalType = approvalType; }

    public String getRuleVersion() { return ruleVersion; }
    public void setRuleVersion(String ruleVersion) { this.ruleVersion = ruleVersion; }

    public String getFailureReason() { return failureReason; }
    public void setFailureReason(String failureReason) { this.failureReason = failureReason; }

    public Instant getCreatedAt() { return createdAt; }
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }
}
