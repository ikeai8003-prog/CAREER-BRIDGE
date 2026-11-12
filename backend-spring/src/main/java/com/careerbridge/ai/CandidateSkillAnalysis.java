package com.careerbridge.ai;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "candidate_skill_analyses")
public class CandidateSkillAnalysis {

    @Id
    @Column(name = "id", length = 191, nullable = false)
    private String id;

    @Column(name = "userId", length = 191, nullable = false)
    private String userId;

    @Column(name = "resumeDocumentId", length = 191)
    private String resumeDocumentId;

    @Column(name = "extractedSkillsJson", columnDefinition = "TEXT")
    private String extractedSkillsJson;

    @Column(name = "categoriesJson", columnDefinition = "TEXT")
    private String categoriesJson;

    @Column(name = "seniorityHint", length = 128)
    private String seniorityHint;

    @Column(name = "summarySuggestion", columnDefinition = "TEXT")
    private String summarySuggestion;

    @Column(name = "modelVersion", length = 128, nullable = false)
    private String modelVersion = "nlp-skill-extractor-v1";

    @Column(name = "createdAt", nullable = false, updatable = false)
    private Instant createdAt;

    @PrePersist
    public void onCreate() {
        if (this.id == null || this.id.isBlank()) {
            this.id = UUID.randomUUID().toString();
        }
        if (this.modelVersion == null || this.modelVersion.isBlank()) {
            this.modelVersion = "nlp-skill-extractor-v1";
        }
        if (this.createdAt == null) {
            this.createdAt = Instant.now();
        }
    }

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }

    public String getUserId() { return userId; }
    public void setUserId(String userId) { this.userId = userId; }

    public String getResumeDocumentId() { return resumeDocumentId; }
    public void setResumeDocumentId(String resumeDocumentId) { this.resumeDocumentId = resumeDocumentId; }

    public String getExtractedSkillsJson() { return extractedSkillsJson; }
    public void setExtractedSkillsJson(String extractedSkillsJson) { this.extractedSkillsJson = extractedSkillsJson; }

    public String getCategoriesJson() { return categoriesJson; }
    public void setCategoriesJson(String categoriesJson) { this.categoriesJson = categoriesJson; }

    public String getSeniorityHint() { return seniorityHint; }
    public void setSeniorityHint(String seniorityHint) { this.seniorityHint = seniorityHint; }

    public String getSummarySuggestion() { return summarySuggestion; }
    public void setSummarySuggestion(String summarySuggestion) { this.summarySuggestion = summarySuggestion; }

    public String getModelVersion() { return modelVersion; }
    public void setModelVersion(String modelVersion) { this.modelVersion = modelVersion; }

    public Instant getCreatedAt() { return createdAt; }
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }
}

