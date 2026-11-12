package com.careerbridge.ai;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "job_match_scores")
public class JobMatchScore {

    @Id
    @Column(name = "id", length = 191, nullable = false)
    private String id;

    @Column(name = "userId", length = 191, nullable = false)
    private String userId;

    @Column(name = "jobId", length = 191, nullable = false)
    private String jobId;

    @Column(name = "matchScore", nullable = false)
    private Integer matchScore;

    @Column(name = "skillOverlapScore", nullable = false)
    private Double skillOverlapScore = 0.0;

    @Column(name = "semanticSimilarity", nullable = false)
    private Double semanticSimilarity = 0.0;

    @Column(name = "matchedSkillsJson", columnDefinition = "TEXT")
    private String matchedSkillsJson;

    @Column(name = "missingSkillsJson", columnDefinition = "TEXT")
    private String missingSkillsJson;

    @Column(name = "reasonsJson", columnDefinition = "TEXT")
    private String reasonsJson;

    @Column(name = "computedAt", nullable = false)
    private Instant computedAt;

    @PrePersist
    public void onCreate() {
        if (this.id == null || this.id.isBlank()) {
            this.id = UUID.randomUUID().toString();
        }
        if (this.skillOverlapScore == null) {
            this.skillOverlapScore = 0.0;
        }
        if (this.semanticSimilarity == null) {
            this.semanticSimilarity = 0.0;
        }
        if (this.computedAt == null) {
            this.computedAt = Instant.now();
        }
    }

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }

    public String getUserId() { return userId; }
    public void setUserId(String userId) { this.userId = userId; }

    public String getJobId() { return jobId; }
    public void setJobId(String jobId) { this.jobId = jobId; }

    public Integer getMatchScore() { return matchScore; }
    public void setMatchScore(Integer matchScore) { this.matchScore = matchScore; }

    public Double getSkillOverlapScore() { return skillOverlapScore; }
    public void setSkillOverlapScore(Double skillOverlapScore) { this.skillOverlapScore = skillOverlapScore; }

    public Double getSemanticSimilarity() { return semanticSimilarity; }
    public void setSemanticSimilarity(Double semanticSimilarity) { this.semanticSimilarity = semanticSimilarity; }

    public String getMatchedSkillsJson() { return matchedSkillsJson; }
    public void setMatchedSkillsJson(String matchedSkillsJson) { this.matchedSkillsJson = matchedSkillsJson; }

    public String getMissingSkillsJson() { return missingSkillsJson; }
    public void setMissingSkillsJson(String missingSkillsJson) { this.missingSkillsJson = missingSkillsJson; }

    public String getReasonsJson() { return reasonsJson; }
    public void setReasonsJson(String reasonsJson) { this.reasonsJson = reasonsJson; }

    public Instant getComputedAt() { return computedAt; }
    public void setComputedAt(Instant computedAt) { this.computedAt = computedAt; }
}

