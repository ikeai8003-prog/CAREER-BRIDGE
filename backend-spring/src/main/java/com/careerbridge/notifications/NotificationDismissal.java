package com.careerbridge.notifications;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "notification_dismissal")
public class NotificationDismissal {

    @Id
    @Column(name = "id", length = 191, nullable = false)
    private String id;

    @Column(name = "userId", length = 191, nullable = false)
    private String userId;

    @Column(name = "notificationId", length = 191, nullable = false)
    private String notificationId;

    @Column(name = "dismissedAt", nullable = false)
    private Instant dismissedAt;

    public NotificationDismissal() {}

    public NotificationDismissal(String userId, String notificationId) {
        this.id = UUID.randomUUID().toString();
        this.userId = userId;
        this.notificationId = notificationId;
        this.dismissedAt = Instant.now();
    }

    @PrePersist
    public void onCreate() {
        if (this.id == null || this.id.isBlank()) {
            this.id = UUID.randomUUID().toString();
        }
        if (this.dismissedAt == null) {
            this.dismissedAt = Instant.now();
        }
    }

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }

    public String getUserId() { return userId; }
    public void setUserId(String userId) { this.userId = userId; }

    public String getNotificationId() { return notificationId; }
    public void setNotificationId(String notificationId) { this.notificationId = notificationId; }

    public Instant getDismissedAt() { return dismissedAt; }
    public void setDismissedAt(Instant dismissedAt) { this.dismissedAt = dismissedAt; }
}

