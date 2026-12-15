package com.careerbridge.schemes;

import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "user_scheme_eligibility_evaluations")
public class UserSchemeEligibilityEvaluation {

    @Id
    @Column(name = "id", length = 64)
    private String id;

    @Column(name = "user_id", length = 191, nullable = false)
    private String userId;

    @Column(name = "scheme_id", length = 64, nullable = false)
    private String schemeId;

    @Column(name = "eligibility_status", length = 64, nullable = false)
    private String eligibilityStatus;

    @Column(name = "match_percent", nullable = false)
    private Integer matchPercent = 0;

    @Lob
    @Column(name = "missing_fields_json", columnDefinition = "LONGTEXT")
    private String missingFieldsJson;

    @Lob
    @Column(name = "matched_criteria_json", columnDefinition = "LONGTEXT")
    private String matchedCriteriaJson;

    @Lob
    @Column(name = "failed_criteria_json", columnDefinition = "LONGTEXT")
    private String failedCriteriaJson;

    @Lob
    @Column(name = "submitted_answers_json", columnDefinition = "LONGTEXT")
    private String submittedAnswersJson;

    @Column(name = "evaluated_at", nullable = false)
    private Instant evaluatedAt;

    @PrePersist
    public void prePersist() {
        if (id == null || id.isBlank()) id = UUID.randomUUID().toString();
        if (evaluatedAt == null) evaluatedAt = Instant.now();
        if (matchPercent == null) matchPercent = 0;
    }

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }

    public String getUserId() { return userId; }
    public void setUserId(String userId) { this.userId = userId; }

    public String getSchemeId() { return schemeId; }
    public void setSchemeId(String schemeId) { this.schemeId = schemeId; }

    public String getEligibilityStatus() { return eligibilityStatus; }
    public void setEligibilityStatus(String eligibilityStatus) { this.eligibilityStatus = eligibilityStatus; }

    public Integer getMatchPercent() { return matchPercent; }
    public void setMatchPercent(Integer matchPercent) { this.matchPercent = matchPercent; }

    public String getMissingFieldsJson() { return missingFieldsJson; }
    public void setMissingFieldsJson(String missingFieldsJson) { this.missingFieldsJson = missingFieldsJson; }

    public String getMatchedCriteriaJson() { return matchedCriteriaJson; }
    public void setMatchedCriteriaJson(String matchedCriteriaJson) { this.matchedCriteriaJson = matchedCriteriaJson; }

    public String getFailedCriteriaJson() { return failedCriteriaJson; }
    public void setFailedCriteriaJson(String failedCriteriaJson) { this.failedCriteriaJson = failedCriteriaJson; }

    public String getSubmittedAnswersJson() { return submittedAnswersJson; }
    public void setSubmittedAnswersJson(String submittedAnswersJson) { this.submittedAnswersJson = submittedAnswersJson; }

    public Instant getEvaluatedAt() { return evaluatedAt; }
    public void setEvaluatedAt(Instant evaluatedAt) { this.evaluatedAt = evaluatedAt; }
}
