package com.careerbridge.ai;

import jakarta.persistence.*;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "career_interview_sessions")
public class CareerInterviewSession {

    @Id
    @Column(name = "id", nullable = false, length = 191)
    private String id;

    @Column(name = "user_id", nullable = false, length = 191)
    private String userId;

    @Column(name = "target_role", nullable = false, length = 200)
    private String targetRole;

    @Column(name = "status", nullable = false, length = 32)
    private String status = "IN_PROGRESS";

    @Column(name = "current_question_index", nullable = false)
    private Integer currentQuestionIndex = 1;

    @Column(name = "max_questions", nullable = false)
    private Integer maxQuestions = 5;

    @Lob
    @Column(name = "transcript_json", nullable = false, columnDefinition = "LONGTEXT")
    private String transcriptJson = "[]";

    @Lob
    @Column(name = "evaluation_json", columnDefinition = "LONGTEXT")
    private String evaluationJson;

    @Column(name = "overall_score")
    private Integer overallScore;

    @Column(name = "share_with_hr_consent", nullable = false)
    private Boolean shareWithHrConsent = false;

    @Column(name = "consent_updated_at")
    private Instant consentUpdatedAt;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    @PrePersist
    public void prePersist() {
        Instant now = Instant.now();
        if (id == null || id.isBlank()) id = UUID.randomUUID().toString();
        if (createdAt == null) createdAt = now;
        updatedAt = now;
        if (status == null || status.isBlank()) status = "IN_PROGRESS";
        if (currentQuestionIndex == null) currentQuestionIndex = 1;
        if (maxQuestions == null) maxQuestions = 5;
        if (transcriptJson == null || transcriptJson.isBlank()) transcriptJson = "[]";
        if (shareWithHrConsent == null) shareWithHrConsent = false;
    }

    @PreUpdate
    public void preUpdate() {
        updatedAt = Instant.now();
    }

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }

    public String getUserId() { return userId; }
    public void setUserId(String userId) { this.userId = userId; }

    public String getTargetRole() { return targetRole; }
    public void setTargetRole(String targetRole) { this.targetRole = targetRole; }

    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }

    public Integer getCurrentQuestionIndex() { return currentQuestionIndex; }
    public void setCurrentQuestionIndex(Integer currentQuestionIndex) { this.currentQuestionIndex = currentQuestionIndex; }

    public Integer getMaxQuestions() { return maxQuestions; }
    public void setMaxQuestions(Integer maxQuestions) { this.maxQuestions = maxQuestions; }

    public String getTranscriptJson() { return transcriptJson; }
    public void setTranscriptJson(String transcriptJson) { this.transcriptJson = transcriptJson; }

    public String getEvaluationJson() { return evaluationJson; }
    public void setEvaluationJson(String evaluationJson) { this.evaluationJson = evaluationJson; }

    public Integer getOverallScore() { return overallScore; }
    public void setOverallScore(Integer overallScore) { this.overallScore = overallScore; }

    public Boolean getShareWithHrConsent() { return shareWithHrConsent; }
    public void setShareWithHrConsent(Boolean shareWithHrConsent) { this.shareWithHrConsent = shareWithHrConsent; }

    public Instant getConsentUpdatedAt() { return consentUpdatedAt; }
    public void setConsentUpdatedAt(Instant consentUpdatedAt) { this.consentUpdatedAt = consentUpdatedAt; }

    public Instant getCreatedAt() { return createdAt; }
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }

    public Instant getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(Instant updatedAt) { this.updatedAt = updatedAt; }
}
