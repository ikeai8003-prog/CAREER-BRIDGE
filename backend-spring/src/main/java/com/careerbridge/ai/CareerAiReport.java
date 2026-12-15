package com.careerbridge.ai;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "career_ai_reports")
public class CareerAiReport {

    @Id
    @Column(name = "id", length = 191, nullable = false)
    private String id;

    @Column(name = "user_id", length = 191, nullable = false)
    private String userId;

    @Column(name = "resume_document_id", length = 191)
    private String resumeDocumentId;

    @Column(name = "status", length = 32, nullable = false)
    private String status = "COMPLETED";

    @Column(name = "model_name", length = 128, nullable = false)
    private String modelName = "openai/gpt-oss-120b";

    @Column(name = "schema_version", length = 64, nullable = false)
    private String schemaVersion = "langgraph-groq-v1";

    @Column(name = "file_type", length = 32)
    private String fileType;

    @Column(name = "used_ocr", nullable = false)
    private Boolean usedOcr = false;

    @Column(name = "report_json", nullable = false, columnDefinition = "LONGTEXT")
    private String reportJson;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    @PrePersist
    public void onCreate() {
        if (this.id == null || this.id.isBlank()) {
            this.id = UUID.randomUUID().toString();
        }
        if (this.status == null || this.status.isBlank()) {
            this.status = "COMPLETED";
        }
        if (this.modelName == null || this.modelName.isBlank()) {
            this.modelName = "openai/gpt-oss-120b";
        }
        if (this.schemaVersion == null || this.schemaVersion.isBlank()) {
            this.schemaVersion = "langgraph-groq-v1";
        }
        if (this.usedOcr == null) {
            this.usedOcr = false;
        }
        Instant now = Instant.now();
        if (this.createdAt == null) {
            this.createdAt = now;
        }
        this.updatedAt = now;
    }

    @PreUpdate
    public void onUpdate() {
        this.updatedAt = Instant.now();
    }

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }

    public String getUserId() { return userId; }
    public void setUserId(String userId) { this.userId = userId; }

    public String getResumeDocumentId() { return resumeDocumentId; }
    public void setResumeDocumentId(String resumeDocumentId) { this.resumeDocumentId = resumeDocumentId; }

    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }

    public String getModelName() { return modelName; }
    public void setModelName(String modelName) { this.modelName = modelName; }

    public String getSchemaVersion() { return schemaVersion; }
    public void setSchemaVersion(String schemaVersion) { this.schemaVersion = schemaVersion; }

    public String getFileType() { return fileType; }
    public void setFileType(String fileType) { this.fileType = fileType; }

    public Boolean getUsedOcr() { return usedOcr; }
    public void setUsedOcr(Boolean usedOcr) { this.usedOcr = usedOcr; }

    public String getReportJson() { return reportJson; }
    public void setReportJson(String reportJson) { this.reportJson = reportJson; }

    public Instant getCreatedAt() { return createdAt; }
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }

    public Instant getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(Instant updatedAt) { this.updatedAt = updatedAt; }
}
