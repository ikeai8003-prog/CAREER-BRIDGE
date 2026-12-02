package com.careerbridge.wellness;

import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;

/** What she recorded for one scheduled dose. The app never infers that a dose was taken. */
@Entity
@Table(name = "doselog", uniqueConstraints = @UniqueConstraint(name = "uq_dose", columnNames = {"scheduleId", "doseDate", "doseTime"}))
public class DoseLog {
    @Id @Column(length = 191, nullable = false) private String id;
    @Column(length = 191, nullable = false) private String userId;
    @Column(length = 191, nullable = false) private String scheduleId;
    @Column(length = 10, nullable = false) private String doseDate;
    @Column(length = 5, nullable = false) private String doseTime;
    @Column(length = 10, nullable = false) private String status;
    @Column(nullable = false) private Instant loggedAt;

    @PrePersist void onCreate() { if (id == null) id = UUID.randomUUID().toString(); }

    public String getId() { return id; }
    public String getUserId() { return userId; }
    public void setUserId(String v) { userId = v; }
    public String getScheduleId() { return scheduleId; }
    public void setScheduleId(String v) { scheduleId = v; }
    public String getDoseDate() { return doseDate; }
    public void setDoseDate(String v) { doseDate = v; }
    public String getDoseTime() { return doseTime; }
    public void setDoseTime(String v) { doseTime = v; }
    public String getStatus() { return status; }
    public void setStatus(String v) { status = v; }
    public Instant getLoggedAt() { return loggedAt; }
    public void setLoggedAt(Instant v) { loggedAt = v; }
}
