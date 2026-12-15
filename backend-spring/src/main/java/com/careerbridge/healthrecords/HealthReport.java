package com.careerbridge.healthrecords;

import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;

/** A user-approved, AI-extracted medical report (structured data only; the original file is never stored). */
@Entity
@Table(name = "healthreport")
public class HealthReport {
    @Id @Column(name = "id", length = 191, nullable = false) private String id;
    @Column(name = "userId", length = 191, nullable = false) private String userId;
    @Column(name = "title", length = 191, nullable = false) private String title;
    @Column(name = "reportDate", length = 10) private String reportDate;
    @Column(name = "labName", length = 191) private String labName;
    @Column(name = "source", length = 20) private String source;
    @Lob @Column(name = "testsJson", columnDefinition = "TEXT", nullable = false) private String testsJson;
    @Lob @Column(name = "summary", columnDefinition = "TEXT") private String summary;
    @Lob @Column(name = "advice", columnDefinition = "TEXT") private String advice;
    @Column(name = "abnormalCount", nullable = false) private Integer abnormalCount = 0;
    @Column(name = "createdAt", nullable = false, updatable = false) private Instant createdAt;

    @PrePersist
    void onCreate() {
        if (id == null || id.isBlank()) id = UUID.randomUUID().toString();
        if (abnormalCount == null) abnormalCount = 0;
        createdAt = Instant.now();
    }

    public String getId() { return id; }
    public String getUserId() { return userId; }
    public void setUserId(String v) { userId = v; }
    public String getTitle() { return title; }
    public void setTitle(String v) { title = v; }
    public String getReportDate() { return reportDate; }
    public void setReportDate(String v) { reportDate = v; }
    public String getLabName() { return labName; }
    public void setLabName(String v) { labName = v; }
    public String getSource() { return source; }
    public void setSource(String v) { source = v; }
    public String getTestsJson() { return testsJson; }
    public void setTestsJson(String v) { testsJson = v; }
    public String getSummary() { return summary; }
    public void setSummary(String v) { summary = v; }
    public String getAdvice() { return advice; }
    public void setAdvice(String v) { advice = v; }
    public Integer getAbnormalCount() { return abnormalCount; }
    public void setAbnormalCount(Integer v) { abnormalCount = v; }
    public Instant getCreatedAt() { return createdAt; }
}
