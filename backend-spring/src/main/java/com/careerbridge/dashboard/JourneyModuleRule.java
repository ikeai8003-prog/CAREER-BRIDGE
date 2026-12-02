package com.careerbridge.dashboard;

import jakarta.persistence.*;

import java.util.UUID;

/** "When <triggerType>=<triggerCode>, allocate <moduleCode>". Types: SITUATION, NEED, CONDITION. */
@Entity
@Table(name = "journey_module_rule", uniqueConstraints =
        @UniqueConstraint(name = "uq_module_rule", columnNames = {"triggerType", "triggerCode", "moduleCode"}))
public class JourneyModuleRule {
    @Id @Column(name = "id", length = 191, nullable = false) private String id;
    @Column(name = "triggerType", length = 32, nullable = false) private String triggerType;
    @Column(name = "triggerCode", length = 64, nullable = false) private String triggerCode;
    @Column(name = "moduleCode", length = 64, nullable = false) private String moduleCode;
    @Column(name = "active", nullable = false) private Boolean active = true;
    @Column(name = "sortOrder", nullable = false) private Integer sortOrder = 0;

    @PrePersist
    void onCreate() { if (id == null || id.isBlank()) id = UUID.randomUUID().toString(); }

    public String getId() { return id; }
    public String getTriggerType() { return triggerType; }
    public void setTriggerType(String v) { triggerType = v; }
    public String getTriggerCode() { return triggerCode; }
    public void setTriggerCode(String v) { triggerCode = v; }
    public String getModuleCode() { return moduleCode; }
    public void setModuleCode(String v) { moduleCode = v; }
    public Boolean getActive() { return active; }
    public void setActive(Boolean v) { active = v; }
    public Integer getSortOrder() { return sortOrder; }
    public void setSortOrder(Integer v) { sortOrder = v; }
}
