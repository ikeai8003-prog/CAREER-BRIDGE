package com.careerbridge.wellness;

import jakarta.persistence.*;
import java.time.Instant;

/** Water goal she or her clinician set. There is no universal default target. */
@Entity
@Table(name = "wellnessgoal")
public class WellnessGoal {
    @Id @Column(length = 191, nullable = false) private String userId;
    private Integer hydrationTargetMl;
    @Column(length = 30) private String targetSource;
    @Column(nullable = false) private Instant updatedAt = Instant.now();

    @PreUpdate @PrePersist void touch() { updatedAt = Instant.now(); }

    public String getUserId() { return userId; }
    public void setUserId(String v) { userId = v; }
    public Integer getHydrationTargetMl() { return hydrationTargetMl; }
    public void setHydrationTargetMl(Integer v) { hydrationTargetMl = v; }
    public String getTargetSource() { return targetSource; }
    public void setTargetSource(String v) { targetSource = v; }
}
