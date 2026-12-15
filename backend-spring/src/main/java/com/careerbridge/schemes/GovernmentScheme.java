package com.careerbridge.schemes;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;

@Entity
@Table(name = "government_scheme")
public class GovernmentScheme {

    @Id
    @Column(name = "id", length = 64)
    private String id;

    @Column(name = "name", nullable = false)
    private String name;

    @Column(name = "short_name", nullable = false, length = 128)
    private String shortName;

    @Column(name = "ministry", nullable = false)
    private String ministry;

    @Column(name = "category", nullable = false, length = 64)
    private String category;

    @Column(name = "level", nullable = false, length = 32)
    private String level;

    @Column(name = "benefit_amount", nullable = false)
    private String benefitAmount;

    @Column(name = "benefit_type", nullable = false, length = 128)
    private String benefitType;

    @Column(name = "target_audience", columnDefinition = "TEXT")
    private String targetAudience;

    @Column(name = "break_duration_allowed", length = 128)
    private String breakDurationAllowed;

    @Column(name = "age_criteria", length = 128)
    private String ageCriteria;

    @Column(name = "description", columnDefinition = "TEXT")
    private String description;

    @Column(name = "key_benefits_json", columnDefinition = "TEXT")
    private String keyBenefitsJson;

    @Column(name = "eligibility_criteria_json", columnDefinition = "TEXT")
    private String eligibilityCriteriaJson;

    @Column(name = "required_documents_json", columnDefinition = "TEXT")
    private String requiredDocumentsJson;

    @Column(name = "application_steps_json", columnDefinition = "TEXT")
    private String applicationStepsJson;

    @Column(name = "official_url", length = 512)
    private String officialUrl;

    @Column(name = "application_url", length = 512)
    private String applicationUrl;

    @Column(name = "helpline_phone", length = 64)
    private String helplinePhone;

    @Column(name = "tags_json", columnDefinition = "TEXT")
    private String tagsJson;

    @Column(name = "official_source", length = 255)
    private String officialSource;

    @Column(name = "last_verified_date", length = 32)
    private String lastVerifiedDate;

    @Column(name = "is_verified")
    private Boolean isVerified = true;

    @Column(name = "application_available")
    private Boolean applicationAvailable = true;

    @Column(name = "status", length = 32, nullable = false)
    private String status = "ACTIVE";

    @Column(name = "state_name", length = 128)
    private String stateName = "ALL_INDIA";

    @Column(name = "district_name", length = 128)
    private String districtName;

    @Column(name = "valid_from", length = 32)
    private String validFrom;

    @Column(name = "valid_until", length = 32)
    private String validUntil;

    @jakarta.persistence.Lob
    @Column(name = "rules_json", columnDefinition = "LONGTEXT")
    private String rulesJson;

    @jakarta.persistence.Lob
    @Column(name = "questions_json", columnDefinition = "LONGTEXT")
    private String questionsJson;

    @Column(name = "config_version", nullable = false)
    private Integer configVersion = 1;

    @Column(name = "updated_by_admin_id", length = 191)
    private String updatedByAdminId;

    @Column(name = "created_at", insertable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "updated_at", insertable = false, updatable = false)
    private Instant updatedAt;

    public GovernmentScheme() {}

    // Getters and Setters
    public String getId() { return id; }
    public void setId(String id) { this.id = id; }

    public String getName() { return name; }
    public void setName(String name) { this.name = name; }

    public String getShortName() { return shortName; }
    public void setShortName(String shortName) { this.shortName = shortName; }

    public String getMinistry() { return ministry; }
    public void setMinistry(String ministry) { this.ministry = ministry; }

    public String getCategory() { return category; }
    public void setCategory(String category) { this.category = category; }

    public String getLevel() { return level; }
    public void setLevel(String level) { this.level = level; }

    public String getBenefitAmount() { return benefitAmount; }
    public void setBenefitAmount(String benefitAmount) { this.benefitAmount = benefitAmount; }

    public String getBenefitType() { return benefitType; }
    public void setBenefitType(String benefitType) { this.benefitType = benefitType; }

    public String getTargetAudience() { return targetAudience; }
    public void setTargetAudience(String targetAudience) { this.targetAudience = targetAudience; }

    public String getBreakDurationAllowed() { return breakDurationAllowed; }
    public void setBreakDurationAllowed(String breakDurationAllowed) { this.breakDurationAllowed = breakDurationAllowed; }

    public String getAgeCriteria() { return ageCriteria; }
    public void setAgeCriteria(String ageCriteria) { this.ageCriteria = ageCriteria; }

    public String getDescription() { return description; }
    public void setDescription(String description) { this.description = description; }

    public String getKeyBenefitsJson() { return keyBenefitsJson; }
    public void setKeyBenefitsJson(String keyBenefitsJson) { this.keyBenefitsJson = keyBenefitsJson; }

    public String getEligibilityCriteriaJson() { return eligibilityCriteriaJson; }
    public void setEligibilityCriteriaJson(String eligibilityCriteriaJson) { this.eligibilityCriteriaJson = eligibilityCriteriaJson; }

    public String getRequiredDocumentsJson() { return requiredDocumentsJson; }
    public void setRequiredDocumentsJson(String requiredDocumentsJson) { this.requiredDocumentsJson = requiredDocumentsJson; }

    public String getApplicationStepsJson() { return applicationStepsJson; }
    public void setApplicationStepsJson(String applicationStepsJson) { this.applicationStepsJson = applicationStepsJson; }

    public String getOfficialUrl() { return officialUrl; }
    public void setOfficialUrl(String officialUrl) { this.officialUrl = officialUrl; }

    public String getApplicationUrl() { return applicationUrl; }
    public void setApplicationUrl(String applicationUrl) { this.applicationUrl = applicationUrl; }

    public String getHelplinePhone() { return helplinePhone; }
    public void setHelplinePhone(String helplinePhone) { this.helplinePhone = helplinePhone; }

    public String getTagsJson() { return tagsJson; }
    public void setTagsJson(String tagsJson) { this.tagsJson = tagsJson; }

    public String getOfficialSource() { return officialSource; }
    public void setOfficialSource(String officialSource) { this.officialSource = officialSource; }

    public String getLastVerifiedDate() { return lastVerifiedDate; }
    public void setLastVerifiedDate(String lastVerifiedDate) { this.lastVerifiedDate = lastVerifiedDate; }

    public Boolean getIsVerified() { return isVerified; }
    public void setIsVerified(Boolean isVerified) { this.isVerified = isVerified; }

    public Boolean getApplicationAvailable() { return applicationAvailable; }
    public void setApplicationAvailable(Boolean applicationAvailable) { this.applicationAvailable = applicationAvailable; }

    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }

    public String getStateName() { return stateName; }
    public void setStateName(String stateName) { this.stateName = stateName; }

    public String getDistrictName() { return districtName; }
    public void setDistrictName(String districtName) { this.districtName = districtName; }

    public String getValidFrom() { return validFrom; }
    public void setValidFrom(String validFrom) { this.validFrom = validFrom; }

    public String getValidUntil() { return validUntil; }
    public void setValidUntil(String validUntil) { this.validUntil = validUntil; }

    public String getRulesJson() { return rulesJson; }
    public void setRulesJson(String rulesJson) { this.rulesJson = rulesJson; }

    public String getQuestionsJson() { return questionsJson; }
    public void setQuestionsJson(String questionsJson) { this.questionsJson = questionsJson; }

    public Integer getConfigVersion() { return configVersion; }
    public void setConfigVersion(Integer configVersion) { this.configVersion = configVersion; }

    public String getUpdatedByAdminId() { return updatedByAdminId; }
    public void setUpdatedByAdminId(String updatedByAdminId) { this.updatedByAdminId = updatedByAdminId; }

    public Instant getCreatedAt() { return createdAt; }
    public Instant getUpdatedAt() { return updatedAt; }
}
