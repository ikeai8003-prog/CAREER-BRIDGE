package com.careerbridge.healthcare;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "hospitalpatientmessage")
public class HospitalPatientMessage {

    @Id
    @Column(name = "id", length = 191, nullable = false)
    private String id;

    @Column(name = "hospitalId", length = 191, nullable = false)
    private String hospitalId;

    @Column(name = "patientUserId", length = 191, nullable = false)
    private String patientUserId;

    @Column(name = "senderUserId", length = 191, nullable = false)
    private String senderUserId;

    @Column(name = "senderType", length = 32, nullable = false)
    private String senderType;

    @Column(name = "senderName", length = 191, nullable = false)
    private String senderName;

    @Column(name = "messageText", columnDefinition = "TEXT", nullable = false)
    private String messageText;

    @Column(name = "replyToMessageId", length = 191)
    private String replyToMessageId;

    @Column(name = "status", length = 32, nullable = false)
    private String status = "SENT";

    @Column(name = "deliveredAt")
    private Instant deliveredAt;

    @Column(name = "isReadByHospital", nullable = false)
    private Boolean isReadByHospital = false;

    @Column(name = "isReadByPatient", nullable = false)
    private Boolean isReadByPatient = false;

    @Column(name = "isAcknowledged", nullable = false)
    private Boolean isAcknowledged = false;

    @Column(name = "acknowledgedAt")
    private Instant acknowledgedAt;

    @Column(name = "readAt")
    private Instant readAt;

    @Column(name = "createdAt", nullable = false, updatable = false)
    private Instant createdAt;

    @PrePersist
    public void prePersist() {
        if (this.id == null || this.id.isBlank()) {
            this.id = UUID.randomUUID().toString();
        }
        if (this.createdAt == null) {
            this.createdAt = Instant.now();
        }
        if (this.status == null || this.status.isBlank()) {
            this.status = "SENT";
        }
    }

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }

    public String getHospitalId() { return hospitalId; }
    public void setHospitalId(String hospitalId) { this.hospitalId = hospitalId; }

    public String getPatientUserId() { return patientUserId; }
    public void setPatientUserId(String patientUserId) { this.patientUserId = patientUserId; }

    public String getSenderUserId() { return senderUserId; }
    public void setSenderUserId(String senderUserId) { this.senderUserId = senderUserId; }

    public String getSenderType() { return senderType; }
    public void setSenderType(String senderType) { this.senderType = senderType; }

    public String getSenderName() { return senderName; }
    public void setSenderName(String senderName) { this.senderName = senderName; }

    public String getMessageText() { return messageText; }
    public void setMessageText(String messageText) { this.messageText = messageText; }

    public String getReplyToMessageId() { return replyToMessageId; }
    public void setReplyToMessageId(String replyToMessageId) { this.replyToMessageId = replyToMessageId; }

    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }

    public Instant getDeliveredAt() { return deliveredAt; }
    public void setDeliveredAt(Instant deliveredAt) { this.deliveredAt = deliveredAt; }

    public Boolean getIsReadByHospital() { return isReadByHospital; }
    public void setIsReadByHospital(Boolean isReadByHospital) { this.isReadByHospital = isReadByHospital; }

    public Boolean getIsReadByPatient() { return isReadByPatient; }
    public void setIsReadByPatient(Boolean isReadByPatient) { this.isReadByPatient = isReadByPatient; }

    public Boolean getIsAcknowledged() { return isAcknowledged; }
    public void setIsAcknowledged(Boolean isAcknowledged) { this.isAcknowledged = isAcknowledged; }

    public Instant getAcknowledgedAt() { return acknowledgedAt; }
    public void setAcknowledgedAt(Instant acknowledgedAt) { this.acknowledgedAt = acknowledgedAt; }

    public Instant getReadAt() { return readAt; }
    public void setReadAt(Instant readAt) { this.readAt = readAt; }

    public Instant getCreatedAt() { return createdAt; }
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }
}
