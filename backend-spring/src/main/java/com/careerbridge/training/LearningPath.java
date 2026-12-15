package com.careerbridge.training;

import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;

/** A from-scratch learning path she approved (modules taught one by one, ending with a final exam). */
@Entity
@Table(name = "learningpath", indexes = @Index(name = "idx_learningpath_user", columnList = "userId"))
public class LearningPath {
    @Id @Column(length = 191, nullable = false) private String id;
    @Column(length = 191, nullable = false) private String userId;
    @Column(length = 191, nullable = false) private String title;
    @Column(length = 120, nullable = false) private String targetRole;
    @Column(length = 20, nullable = false) private String status = "ACTIVE";
    private Integer finalScore;
    private Integer finalTotal;
    private Instant passedAt;
    @Column(nullable = false, updatable = false) private Instant createdAt;

    @PrePersist void onCreate() { if (id == null) id = UUID.randomUUID().toString(); createdAt = Instant.now(); }

    public String getId() { return id; }
    public String getUserId() { return userId; }
    public void setUserId(String v) { userId = v; }
    public String getTitle() { return title; }
    public void setTitle(String v) { title = v; }
    public String getTargetRole() { return targetRole; }
    public void setTargetRole(String v) { targetRole = v; }
    public String getStatus() { return status; }
    public void setStatus(String v) { status = v; }
    public Integer getFinalScore() { return finalScore; }
    public void setFinalScore(Integer v) { finalScore = v; }
    public Integer getFinalTotal() { return finalTotal; }
    public void setFinalTotal(Integer v) { finalTotal = v; }
    public Instant getPassedAt() { return passedAt; }
    public void setPassedAt(Instant v) { passedAt = v; }
    public Instant getCreatedAt() { return createdAt; }
}
