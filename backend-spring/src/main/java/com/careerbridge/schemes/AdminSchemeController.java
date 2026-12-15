package com.careerbridge.schemes;

import com.careerbridge.admin.AuditService;
import com.careerbridge.common.JsonUtils;
import com.careerbridge.config.ApiException;
import com.careerbridge.learning.LearningUrlValidator;
import com.careerbridge.security.AuthenticatedUser;
import com.careerbridge.security.SecurityUtils;
import org.springframework.http.HttpStatus;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.util.*;

@RestController
@RequestMapping("/api/admin/schemes")
public class AdminSchemeController {

    private static final Set<String> VALID_SCHEME_STATUSES = Set.of("ACTIVE", "INACTIVE", "DRAFT");

    private final GovernmentSchemeRepository schemeRepository;
    private final SchemeAuditLogRepository schemeAuditLogRepository;
    private final SchemeEligibilityService eligibilityService;
    private final AuditService auditService;
    private final JsonUtils jsonUtils;

    public AdminSchemeController(
            GovernmentSchemeRepository schemeRepository,
            SchemeAuditLogRepository schemeAuditLogRepository,
            SchemeEligibilityService eligibilityService,
            AuditService auditService,
            JsonUtils jsonUtils
    ) {
        this.schemeRepository = schemeRepository;
        this.schemeAuditLogRepository = schemeAuditLogRepository;
        this.eligibilityService = eligibilityService;
        this.auditService = auditService;
        this.jsonUtils = jsonUtils;
    }

    @GetMapping
    public Map<String, Object> listAllSchemesAdmin() {
        eligibilityService.ensureSeeded(SchemeController.DEFAULT_CATALOG_SNAPSHOT);
        List<Map<String, Object>> schemes = schemeRepository.findAll().stream()
                .map(eligibilityService::toSchemeMap)
                .toList();
        return Map.of("schemes", schemes, "total", schemes.size());
    }

    @PostMapping
    @Transactional
    public Map<String, Object> createScheme(@RequestBody Map<String, Object> body) {
        AuthenticatedUser admin = SecurityUtils.requireCurrentUser();
        String name = reqStr(body.get("name"), "Scheme name");
        String shortName = firstNonBlank(str(body.get("shortName")), name.length() > 40 ? name.substring(0, 40) : name);
        String ministry = firstNonBlank(str(body.get("ministry")), "Government / Partner Authority");
        String category = firstNonBlank(str(body.get("category")), "RESKILLING").toUpperCase(Locale.ROOT);
        String level = firstNonBlank(str(body.get("level")), "CENTRAL").toUpperCase(Locale.ROOT);
        String benefitAmount = firstNonBlank(str(body.get("benefitAmount")), "Direct Grant / Support");
        String benefitType = firstNonBlank(str(body.get("benefitType")), "Financial & Upskilling Support");
        String status = normalizeStatus(firstNonBlank(str(body.get("status")), "ACTIVE"));

        String officialUrl = optionalSafeUrl(body.get("officialUrl"), "Official URL");
        String applicationUrl = optionalSafeUrl(body.get("applicationUrl"), "Application URL");

        GovernmentScheme scheme = new GovernmentScheme();
        String customId = str(body.get("id"));
        scheme.setId(!customId.isBlank() ? customId : "scheme-" + UUID.randomUUID().toString().substring(0, 8));
        scheme.setName(name);
        scheme.setShortName(shortName);
        scheme.setMinistry(ministry);
        scheme.setCategory(category);
        scheme.setLevel(level);
        scheme.setBenefitAmount(benefitAmount);
        scheme.setBenefitType(benefitType);
        scheme.setTargetAudience(firstNonBlank(str(body.get("targetAudience")), "Women Professionals"));
        scheme.setBreakDurationAllowed(firstNonBlank(str(body.get("breakDurationAllowed")), "Any career break"));
        scheme.setAgeCriteria(firstNonBlank(str(body.get("ageCriteria")), "All working ages"));
        scheme.setDescription(firstNonBlank(str(body.get("description")), name));
        scheme.setKeyBenefitsJson(toListJson(body.get("keyBenefits")));
        scheme.setEligibilityCriteriaJson(toListJson(body.get("eligibilityCriteria")));
        scheme.setRequiredDocumentsJson(toListJson(body.get("requiredDocuments")));
        scheme.setApplicationStepsJson(toListJson(body.get("applicationSteps")));
        scheme.setOfficialUrl(officialUrl);
        scheme.setApplicationUrl(applicationUrl);
        scheme.setHelplinePhone(emptyToNull(str(body.get("helplinePhone"))));
        scheme.setTagsJson(toListJson(body.get("tags")));
        scheme.setOfficialSource(firstNonBlank(str(body.get("officialSource")), ministry));
        scheme.setLastVerifiedDate(java.time.LocalDate.now().toString());
        scheme.setIsVerified(body.get("isVerified") == null || Boolean.TRUE.equals(body.get("isVerified")));
        scheme.setApplicationAvailable(applicationUrl != null);
        scheme.setStatus(status);
        scheme.setStateName(firstNonBlank(str(body.get("stateName")), "ALL_INDIA"));
        scheme.setDistrictName(emptyToNull(str(body.get("districtName"))));
        scheme.setValidFrom(emptyToNull(str(body.get("validFrom"))));
        scheme.setValidUntil(emptyToNull(str(body.get("validUntil"))));
        scheme.setRulesJson(jsonUtils.toJson(body.get("rules") instanceof Map<?, ?> m ? m : Map.of()));
        scheme.setQuestionsJson(jsonUtils.toJson(body.get("questions") instanceof List<?> l ? l : List.of()));
        scheme.setConfigVersion(1);
        scheme.setUpdatedByAdminId(admin.getId());

        scheme = schemeRepository.save(scheme);
        recordAudit(scheme, admin.getId(), "CREATED", "Created government scheme (" + status + ")");
        return Map.of("message", "Government scheme created.", "scheme", eligibilityService.toSchemeMap(scheme));
    }

    @PutMapping("/{id}")
    @Transactional
    public Map<String, Object> updateScheme(@PathVariable String id, @RequestBody Map<String, Object> body) {
        AuthenticatedUser admin = SecurityUtils.requireCurrentUser();
        eligibilityService.ensureSeeded(SchemeController.DEFAULT_CATALOG_SNAPSHOT);
        GovernmentScheme scheme = schemeRepository.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Government scheme not found."));

        if (!str(body.get("name")).isBlank()) scheme.setName(str(body.get("name")));
        if (!str(body.get("shortName")).isBlank()) scheme.setShortName(str(body.get("shortName")));
        if (!str(body.get("ministry")).isBlank()) scheme.setMinistry(str(body.get("ministry")));
        if (!str(body.get("category")).isBlank()) scheme.setCategory(str(body.get("category")).toUpperCase(Locale.ROOT));
        if (!str(body.get("level")).isBlank()) scheme.setLevel(str(body.get("level")).toUpperCase(Locale.ROOT));
        if (!str(body.get("benefitAmount")).isBlank()) scheme.setBenefitAmount(str(body.get("benefitAmount")));
        if (!str(body.get("benefitType")).isBlank()) scheme.setBenefitType(str(body.get("benefitType")));
        if (body.containsKey("targetAudience")) scheme.setTargetAudience(str(body.get("targetAudience")));
        if (body.containsKey("breakDurationAllowed")) scheme.setBreakDurationAllowed(str(body.get("breakDurationAllowed")));
        if (body.containsKey("ageCriteria")) scheme.setAgeCriteria(str(body.get("ageCriteria")));
        if (body.containsKey("description")) scheme.setDescription(str(body.get("description")));
        if (body.containsKey("keyBenefits")) scheme.setKeyBenefitsJson(toListJson(body.get("keyBenefits")));
        if (body.containsKey("eligibilityCriteria")) scheme.setEligibilityCriteriaJson(toListJson(body.get("eligibilityCriteria")));
        if (body.containsKey("requiredDocuments")) scheme.setRequiredDocumentsJson(toListJson(body.get("requiredDocuments")));
        if (body.containsKey("applicationSteps")) scheme.setApplicationStepsJson(toListJson(body.get("applicationSteps")));
        if (body.containsKey("officialUrl")) scheme.setOfficialUrl(optionalSafeUrl(body.get("officialUrl"), "Official URL"));
        if (body.containsKey("applicationUrl")) {
            String url = optionalSafeUrl(body.get("applicationUrl"), "Application URL");
            scheme.setApplicationUrl(url);
            scheme.setApplicationAvailable(url != null);
        }
        if (body.containsKey("helplinePhone")) scheme.setHelplinePhone(emptyToNull(str(body.get("helplinePhone"))));
        if (body.containsKey("status")) scheme.setStatus(normalizeStatus(str(body.get("status"))));
        if (body.containsKey("stateName")) scheme.setStateName(firstNonBlank(str(body.get("stateName")), "ALL_INDIA"));
        if (body.containsKey("districtName")) scheme.setDistrictName(emptyToNull(str(body.get("districtName"))));
        if (body.containsKey("validFrom")) scheme.setValidFrom(emptyToNull(str(body.get("validFrom"))));
        if (body.containsKey("validUntil")) scheme.setValidUntil(emptyToNull(str(body.get("validUntil"))));
        if (body.get("rules") instanceof Map<?, ?> m) scheme.setRulesJson(jsonUtils.toJson(m));
        if (body.get("questions") instanceof List<?> l) scheme.setQuestionsJson(jsonUtils.toJson(l));

        int nextVersion = (scheme.getConfigVersion() != null ? scheme.getConfigVersion() : 1) + 1;
        scheme.setConfigVersion(nextVersion);
        scheme.setLastVerifiedDate(java.time.LocalDate.now().toString());
        scheme.setUpdatedByAdminId(admin.getId());
        scheme = schemeRepository.save(scheme);

        recordAudit(scheme, admin.getId(), "UPDATED", "Updated scheme configuration v" + nextVersion);
        return Map.of("message", "Government scheme updated.", "scheme", eligibilityService.toSchemeMap(scheme));
    }

    @PatchMapping("/{id}/status")
    @Transactional
    public Map<String, Object> updateSchemeStatus(@PathVariable String id, @RequestBody Map<String, Object> body) {
        AuthenticatedUser admin = SecurityUtils.requireCurrentUser();
        eligibilityService.ensureSeeded(SchemeController.DEFAULT_CATALOG_SNAPSHOT);
        GovernmentScheme scheme = schemeRepository.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Government scheme not found."));

        String nextStatus = normalizeStatus(reqStr(body.get("status"), "Status"));
        scheme.setStatus(nextStatus);
        int nextVersion = (scheme.getConfigVersion() != null ? scheme.getConfigVersion() : 1) + 1;
        scheme.setConfigVersion(nextVersion);
        scheme.setUpdatedByAdminId(admin.getId());
        scheme = schemeRepository.save(scheme);

        recordAudit(scheme, admin.getId(), "STATUS_CHANGED", "Changed status to " + nextStatus);
        return Map.of("message", "Scheme status updated to " + nextStatus, "scheme", eligibilityService.toSchemeMap(scheme));
    }

    @DeleteMapping("/{id}")
    @Transactional
    public Map<String, Object> deleteScheme(@PathVariable String id) {
        AuthenticatedUser admin = SecurityUtils.requireCurrentUser();
        eligibilityService.ensureSeeded(SchemeController.DEFAULT_CATALOG_SNAPSHOT);
        GovernmentScheme scheme = schemeRepository.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Government scheme not found."));
        String name = scheme.getName();
        recordAudit(scheme, admin.getId(), "DELETED", "Deleted government scheme " + name);
        schemeRepository.delete(scheme);
        return Map.of("message", "Scheme \"" + name + "\" deleted.", "schemeId", id);
    }

    @GetMapping("/{id}/audit")
    public Map<String, Object> getSchemeAuditHistory(@PathVariable String id) {
        List<SchemeAuditLog> logs = schemeAuditLogRepository.findBySchemeIdOrderByCreatedAtDesc(id);
        return Map.of("auditLogs", logs);
    }

    private void recordAudit(GovernmentScheme scheme, String adminId, String action, String summary) {
        SchemeAuditLog log = new SchemeAuditLog();
        log.setSchemeId(scheme.getId());
        log.setAdminUserId(adminId);
        log.setAction(action);
        log.setConfigVersion(scheme.getConfigVersion() != null ? scheme.getConfigVersion() : 1);
        log.setChangeSummary(summary);
        log.setSnapshotJson(jsonUtils.toJson(eligibilityService.toSchemeMap(scheme)));
        schemeAuditLogRepository.save(log);
        auditService.log(adminId, "ADMIN_SCHEME_" + action, summary + " [" + scheme.getId() + "]");
    }

    private String normalizeStatus(String status) {
        String s = status.trim().toUpperCase(Locale.ROOT);
        if (!VALID_SCHEME_STATUSES.contains(s)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Invalid scheme status. Allowed: " + VALID_SCHEME_STATUSES);
        }
        return s;
    }

    private String optionalSafeUrl(Object raw, String label) {
        String s = str(raw);
        if (s.isBlank()) return null;
        return LearningUrlValidator.validateRequiredHttpUrl(s, label);
    }

    private String toListJson(Object raw) {
        if (raw instanceof List<?> l) return jsonUtils.toJson(l);
        if (raw instanceof String s && !s.isBlank()) {
            List<String> lines = Arrays.stream(s.split("\\r?\\n"))
                    .map(String::trim)
                    .filter(v -> !v.isEmpty())
                    .toList();
            return jsonUtils.toJson(lines);
        }
        return jsonUtils.toJson(List.of());
    }

    private static String reqStr(Object raw, String label) {
        String s = str(raw);
        if (s.isBlank()) throw new ApiException(HttpStatus.BAD_REQUEST, label + " is required.");
        return s;
    }

    private static String str(Object o) { return o == null ? "" : o.toString().trim(); }
    private static String emptyToNull(String s) { return s == null || s.isBlank() ? null : s; }
    private static String firstNonBlank(String a, String b) { return !a.isBlank() ? a : b; }
}
