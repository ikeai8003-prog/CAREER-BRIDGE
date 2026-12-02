package com.careerbridge.wellness;

import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;

/** A medicine schedule exactly as instructed by her prescriber or the medicine label. The app never suggests doses. */
@Entity
@Table(name = "medicationschedule", indexes = @Index(name = "idx_medsched_user", columnList = "userId"))
public class MedicationSchedule {
    @Id @Column(length = 191, nullable = false) private String id;
    @Column(length = 191, nullable = false) private String userId;
    @Column(length = 191, nullable = false) private String name;
    @Column(length = 191) private String doseText;
    @Column(length = 100, nullable = false) private String timesCsv;
    @Column(length = 10, nullable = false) private String startDate;
    @Column(length = 10) private String endDate;
    @Column(length = 500) private String instructions;
    @Column(length = 30, nullable = false) private String source = "USER";
    @Column(length = 1000) private String reminderIdsCsv;
    @Column(nullable = false) private Boolean active = true;
    @Column(nullable = false, updatable = false) private Instant createdAt;
    @Column(nullable = false) private Instant updatedAt;

    @PrePersist void onCreate() { if (id == null) id = UUID.randomUUID().toString(); createdAt = updatedAt = Instant.now(); }
    @PreUpdate void onUpdate() { updatedAt = Instant.now(); }

    public String getId() { return id; }
    public String getUserId() { return userId; }
    public void setUserId(String v) { userId = v; }
    public String getName() { return name; }
    public void setName(String v) { name = v; }
    public String getDoseText() { return doseText; }
    public void setDoseText(String v) { doseText = v; }
    public String getTimesCsv() { return timesCsv; }
    public void setTimesCsv(String v) { timesCsv = v; }
    public String getStartDate() { return startDate; }
    public void setStartDate(String v) { startDate = v; }
    public String getEndDate() { return endDate; }
    public void setEndDate(String v) { endDate = v; }
    public String getInstructions() { return instructions; }
    public void setInstructions(String v) { instructions = v; }
    public String getSource() { return source; }
    public void setSource(String v) { source = v; }
    public String getReminderIdsCsv() { return reminderIdsCsv; }
    public void setReminderIdsCsv(String v) { reminderIdsCsv = v; }
    public Boolean getActive() { return active; }
    public void setActive(Boolean v) { active = v; }
    public Instant getCreatedAt() { return createdAt; }
}
