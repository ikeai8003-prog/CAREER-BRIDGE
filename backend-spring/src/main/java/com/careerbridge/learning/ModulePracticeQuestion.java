package com.careerbridge.learning;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "module_practice_questions")
public class ModulePracticeQuestion {

    @Id
    @Column(name = "id", length = 191, nullable = false)
    private String id;

    @Column(name = "moduleId", length = 191, nullable = false)
    private String moduleId;

    @Column(name = "questionText", columnDefinition = "TEXT", nullable = false)
    private String questionText;

    @Column(name = "optionsJson", columnDefinition = "TEXT", nullable = false)
    private String optionsJson;

    @Column(name = "correctOptionIndex", nullable = false)
    private Integer correctOptionIndex = 0;

    @Column(name = "explanation", columnDefinition = "TEXT")
    private String explanation;

    @Column(name = "sortOrder", nullable = false)
    private Integer sortOrder = 1;

    @Column(name = "createdAt", nullable = false, updatable = false)
    private Instant createdAt;

    @PrePersist
    public void onCreate() {
        if (this.id == null || this.id.isBlank()) this.id = UUID.randomUUID().toString();
        if (this.correctOptionIndex == null) this.correctOptionIndex = 0;
        if (this.sortOrder == null) this.sortOrder = 1;
        if (this.createdAt == null) this.createdAt = Instant.now();
    }

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }
    public String getModuleId() { return moduleId; }
    public void setModuleId(String moduleId) { this.moduleId = moduleId; }
    public String getQuestionText() { return questionText; }
    public void setQuestionText(String questionText) { this.questionText = questionText; }
    public String getOptionsJson() { return optionsJson; }
    public void setOptionsJson(String optionsJson) { this.optionsJson = optionsJson; }
    public Integer getCorrectOptionIndex() { return correctOptionIndex; }
    public void setCorrectOptionIndex(Integer correctOptionIndex) { this.correctOptionIndex = correctOptionIndex; }
    public String getExplanation() { return explanation; }
    public void setExplanation(String explanation) { this.explanation = explanation; }
    public Integer getSortOrder() { return sortOrder; }
    public void setSortOrder(Integer sortOrder) { this.sortOrder = sortOrder; }
    public Instant getCreatedAt() { return createdAt; }
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }
}
