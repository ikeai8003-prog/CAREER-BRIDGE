package com.careerbridge.healthcare;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "healthnotification")
public class HealthNotification {

    @Id
    @Column(name = "id", length = 191, nullable = false)
    private String id;

    @Column(name = "userId", length = 191)
    private String userId;

    @Column(name = "userEmail", length = 191, nullable = false)
    private String userEmail;

    @Column(name = "type", length = 191, nullable = false)
    private String type;

    @Column(name = "title", length = 191, nullable = false)
    private String title;

    @Column(name = "message", columnDefinition = "TEXT", nullable = false)
    private String message;

    @Column(name = "scheduledTime", length = 191)
    private String scheduledTime;

    @Column(name = "medicineId", length = 191)
    private String medicineId;

    @Column(name = "isRead", nullable = false)
    private Boolean isRead = false;

    @Column(name = "isActioned", nullable = false)
    private Boolean isActioned = false;

    @Column(name = "isDeleted", nullable = false)
    private Boolean isDeleted = false;

    @Column(name = "deletedAt")
    private Instant deletedAt;

    @Column(name = "createdAt", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "actionedAt")
    private Instant actionedAt;

    @PrePersist
    public void onCreate() {
        if (this.id == null || this.id.isBlank()) {
            this.id = UUID.randomUUID().toString();
        }
        if (this.userEmail == null || this.userEmail.isBlank()) {
            this.userEmail = (this.userId != null && !this.userId.isBlank())
                    ? ("mobile-" + this.userId + "@mobile.local")
                    : "mobile-user@mobile.local";
        }
        if (this.isRead == null) {
            this.isRead = false;
        }
        if (this.isActioned == null) {
            this.isActioned = false;
        }
        if (this.isDeleted == null) {
            this.isDeleted = false;
        }
        if (this.createdAt == null) {
            this.createdAt = Instant.now();
        }
    }

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }

    public String getUserId() { return userId; }
    public void setUserId(String userId) { this.userId = userId; }

    public String getUserEmail() { return userEmail; }
    public void setUserEmail(String userEmail) { this.userEmail = userEmail; }

    public String getType() { return type; }
    public void setType(String type) { this.type = type; }

    public String getTitle() { return title; }
    public void setTitle(String title) { this.title = title; }

    public String getMessage() { return message; }
    public void setMessage(String message) { this.message = message; }

    public String getScheduledTime() { return scheduledTime; }
    public void setScheduledTime(String scheduledTime) { this.scheduledTime = scheduledTime; }

    public String getMedicineId() { return medicineId; }
    public void setMedicineId(String medicineId) { this.medicineId = medicineId; }

    public Boolean getIsRead() { return isRead; }
    public void setIsRead(Boolean isRead) { this.isRead = isRead; }

    public Boolean getIsActioned() { return isActioned; }
    public void setIsActioned(Boolean isActioned) { this.isActioned = isActioned; }

    public Boolean getIsDeleted() { return isDeleted; }
    public void setIsDeleted(Boolean isDeleted) { this.isDeleted = isDeleted; }

    public Instant getDeletedAt() { return deletedAt; }
    public void setDeletedAt(Instant deletedAt) { this.deletedAt = deletedAt; }

    public Instant getCreatedAt() { return createdAt; }
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }

    public Instant getActionedAt() { return actionedAt; }
    public void setActionedAt(Instant actionedAt) { this.actionedAt = actionedAt; }
}

