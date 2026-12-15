package com.careerbridge.training;

import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "learningmodule", indexes = @Index(name = "idx_learningmodule_path", columnList = "pathId,position"))
public class LearningModule {
    @Id @Column(length = 191, nullable = false) private String id;
    @Column(length = 191, nullable = false) private String pathId;
    @Column(nullable = false) private Integer position;
    @Column(length = 191, nullable = false) private String title;
    @Column(columnDefinition = "TEXT", nullable = false) private String objectivesJson;
    @Column(columnDefinition = "TEXT") private String lessonJson;
    @Column(length = 20, nullable = false) private String status = "LOCKED";
    private Integer bestScore;
    private Integer bestTotal;
    private Instant completedAt;

    @PrePersist void onCreate() { if (id == null) id = UUID.randomUUID().toString(); }

    public String getId() { return id; }
    public String getPathId() { return pathId; }
    public void setPathId(String v) { pathId = v; }
    public Integer getPosition() { return position; }
    public void setPosition(Integer v) { position = v; }
    public String getTitle() { return title; }
    public void setTitle(String v) { title = v; }
    public String getObjectivesJson() { return objectivesJson; }
    public void setObjectivesJson(String v) { objectivesJson = v; }
    public String getLessonJson() { return lessonJson; }
    public void setLessonJson(String v) { lessonJson = v; }
    public String getStatus() { return status; }
    public void setStatus(String v) { status = v; }
    public Integer getBestScore() { return bestScore; }
    public void setBestScore(Integer v) { bestScore = v; }
    public Integer getBestTotal() { return bestTotal; }
    public void setBestTotal(Integer v) { bestTotal = v; }
    public Instant getCompletedAt() { return completedAt; }
    public void setCompletedAt(Instant v) { completedAt = v; }
}
