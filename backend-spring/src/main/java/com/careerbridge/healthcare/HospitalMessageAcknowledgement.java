package com.careerbridge.healthcare;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "hospitalmessageacknowledgement")
public class HospitalMessageAcknowledgement {

    @Id
    @Column(name = "id", length = 191, nullable = false)
    private String id;

    @Column(name = "messageId", length = 191, nullable = false)
    private String messageId;

    @Column(name = "hospitalId", length = 191, nullable = false)
    private String hospitalId;

    @Column(name = "patientUserId", length = 191, nullable = false)
    private String patientUserId;

    @Column(name = "acknowledgedByUserId", length = 191, nullable = false)
    private String acknowledgedByUserId;

    @Column(name = "acknowledgedByName", length = 191, nullable = false)
    private String acknowledgedByName;

    @Column(name = "acknowledgedAt", nullable = false, updatable = false)
    private Instant acknowledgedAt;

    @Column(name = "note", columnDefinition = "TEXT")
    private String note;

    @PrePersist
    public void prePersist() {
        if (this.id == null || this.id.isBlank()) {
            this.id = UUID.randomUUID().toString();
        }
        if (this.acknowledgedAt == null) {
            this.acknowledgedAt = Instant.now();
        }
    }

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }

    public String getMessageId() { return messageId; }
    public void setMessageId(String messageId) { this.messageId = messageId; }

    public String getHospitalId() { return hospitalId; }
    public void setHospitalId(String hospitalId) { this.hospitalId = hospitalId; }

    public String getPatientUserId() { return patientUserId; }
    public void setPatientUserId(String patientUserId) { this.patientUserId = patientUserId; }

    public String getAcknowledgedByUserId() { return acknowledgedByUserId; }
    public void setAcknowledgedByUserId(String acknowledgedByUserId) { this.acknowledgedByUserId = acknowledgedByUserId; }

    public String getAcknowledgedByName() { return acknowledgedByName; }
    public void setAcknowledgedByName(String acknowledgedByName) { this.acknowledgedByName = acknowledgedByName; }

    public Instant getAcknowledgedAt() { return acknowledgedAt; }
    public void setAcknowledgedAt(Instant acknowledgedAt) { this.acknowledgedAt = acknowledgedAt; }

    public String getNote() { return note; }
    public void setNote(String note) { this.note = note; }
}

