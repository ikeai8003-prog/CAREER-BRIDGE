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
@Table(name = "hospitaldietplan")
public class HospitalDietPlan {

    @Id
    @Column(name = "id", length = 191, nullable = false)
    private String id;

    @Column(name = "hospitalId", length = 191, nullable = false)
    private String hospitalId;

    @Column(name = "patientUserId", length = 191, nullable = false)
    private String patientUserId;

    @Column(name = "createdByStaffId", length = 191)
    private String createdByStaffId;

    @Column(name = "createdByName", length = 191)
    private String createdByName;

    @Column(name = "planTitle", length = 191, nullable = false)
    private String planTitle;

    @Column(name = "trimesterFocus", length = 64)
    private String trimesterFocus;

    @Column(name = "dailyCaloriesTarget")
    private Integer dailyCaloriesTarget;

    @Column(name = "hydrationGoalMl", nullable = false)
    private Integer hydrationGoalMl = 2500;

    @Column(name = "restrictions", columnDefinition = "TEXT")
    private String restrictions;

    @Column(name = "recommendations", columnDefinition = "TEXT")
    private String recommendations;

    @Column(name = "effectiveDate", length = 64)
    private String effectiveDate;

    @Column(name = "mealsJson", columnDefinition = "LONGTEXT")
    private String mealsJson;

    @Column(name = "notes", columnDefinition = "TEXT")
    private String notes;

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
        if (this.hydrationGoalMl == null) {
            this.hydrationGoalMl = 2500;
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

    public String getCreatedByStaffId() { return createdByStaffId; }
    public void setCreatedByStaffId(String createdByStaffId) { this.createdByStaffId = createdByStaffId; }

    public String getCreatedByName() { return createdByName; }
    public void setCreatedByName(String createdByName) { this.createdByName = createdByName; }

    public String getPlanTitle() { return planTitle; }
    public void setPlanTitle(String planTitle) { this.planTitle = planTitle; }

    public String getTrimesterFocus() { return trimesterFocus; }
    public void setTrimesterFocus(String trimesterFocus) { this.trimesterFocus = trimesterFocus; }

    public Integer getDailyCaloriesTarget() { return dailyCaloriesTarget; }
    public void setDailyCaloriesTarget(Integer dailyCaloriesTarget) { this.dailyCaloriesTarget = dailyCaloriesTarget; }

    public Integer getHydrationGoalMl() { return hydrationGoalMl; }
    public void setHydrationGoalMl(Integer hydrationGoalMl) { this.hydrationGoalMl = hydrationGoalMl; }

    public String getRestrictions() { return restrictions; }
    public void setRestrictions(String restrictions) { this.restrictions = restrictions; }

    public String getRecommendations() { return recommendations; }
    public void setRecommendations(String recommendations) { this.recommendations = recommendations; }

    public String getEffectiveDate() { return effectiveDate; }
    public void setEffectiveDate(String effectiveDate) { this.effectiveDate = effectiveDate; }

    public String getMealsJson() { return mealsJson; }
    public void setMealsJson(String mealsJson) { this.mealsJson = mealsJson; }

    public String getNotes() { return notes; }
    public void setNotes(String notes) { this.notes = notes; }

    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }

    public Instant getCreatedAt() { return createdAt; }
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }

    public Instant getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(Instant updatedAt) { this.updatedAt = updatedAt; }
}

