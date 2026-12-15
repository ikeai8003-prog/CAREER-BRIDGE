package com.careerbridge.community;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "community_event_registrations", uniqueConstraints = {
        @UniqueConstraint(name = "uq_event_user_reg", columnNames = {"eventId", "userId"})
})
public class CommunityEventRegistration {

    @Id
    @Column(name = "id", length = 191, nullable = false)
    private String id;

    @Column(name = "eventId", length = 191, nullable = false)
    private String eventId;

    @Column(name = "userId", length = 191, nullable = false)
    private String userId;

    @Column(name = "status", length = 32, nullable = false)
    private String status = "REGISTERED";

    @Column(name = "registeredAt", nullable = false, updatable = false)
    private Instant registeredAt;

    @PrePersist
    public void onCreate() {
        if (this.id == null || this.id.isBlank()) this.id = UUID.randomUUID().toString();
        if (this.status == null || this.status.isBlank()) this.status = "REGISTERED";
        if (this.registeredAt == null) this.registeredAt = Instant.now();
    }

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }
    public String getEventId() { return eventId; }
    public void setEventId(String eventId) { this.eventId = eventId; }
    public String getUserId() { return userId; }
    public void setUserId(String userId) { this.userId = userId; }
    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }
    public Instant getRegisteredAt() { return registeredAt; }
    public void setRegisteredAt(Instant registeredAt) { this.registeredAt = registeredAt; }
}
