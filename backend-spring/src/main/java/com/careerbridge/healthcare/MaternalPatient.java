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
@Table(name = "maternalpatient")
public class MaternalPatient {

    @Id
    @Column(name = "id", length = 191, nullable = false)
    private String id;

    @Column(name = "userId", length = 191)
    private String userId;

    @Column(name = "userEmail", length = 191, nullable = false, unique = true)
    private String userEmail;

    @Column(name = "patientName", length = 191, nullable = false)
    private String patientName;

    @Column(name = "isEnrolled", nullable = false)
    private Boolean isEnrolled = false;

    @Column(name = "enrolledAt")
    private Instant enrolledAt;

    @Column(name = "gestationalWeeks", nullable = false)
    private Integer gestationalWeeks = 20;

    @Column(name = "trimester", length = 191, nullable = false)
    private String trimester = "Second Trimester";

    @Column(name = "expectedDueDate", length = 191)
    private String expectedDueDate;

    @Column(name = "bloodGroup", length = 191)
    private String bloodGroup;

    @Column(name = "emergencyContactJson", columnDefinition = "TEXT")
    private String emergencyContactJson;

    @Column(name = "allergies", columnDefinition = "TEXT")
    private String allergies;

    @Column(name = "medicalHistory", columnDefinition = "TEXT")
    private String medicalHistory;

    @Column(name = "hospitalRegistrationJson", columnDefinition = "TEXT")
    private String hospitalRegistrationJson;

    @Column(name = "assignedHospitalId", length = 191)
    private String assignedHospitalId;

    @Column(name = "assignedHospitalName", length = 191)
    private String assignedHospitalName;

    @Column(name = "assignedDoctorName", length = 191)
    private String assignedDoctorName;

    @Column(name = "hospitalUhid", length = 191)
    private String hospitalUhid;

    @Column(name = "hospitalAssignedAt")
    private Instant hospitalAssignedAt;

    @Column(name = "hospitalRegistrationStatus", length = 64, nullable = false)
    private String hospitalRegistrationStatus = "UNREGISTERED";

    @Column(name = "hospitalRegistrationNotes", columnDefinition = "TEXT")
    private String hospitalRegistrationNotes;

    @Column(name = "hospitalRejectionReason", length = 255)
    private String hospitalRejectionReason;

    @Column(name = "hospitalApprovedAt")
    private Instant hospitalApprovedAt;

    @Column(name = "hospitalApprovedByStaffId", length = 191)
    private String hospitalApprovedByStaffId;

    @Column(name = "hospitalApprovedByName", length = 191)
    private String hospitalApprovedByName;

    @Column(name = "clinicalVitalsJson", columnDefinition = "TEXT")
    private String clinicalVitalsJson;

    @Column(name = "dietPlanJson", columnDefinition = "TEXT")
    private String dietPlanJson;

    @Column(name = "medicationScheduleJson", columnDefinition = "TEXT")
    private String medicationScheduleJson;

    @Column(name = "adherenceScore", nullable = false)
    private Integer adherenceScore = 100;

    @Column(name = "createdAt", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "updatedAt", nullable = false)
    private Instant updatedAt;

    @PrePersist
    public void onCreate() {
        if (this.id == null || this.id.isBlank()) {
            this.id = UUID.randomUUID().toString();
        }
        if (this.isEnrolled == null) this.isEnrolled = false;
        if (this.gestationalWeeks == null) this.gestationalWeeks = 20;
        if (this.trimester == null) this.trimester = "Second Trimester";
        if (this.adherenceScore == null) this.adherenceScore = 100;
        if (this.hospitalRegistrationStatus == null || this.hospitalRegistrationStatus.isBlank()) {
            this.hospitalRegistrationStatus = "UNREGISTERED";
        }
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

    public String getUserId() { return userId; }
    public void setUserId(String userId) { this.userId = userId; }

    public String getUserEmail() { return userEmail; }
    public void setUserEmail(String userEmail) { this.userEmail = userEmail; }

    public String getPatientName() { return patientName; }
    public void setPatientName(String patientName) { this.patientName = patientName; }

    public Boolean getIsEnrolled() { return isEnrolled; }
    public void setIsEnrolled(Boolean isEnrolled) { this.isEnrolled = isEnrolled; }

    public Instant getEnrolledAt() { return enrolledAt; }
    public void setEnrolledAt(Instant enrolledAt) { this.enrolledAt = enrolledAt; }

    public Integer getGestationalWeeks() { return gestationalWeeks; }
    public void setGestationalWeeks(Integer gestationalWeeks) { this.gestationalWeeks = gestationalWeeks; }

    public String getTrimester() { return trimester; }
    public void setTrimester(String trimester) { this.trimester = trimester; }

    public String getExpectedDueDate() { return expectedDueDate; }
    public void setExpectedDueDate(String expectedDueDate) { this.expectedDueDate = expectedDueDate; }

    public String getBloodGroup() { return bloodGroup; }
    public void setBloodGroup(String bloodGroup) { this.bloodGroup = bloodGroup; }

    public String getEmergencyContactJson() { return emergencyContactJson; }
    public void setEmergencyContactJson(String emergencyContactJson) { this.emergencyContactJson = emergencyContactJson; }

    public String getAllergies() { return allergies; }
    public void setAllergies(String allergies) { this.allergies = allergies; }

    public String getMedicalHistory() { return medicalHistory; }
    public void setMedicalHistory(String medicalHistory) { this.medicalHistory = medicalHistory; }

    public String getHospitalRegistrationJson() { return hospitalRegistrationJson; }
    public void setHospitalRegistrationJson(String hospitalRegistrationJson) { this.hospitalRegistrationJson = hospitalRegistrationJson; }

    public String getAssignedHospitalId() { return assignedHospitalId; }
    public void setAssignedHospitalId(String assignedHospitalId) { this.assignedHospitalId = assignedHospitalId; }

    public String getAssignedHospitalName() { return assignedHospitalName; }
    public void setAssignedHospitalName(String assignedHospitalName) { this.assignedHospitalName = assignedHospitalName; }

    public String getAssignedDoctorName() { return assignedDoctorName; }
    public void setAssignedDoctorName(String assignedDoctorName) { this.assignedDoctorName = assignedDoctorName; }

    public String getHospitalUhid() { return hospitalUhid; }
    public void setHospitalUhid(String hospitalUhid) { this.hospitalUhid = hospitalUhid; }

    public Instant getHospitalAssignedAt() { return hospitalAssignedAt; }
    public void setHospitalAssignedAt(Instant hospitalAssignedAt) { this.hospitalAssignedAt = hospitalAssignedAt; }

    public String getHospitalRegistrationStatus() { return hospitalRegistrationStatus; }
    public void setHospitalRegistrationStatus(String hospitalRegistrationStatus) { this.hospitalRegistrationStatus = hospitalRegistrationStatus; }

    public String getHospitalRegistrationNotes() { return hospitalRegistrationNotes; }
    public void setHospitalRegistrationNotes(String hospitalRegistrationNotes) { this.hospitalRegistrationNotes = hospitalRegistrationNotes; }

    public String getHospitalRejectionReason() { return hospitalRejectionReason; }
    public void setHospitalRejectionReason(String hospitalRejectionReason) { this.hospitalRejectionReason = hospitalRejectionReason; }

    public Instant getHospitalApprovedAt() { return hospitalApprovedAt; }
    public void setHospitalApprovedAt(Instant hospitalApprovedAt) { this.hospitalApprovedAt = hospitalApprovedAt; }

    public String getHospitalApprovedByStaffId() { return hospitalApprovedByStaffId; }
    public void setHospitalApprovedByStaffId(String hospitalApprovedByStaffId) { this.hospitalApprovedByStaffId = hospitalApprovedByStaffId; }

    public String getHospitalApprovedByName() { return hospitalApprovedByName; }
    public void setHospitalApprovedByName(String hospitalApprovedByName) { this.hospitalApprovedByName = hospitalApprovedByName; }

    public String getClinicalVitalsJson() { return clinicalVitalsJson; }
    public void setClinicalVitalsJson(String clinicalVitalsJson) { this.clinicalVitalsJson = clinicalVitalsJson; }

    public String getDietPlanJson() { return dietPlanJson; }
    public void setDietPlanJson(String dietPlanJson) { this.dietPlanJson = dietPlanJson; }

    public String getMedicationScheduleJson() { return medicationScheduleJson; }
    public void setMedicationScheduleJson(String medicationScheduleJson) { this.medicationScheduleJson = medicationScheduleJson; }

    public Integer getAdherenceScore() { return adherenceScore; }
    public void setAdherenceScore(Integer adherenceScore) { this.adherenceScore = adherenceScore; }

    public Instant getCreatedAt() { return createdAt; }
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }

    public Instant getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(Instant updatedAt) { this.updatedAt = updatedAt; }
}

