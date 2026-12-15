package com.careerbridge.dashboard;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

/** One feature of the app. Exactly one module per screen, so menus never show the same screen under two names. */
@Entity
@Table(name = "journey_module")
public class JourneyModule {
    @Id @Column(name = "code", length = 64, nullable = false) private String code;
    @Column(name = "label", length = 128, nullable = false) private String label;
    @Column(name = "description", length = 255) private String description;
    @Column(name = "icon", length = 64, nullable = false) private String icon;
    @Column(name = "moduleGroup", length = 64, nullable = false) private String moduleGroup;
    @Column(name = "route", length = 64, nullable = false) private String route;
    /** Support-need code of the dashboard section this module brings with it (optional). */
    @Column(name = "sectionCode", length = 64) private String sectionCode;
    /** Eligibility, kept separate from allocation: e.g. PLACED (verified placement). */
    @Column(name = "requiredCondition", length = 64) private String requiredCondition;
    @Column(name = "active", nullable = false) private Boolean active = true;
    @Column(name = "sortOrder", nullable = false) private Integer sortOrder = 0;

    public String getCode() { return code; }
    public void setCode(String v) { code = v; }
    public String getLabel() { return label; }
    public void setLabel(String v) { label = v; }
    public String getDescription() { return description; }
    public void setDescription(String v) { description = v; }
    public String getIcon() { return icon; }
    public void setIcon(String v) { icon = v; }
    public String getModuleGroup() { return moduleGroup; }
    public void setModuleGroup(String v) { moduleGroup = v; }
    public String getRoute() { return route; }
    public void setRoute(String v) { route = v; }
    public String getSectionCode() { return sectionCode; }
    public void setSectionCode(String v) { sectionCode = v; }
    public String getRequiredCondition() { return requiredCondition; }
    public void setRequiredCondition(String v) { requiredCondition = v; }
    public Boolean getActive() { return active; }
    public void setActive(Boolean v) { active = v; }
    public Integer getSortOrder() { return sortOrder; }
    public void setSortOrder(Integer v) { sortOrder = v; }
}
