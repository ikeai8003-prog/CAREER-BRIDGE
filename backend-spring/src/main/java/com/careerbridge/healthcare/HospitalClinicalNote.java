package com.careerbridge.healthcare;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "hospitalclinicalnote")
public class HospitalClinicalNote {

    @Id
    @Column(name = "id", length = 191, nullable = false)
    private String id;

    @Column(name = "hospitalId", length = 191, nullable = false)
    private String hospitalId;

    @Column(name = "patientUserId", length = 191, nullable = false)
    private String patientUserId;

    @Column(name = "authorStaffId", length = 191)
    private String authorStaffId;

    @Column(name = "authorName", length = 191, nullable = false)
    private String authorName;

    @Column(name = "recordType", length = 64, nullable = false)
    private String recordType = "VISIT_NOTE";

    @Column(name = "title", length = 191, nullable = false)
    private String title;

    @Column(name = "gestationalWeek")
    private Integer gestationalWeek;

    @Column(name = "summary", columnDefinition = "TEXT", nullable = false)
    private String summary;

    @Column(name = "observations", columnDefinition = "TEXT")
    private String observations;

    @Column(name = "recommendations", columnDefinition = "TEXT")
    private String recommendations;

    @Column(name = "recordedDate", length = 32, nullable = false)
    private String recordedDate;

    @Column(name = "createdAt", nullable = false, updatable = false)
    private Instant createdAt;

    @PrePersist
    public void prePersist() {
        if (this.id == null || this.id.isBlank()) {
            this.id = UUID.randomUUID().toString();
        }
        if (this.createdAt == null) {
            this.createdAt = Instant.now();
        }
    }

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }

    public String getHospitalId() { return hospitalId; }
    public void setHospitalId(String hospitalId) { this.hospitalId = hospitalId; }

    public String getPatientUserId() { return patientUserId; }
    public void setPatientUserId(String patientUserId) { this.patientUserId = patientUserId; }

    public String getAuthorStaffId() { return authorStaffId; }
    public void setAuthorStaffId(String authorStaffId) { this.authorStaffId = authorStaffId; }

    public String getAuthorName() { return authorName; }
    public void setAuthorName(String authorName) { this.authorName = authorName; }

    public String getRecordType() { return recordType; }
    public void setRecordType(String recordType) { this.recordType = recordType; }

    public String getTitle() { return title; }
    public void setTitle(String title) { this.title = title; }

    public Integer getGestationalWeek() { return gestationalWeek; }
    public void setGestationalWeek(Integer gestationalWeek) { this.gestationalWeek = gestationalWeek; }

    public String getSummary() { return summary; }
    public void setSummary(String summary) { this.summary = summary; }

    public String getObservations() { return observations; }
    public void setObservations(String observations) { this.observations = observations; }

    public String getRecommendations() { return recommendations; }
    public void setRecommendations(String recommendations) { this.recommendations = recommendations; }

    public String getRecordedDate() { return recordedDate; }
    public void setRecordedDate(String recordedDate) { this.recordedDate = recordedDate; }

    public Instant getCreatedAt() { return createdAt; }
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }
}

