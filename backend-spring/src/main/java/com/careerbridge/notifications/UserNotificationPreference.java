package com.careerbridge.notifications;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "user_notification_preference")
public class UserNotificationPreference {

    @Id
    @Column(name = "id", length = 191, nullable = false)
    private String id;

    @Column(name = "userId", length = 191, nullable = false, unique = true)
    private String userId;

    @Column(name = "emailNotifications", nullable = false)
    private Boolean emailNotifications = true;

    @Column(name = "browserNotifications", nullable = false)
    private Boolean browserNotifications = true;

    @Column(name = "appointmentAlerts", nullable = false)
    private Boolean appointmentAlerts = true;

    @Column(name = "jobAlerts", nullable = false)
    private Boolean jobAlerts = true;

    @Column(name = "systemAlerts", nullable = false)
    private Boolean systemAlerts = true;

    @Column(name = "hospitalAlerts", nullable = false)
    private Boolean hospitalAlerts = true;

    @Column(name = "createdAt", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "updatedAt", nullable = false)
    private Instant updatedAt;

    @PrePersist
    public void onCreate() {
        if (this.id == null || this.id.isBlank()) {
            this.id = UUID.randomUUID().toString();
        }
        if (this.emailNotifications == null) this.emailNotifications = true;
        if (this.browserNotifications == null) this.browserNotifications = true;
        if (this.appointmentAlerts == null) this.appointmentAlerts = true;
        if (this.jobAlerts == null) this.jobAlerts = true;
        if (this.systemAlerts == null) this.systemAlerts = true;
        if (this.hospitalAlerts == null) this.hospitalAlerts = true;
        if (this.createdAt == null) this.createdAt = Instant.now();
        this.updatedAt = Instant.now();
    }

    @PreUpdate
    public void onUpdate() {
        this.updatedAt = Instant.now();
    }

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }

    public String getUserId() { return userId; }
    public void setUserId(String userId) { this.userId = userId; }

    public Boolean getEmailNotifications() { return emailNotifications; }
    public void setEmailNotifications(Boolean emailNotifications) { this.emailNotifications = emailNotifications; }

    public Boolean getBrowserNotifications() { return browserNotifications; }
    public void setBrowserNotifications(Boolean browserNotifications) { this.browserNotifications = browserNotifications; }

    public Boolean getAppointmentAlerts() { return appointmentAlerts; }
    public void setAppointmentAlerts(Boolean appointmentAlerts) { this.appointmentAlerts = appointmentAlerts; }

    public Boolean getJobAlerts() { return jobAlerts; }
    public void setJobAlerts(Boolean jobAlerts) { this.jobAlerts = jobAlerts; }

    public Boolean getSystemAlerts() { return systemAlerts; }
    public void setSystemAlerts(Boolean systemAlerts) { this.systemAlerts = systemAlerts; }

    public Boolean getHospitalAlerts() { return hospitalAlerts; }
    public void setHospitalAlerts(Boolean hospitalAlerts) { this.hospitalAlerts = hospitalAlerts; }

    public Instant getCreatedAt() { return createdAt; }
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }

    public Instant getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(Instant updatedAt) { this.updatedAt = updatedAt; }
}
