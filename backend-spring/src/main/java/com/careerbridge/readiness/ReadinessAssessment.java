package com.careerbridge.readiness;

import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;

/** One timed job-readiness assessment. The paper (with answer key and rubrics) stays here and is never sent before grading. */
@Entity
@Table(name = "readinessassessment", indexes = @Index(name = "idx_readiness_user", columnList = "userId,createdAt"))
public class ReadinessAssessment {
    @Id @Column(length = 191, nullable = false) private String id;
    @Column(length = 191, nullable = false) private String userId;
    @Column(length = 120, nullable = false) private String targetRole;
    @Column(length = 40, nullable = false) private String level;
    @Column(columnDefinition = "TEXT", nullable = false) private String paperJson;
    @Column(columnDefinition = "TEXT") private String answersJson;   // autosaved while she writes
    @Column(columnDefinition = "TEXT") private String resultJson;
    private Integer score;                                           // 0-100
    @Column(length = 20) private String band;                        // READY | ALMOST_READY | BUILDING | STARTING
    @Column(nullable = false) private Integer tabSwitches = 0;       // information only, never lowers the score
    @Column(length = 12, nullable = false) private String mode = "PRACTICE";
    @Column(columnDefinition = "TEXT") private String eventsJson;    // [{type, at, durationMs}]
    @Column(nullable = false) private Integer violations = 0;        // counted events only, see ExamRules
    private Integer integrity;                                       // 0-100, null in PRACTICE; separate from the score
    @Column(length = 12) private String endReason;                   // SUBMITTED | TIME_UP | VIOLATIONS
    @Column(nullable = false, updatable = false) private Instant createdAt;
    @Column(nullable = false) private Instant deadlineAt;
    private Instant submittedAt;

    @PrePersist void onCreate() { if (id == null) id = UUID.randomUUID().toString(); if (createdAt == null) createdAt = Instant.now(); }

    public String getId() { return id; }
    public String getUserId() { return userId; }
    public void setUserId(String v) { userId = v; }
    public String getTargetRole() { return targetRole; }
    public void setTargetRole(String v) { targetRole = v; }
    public String getLevel() { return level; }
    public void setLevel(String v) { level = v; }
    public String getPaperJson() { return paperJson; }
    public void setPaperJson(String v) { paperJson = v; }
    public String getAnswersJson() { return answersJson; }
    public void setAnswersJson(String v) { answersJson = v; }
    public String getResultJson() { return resultJson; }
    public void setResultJson(String v) { resultJson = v; }
    public Integer getScore() { return score; }
    public void setScore(Integer v) { score = v; }
    public String getBand() { return band; }
    public void setBand(String v) { band = v; }
    public Integer getTabSwitches() { return tabSwitches; }
    public void setTabSwitches(Integer v) { tabSwitches = v; }
    public String getMode() { return mode; }
    public void setMode(String v) { mode = v; }
    public String getEventsJson() { return eventsJson; }
    public void setEventsJson(String v) { eventsJson = v; }
    public Integer getViolations() { return violations; }
    public void setViolations(Integer v) { violations = v; }
    public Integer getIntegrity() { return integrity; }
    public void setIntegrity(Integer v) { integrity = v; }
    public String getEndReason() { return endReason; }
    public void setEndReason(String v) { endReason = v; }
    public Instant getCreatedAt() { return createdAt; }
    public Instant getDeadlineAt() { return deadlineAt; }
    public void setDeadlineAt(Instant v) { deadlineAt = v; }
    public Instant getSubmittedAt() { return submittedAt; }
    public void setSubmittedAt(Instant v) { submittedAt = v; }
}
