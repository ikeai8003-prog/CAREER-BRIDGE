package com.careerbridge.recruiters;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "company_job_configurations")
public class CompanyJobConfig {

    @Id
    @Column(name = "id", length = 191, nullable = false)
    private String id;

    @Column(name = "companyId", length = 191, nullable = false)
    private String companyId;

    @Column(name = "configType", length = 32, nullable = false)
    private String configType; // JOB_ROLE | JOB_TITLE

    @Column(name = "name", length = 191, nullable = false)
    private String name;

    @Column(name = "normalizedName", length = 191, nullable = false)
    private String normalizedName;

    @Column(name = "isActive", nullable = false)
    private Boolean isActive = true;

    @Column(name = "source", length = 32, nullable = false)
    private String source = "MANUAL"; // MANUAL | DOCUMENT_UPLOAD

    @Column(name = "sourceDocumentName", length = 255)
    private String sourceDocumentName;

    @Column(name = "createdByUserId", length = 191)
    private String createdByUserId;

    @Column(name = "createdAt", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "updatedAt", nullable = false)
    private Instant updatedAt;

    @PrePersist
    public void onCreate() {
        if (this.id == null || this.id.isBlank()) this.id = UUID.randomUUID().toString();
        if (this.isActive == null) this.isActive = true;
        if (this.source == null || this.source.isBlank()) this.source = "MANUAL";
        if (this.name != null) this.normalizedName = this.name.trim().toLowerCase();
        Instant now = Instant.now();
        if (this.createdAt == null) this.createdAt = now;
        this.updatedAt = now;
    }

    @PreUpdate
    public void onUpdate() {
        if (this.name != null) this.normalizedName = this.name.trim().toLowerCase();
        this.updatedAt = Instant.now();
    }

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }

    public String getCompanyId() { return companyId; }
    public void setCompanyId(String companyId) { this.companyId = companyId; }

    public String getConfigType() { return configType; }
    public void setConfigType(String configType) { this.configType = configType; }

    public String getName() { return name; }
    public void setName(String name) {
        this.name = name != null ? name.trim() : null;
        this.normalizedName = this.name != null ? this.name.toLowerCase() : null;
    }

    public String getNormalizedName() { return normalizedName; }
    public void setNormalizedName(String normalizedName) { this.normalizedName = normalizedName; }

    public Boolean getIsActive() { return isActive; }
    public void setIsActive(Boolean isActive) { this.isActive = isActive; }

    public String getSource() { return source; }
    public void setSource(String source) { this.source = source; }

    public String getSourceDocumentName() { return sourceDocumentName; }
    public void setSourceDocumentName(String sourceDocumentName) { this.sourceDocumentName = sourceDocumentName; }

    public String getCreatedByUserId() { return createdByUserId; }
    public void setCreatedByUserId(String createdByUserId) { this.createdByUserId = createdByUserId; }

    public Instant getCreatedAt() { return createdAt; }
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }

    public Instant getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(Instant updatedAt) { this.updatedAt = updatedAt; }
}
