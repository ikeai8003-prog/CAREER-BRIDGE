package com.careerbridge.badges;

import jakarta.persistence.*;
import java.time.Instant;

/** A signed CareerBridge job-ready badge. The payload is stored exactly as signed. */
@Entity
@Table(name = "passportbadge", indexes = @Index(name = "idx_passportbadge_user", columnList = "userId"))
public class PassportBadge {
    @Id @Column(length = 191, nullable = false) private String id;
    @Column(length = 191, nullable = false) private String userId;
    @Column(columnDefinition = "TEXT", nullable = false) private String payloadJson;
    @Column(length = 128, nullable = false) private String signature;
    @Column(nullable = false) private Instant issuedAt;
    @Column(nullable = false) private Boolean revoked = false;

    public String getId() { return id; }
    public void setId(String v) { id = v; }
    public String getUserId() { return userId; }
    public void setUserId(String v) { userId = v; }
    public String getPayloadJson() { return payloadJson; }
    public void setPayloadJson(String v) { payloadJson = v; }
    public String getSignature() { return signature; }
    public void setSignature(String v) { signature = v; }
    public Instant getIssuedAt() { return issuedAt; }
    public void setIssuedAt(Instant v) { issuedAt = v; }
    public Boolean getRevoked() { return revoked; }
    public void setRevoked(Boolean v) { revoked = v; }
}
