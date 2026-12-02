package com.careerbridge.billing;

import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;

/**
 * Commission ledger entry for a partner (hospital) event, e.g. a confirmed booking.
 * Women are never charged by CareerBridge; the partner owes the commission.
 */
@Entity
@Table(name = "billableevent", uniqueConstraints = @UniqueConstraint(name = "uq_billable_event_ref", columnNames = {"eventType", "referenceId"}))
public class BillableEvent {
    @Id @Column(name = "id", length = 191, nullable = false) private String id;
    @Column(name = "partnerType", length = 20, nullable = false) private String partnerType;
    @Column(name = "partnerId", length = 191, nullable = false) private String partnerId;
    @Column(name = "partnerName", length = 191) private String partnerName;
    @Column(name = "eventType", length = 40, nullable = false) private String eventType;
    @Column(name = "referenceId", length = 191, nullable = false) private String referenceId;
    @Column(name = "userId", length = 191) private String userId;
    @Column(name = "grossFee") private Double grossFee;
    @Column(name = "userDiscountPct", nullable = false) private Double userDiscountPct;
    @Column(name = "userSaving") private Double userSaving;
    @Column(name = "commissionPct", nullable = false) private Double commissionPct;
    @Column(name = "commissionAmount", nullable = false) private Double commissionAmount;
    @Column(name = "currency", length = 3, nullable = false) private String currency = "INR";
    @Column(name = "status", length = 20, nullable = false) private String status = "ACCRUED";
    @Column(name = "createdAt", nullable = false, updatable = false) private Instant createdAt;

    @PrePersist
    void onCreate() {
        if (id == null || id.isBlank()) id = UUID.randomUUID().toString();
        createdAt = Instant.now();
    }

    public String getId() { return id; }
    public String getPartnerType() { return partnerType; }
    public void setPartnerType(String v) { partnerType = v; }
    public String getPartnerId() { return partnerId; }
    public void setPartnerId(String v) { partnerId = v; }
    public String getPartnerName() { return partnerName; }
    public void setPartnerName(String v) { partnerName = v; }
    public String getEventType() { return eventType; }
    public void setEventType(String v) { eventType = v; }
    public String getReferenceId() { return referenceId; }
    public void setReferenceId(String v) { referenceId = v; }
    public String getUserId() { return userId; }
    public void setUserId(String v) { userId = v; }
    public Double getGrossFee() { return grossFee; }
    public void setGrossFee(Double v) { grossFee = v; }
    public Double getUserDiscountPct() { return userDiscountPct; }
    public void setUserDiscountPct(Double v) { userDiscountPct = v; }
    public Double getUserSaving() { return userSaving; }
    public void setUserSaving(Double v) { userSaving = v; }
    public Double getCommissionPct() { return commissionPct; }
    public void setCommissionPct(Double v) { commissionPct = v; }
    public Double getCommissionAmount() { return commissionAmount; }
    public void setCommissionAmount(Double v) { commissionAmount = v; }
    public String getCurrency() { return currency; }
    public String getStatus() { return status; }
    public void setStatus(String v) { status = v; }
    public Instant getCreatedAt() { return createdAt; }
}
