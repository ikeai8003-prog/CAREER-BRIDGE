package com.careerbridge.wellness;

import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "hydrationentry", indexes = @Index(name = "idx_hydration_user", columnList = "userId,entryDate"))
public class HydrationEntry {
    @Id @Column(length = 191, nullable = false) private String id;
    @Column(length = 191, nullable = false) private String userId;
    @Column(nullable = false) private Integer amountMl;
    @Column(length = 10, nullable = false) private String entryDate;
    @Column(nullable = false) private Instant loggedAt;

    @PrePersist void onCreate() { if (id == null) id = UUID.randomUUID().toString(); if (loggedAt == null) loggedAt = Instant.now(); }

    public String getId() { return id; }
    public String getUserId() { return userId; }
    public void setUserId(String v) { userId = v; }
    public Integer getAmountMl() { return amountMl; }
    public void setAmountMl(Integer v) { amountMl = v; }
    public String getEntryDate() { return entryDate; }
    public void setEntryDate(String v) { entryDate = v; }
    public Instant getLoggedAt() { return loggedAt; }
}
