package com.careerbridge.training;

import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;

/** One quiz or final-exam attempt. The answer key stays here (server side) and is never sent before grading. */
@Entity
@Table(name = "examattempt", indexes = @Index(name = "idx_examattempt_user", columnList = "userId,pathId"))
public class ExamAttempt {
    @Id @Column(length = 191, nullable = false) private String id;
    @Column(length = 191, nullable = false) private String userId;
    @Column(length = 191, nullable = false) private String pathId;
    @Column(length = 191) private String moduleId;          // null = final exam
    @Column(length = 10, nullable = false) private String kind; // QUIZ | FINAL
    @Column(columnDefinition = "TEXT", nullable = false) private String questionsJson;
    @Column(length = 40, nullable = false) private String source;
    private Integer score;
    @Column(nullable = false) private Integer total;
    private Boolean passed;
    @Column(nullable = false, updatable = false) private Instant createdAt;
    private Instant submittedAt;

    @PrePersist void onCreate() { if (id == null) id = UUID.randomUUID().toString(); createdAt = Instant.now(); }

    public String getId() { return id; }
    public String getUserId() { return userId; }
    public void setUserId(String v) { userId = v; }
    public String getPathId() { return pathId; }
    public void setPathId(String v) { pathId = v; }
    public String getModuleId() { return moduleId; }
    public void setModuleId(String v) { moduleId = v; }
    public String getKind() { return kind; }
    public void setKind(String v) { kind = v; }
    public String getQuestionsJson() { return questionsJson; }
    public void setQuestionsJson(String v) { questionsJson = v; }
    public String getSource() { return source; }
    public void setSource(String v) { source = v; }
    public Integer getScore() { return score; }
    public void setScore(Integer v) { score = v; }
    public Integer getTotal() { return total; }
    public void setTotal(Integer v) { total = v; }
    public Boolean getPassed() { return passed; }
    public void setPassed(Boolean v) { passed = v; }
    public Instant getCreatedAt() { return createdAt; }
    public Instant getSubmittedAt() { return submittedAt; }
    public void setSubmittedAt(Instant v) { submittedAt = v; }
}
