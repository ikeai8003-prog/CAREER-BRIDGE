package com.careerbridge.learning;

import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;

/** Result of a Career Mentor skill quiz (graded in code by the AI service). */
@Entity
@Table(name = "skillassessment")
public class SkillAssessment {
    @Id @Column(name = "id", length = 191, nullable = false) private String id;
    @Column(name = "userId", length = 191, nullable = false) private String userId;
    @Column(name = "quizId", length = 191, nullable = false, unique = true) private String quizId;
    @Column(name = "skill", length = 60, nullable = false) private String skill;
    @Column(name = "score", nullable = false) private Integer score;
    @Column(name = "total", nullable = false) private Integer total;
    @Column(name = "level", length = 20, nullable = false) private String level;
    @Column(name = "createdAt", nullable = false, updatable = false) private Instant createdAt;

    @PrePersist
    void onCreate() {
        if (id == null || id.isBlank()) id = UUID.randomUUID().toString();
        createdAt = Instant.now();
    }

    public String getId() { return id; }
    public String getUserId() { return userId; }
    public void setUserId(String v) { userId = v; }
    public String getQuizId() { return quizId; }
    public void setQuizId(String v) { quizId = v; }
    public String getSkill() { return skill; }
    public void setSkill(String v) { skill = v; }
    public Integer getScore() { return score; }
    public void setScore(Integer v) { score = v; }
    public Integer getTotal() { return total; }
    public void setTotal(Integer v) { total = v; }
    public String getLevel() { return level; }
    public void setLevel(String v) { level = v; }
    public Instant getCreatedAt() { return createdAt; }
}
