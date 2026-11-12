package com.careerbridge.healthcare;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "clinicalscanreport")
public class ClinicalScanReport {

    @Id
    @Column(name = "id", length = 191, nullable = false)
    private String id;

    @Column(name = "patientId", length = 191, nullable = false)
    private String patientId;

    @Column(name = "scanType", length = 191, nullable = false)
    private String scanType;

    @Column(name = "title", length = 191, nullable = false)
    private String title;

    @Column(name = "gestationalWeek", nullable = false)
    private Integer gestationalWeek;

    @Column(name = "scanDate", length = 191, nullable = false)
    private String scanDate;

    @Column(name = "hospitalId", length = 191)
    private String hospitalId;

    @Column(name = "hospitalName", length = 191, nullable = false)
    private String hospitalName;

    @Column(name = "department", length = 191)
    private String department;

    @Column(name = "radiologistName", length = 191)
    private String radiologistName;

    @Column(name = "indication", columnDefinition = "TEXT")
    private String indication;

    @Column(name = "fetalCount", length = 191)
    private String fetalCount;

    @Column(name = "presentation", length = 191)
    private String presentation;

    @Column(name = "placentaLocation", length = 191)
    private String placentaLocation;

    @Column(name = "amnioticFluidAFI", length = 191)
    private String amnioticFluidAFI;

    @Column(name = "biometricsJson", columnDefinition = "TEXT")
    private String biometricsJson;

    @Column(name = "organSystemsJson", columnDefinition = "TEXT")
    private String organSystemsJson;

    @Column(name = "organSystemEvaluationsJson", columnDefinition = "TEXT")
    private String organSystemEvaluationsJson;

    @Column(name = "impression", columnDefinition = "TEXT", nullable = false)
    private String impression;

    @Column(name = "recommendationsJson", columnDefinition = "TEXT")
    private String recommendationsJson;

    @Column(name = "scanStatus", length = 191, nullable = false)
    private String scanStatus = "CLEARED_NORMAL";

    @Column(name = "sampleImagesJson", columnDefinition = "TEXT")
    private String sampleImagesJson;

    @Column(name = "createdAt", nullable = false, updatable = false)
    private Instant createdAt;

    @PrePersist
    public void onCreate() {
        if (this.id == null || this.id.isBlank()) {
            this.id = UUID.randomUUID().toString();
        }
        if (this.scanStatus == null || this.scanStatus.isBlank()) {
            this.scanStatus = "CLEARED_NORMAL";
        }
        if (this.createdAt == null) {
            this.createdAt = Instant.now();
        }
    }

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }

    public String getPatientId() { return patientId; }
    public void setPatientId(String patientId) { this.patientId = patientId; }

    public String getScanType() { return scanType; }
    public void setScanType(String scanType) { this.scanType = scanType; }

    public String getTitle() { return title; }
    public void setTitle(String title) { this.title = title; }

    public Integer getGestationalWeek() { return gestationalWeek; }
    public void setGestationalWeek(Integer gestationalWeek) { this.gestationalWeek = gestationalWeek; }

    public String getScanDate() { return scanDate; }
    public void setScanDate(String scanDate) { this.scanDate = scanDate; }

    public String getHospitalId() { return hospitalId; }
    public void setHospitalId(String hospitalId) { this.hospitalId = hospitalId; }

    public String getHospitalName() { return hospitalName; }
    public void setHospitalName(String hospitalName) { this.hospitalName = hospitalName; }

    public String getDepartment() { return department; }
    public void setDepartment(String department) { this.department = department; }

    public String getRadiologistName() { return radiologistName; }
    public void setRadiologistName(String radiologistName) { this.radiologistName = radiologistName; }

    public String getIndication() { return indication; }
    public void setIndication(String indication) { this.indication = indication; }

    public String getFetalCount() { return fetalCount; }
    public void setFetalCount(String fetalCount) { this.fetalCount = fetalCount; }

    public String getPresentation() { return presentation; }
    public void setPresentation(String presentation) { this.presentation = presentation; }

    public String getPlacentaLocation() { return placentaLocation; }
    public void setPlacentaLocation(String placentaLocation) { this.placentaLocation = placentaLocation; }

    public String getAmnioticFluidAFI() { return amnioticFluidAFI; }
    public void setAmnioticFluidAFI(String amnioticFluidAFI) { this.amnioticFluidAFI = amnioticFluidAFI; }

    public String getBiometricsJson() { return biometricsJson; }
    public void setBiometricsJson(String biometricsJson) { this.biometricsJson = biometricsJson; }

    public String getOrganSystemsJson() { return organSystemsJson; }
    public void setOrganSystemsJson(String organSystemsJson) { this.organSystemsJson = organSystemsJson; }

    public String getOrganSystemEvaluationsJson() { return organSystemEvaluationsJson; }
    public void setOrganSystemEvaluationsJson(String organSystemEvaluationsJson) { this.organSystemEvaluationsJson = organSystemEvaluationsJson; }

    public String getImpression() { return impression; }
    public void setImpression(String impression) { this.impression = impression; }

    public String getRecommendationsJson() { return recommendationsJson; }
    public void setRecommendationsJson(String recommendationsJson) { this.recommendationsJson = recommendationsJson; }

    public String getScanStatus() { return scanStatus; }
    public void setScanStatus(String scanStatus) { this.scanStatus = scanStatus; }

    public String getSampleImagesJson() { return sampleImagesJson; }
    public void setSampleImagesJson(String sampleImagesJson) { this.sampleImagesJson = sampleImagesJson; }

    public Instant getCreatedAt() { return createdAt; }
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }
}

