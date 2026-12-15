package com.careerbridge.learning;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "youtube_api_quota_logs")
public class YouTubeApiQuotaLog {

    @Id
    @Column(name = "id", length = 191, nullable = false)
    private String id;

    @Column(name = "usageDate", length = 32, nullable = false)
    private String usageDate;

    @Column(name = "endpointName", length = 64, nullable = false)
    private String endpointName;

    @Column(name = "quotaCost", nullable = false)
    private Integer quotaCost = 1;

    @Column(name = "externalVideoId", length = 64)
    private String externalVideoId;

    @Column(name = "success", nullable = false)
    private Boolean success = true;

    @Column(name = "errorReason", columnDefinition = "TEXT")
    private String errorReason;

    @Column(name = "createdAt", nullable = false, updatable = false)
    private Instant createdAt;

    @PrePersist
    public void onCreate() {
        if (this.id == null || this.id.isBlank()) this.id = UUID.randomUUID().toString();
        if (this.quotaCost == null) this.quotaCost = 1;
        if (this.success == null) this.success = true;
        if (this.createdAt == null) this.createdAt = Instant.now();
    }

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }
    public String getUsageDate() { return usageDate; }
    public void setUsageDate(String usageDate) { this.usageDate = usageDate; }
    public String getEndpointName() { return endpointName; }
    public void setEndpointName(String endpointName) { this.endpointName = endpointName; }
    public Integer getQuotaCost() { return quotaCost; }
    public void setQuotaCost(Integer quotaCost) { this.quotaCost = quotaCost; }
    public String getExternalVideoId() { return externalVideoId; }
    public void setExternalVideoId(String externalVideoId) { this.externalVideoId = externalVideoId; }
    public Boolean getSuccess() { return success; }
    public void setSuccess(Boolean success) { this.success = success; }
    public String getErrorReason() { return errorReason; }
    public void setErrorReason(String errorReason) { this.errorReason = errorReason; }
    public Instant getCreatedAt() { return createdAt; }
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }
}
