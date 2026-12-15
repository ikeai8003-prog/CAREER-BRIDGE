package com.careerbridge.schemes;

import com.careerbridge.common.JsonUtils;
import com.careerbridge.profiles.Profile;
import com.careerbridge.profiles.ProfileRepository;
import com.careerbridge.security.AuthenticatedUser;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.util.*;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

@Service
public class SchemeEligibilityService {

    private static final Pattern NUMBER_PATTERN = Pattern.compile("(\\d+(?:\\.\\d+)?)");

    private final GovernmentSchemeRepository schemeRepository;
    private final UserSchemeEligibilityEvaluationRepository evaluationRepository;
    private final ProfileRepository profileRepository;
    private final JsonUtils jsonUtils;

    public SchemeEligibilityService(
            GovernmentSchemeRepository schemeRepository,
            UserSchemeEligibilityEvaluationRepository evaluationRepository,
            ProfileRepository profileRepository,
            JsonUtils jsonUtils
    ) {
        this.schemeRepository = schemeRepository;
        this.evaluationRepository = evaluationRepository;
        this.profileRepository = profileRepository;
        this.jsonUtils = jsonUtils;
    }

    @Transactional
    public void ensureSeeded(List<Map<String, Object>> catalog) {
        if (schemeRepository.count() > 0 || catalog == null || catalog.isEmpty()) {
            return;
        }
        for (Map<String, Object> c : catalog) {
            String id = str(c.get("id"));
            if (id.isBlank() || schemeRepository.existsById(id)) continue;

            GovernmentScheme entity = new GovernmentScheme();
            entity.setId(id);
            entity.setName(str(c.get("name")));
            entity.setShortName(str(c.get("shortName")));
            entity.setMinistry(str(c.get("ministry")));
            entity.setCategory(str(c.get("category")));
            entity.setLevel(str(c.get("level")));
            entity.setBenefitAmount(str(c.get("benefitAmount")));
            entity.setBenefitType(str(c.get("benefitType")));
            entity.setTargetAudience(str(c.get("targetAudience")));
            entity.setBreakDurationAllowed(str(c.get("breakDurationAllowed")));
            entity.setAgeCriteria(str(c.get("ageCriteria")));
            entity.setDescription(str(c.get("description")));
            entity.setKeyBenefitsJson(jsonUtils.toJson(c.get("keyBenefits")));
            entity.setEligibilityCriteriaJson(jsonUtils.toJson(c.get("eligibilityCriteria")));
            entity.setRequiredDocumentsJson(jsonUtils.toJson(c.get("requiredDocuments")));
            entity.setApplicationStepsJson(jsonUtils.toJson(c.get("applicationSteps")));
            entity.setOfficialUrl(emptyToNull(str(c.get("officialUrl"))));
            entity.setApplicationUrl(emptyToNull(str(c.get("applicationUrl"))));
            entity.setHelplinePhone(emptyToNull(str(c.get("helplinePhone"))));
            entity.setTagsJson(jsonUtils.toJson(c.get("tags")));
            entity.setOfficialSource(emptyToNull(str(c.get("officialSource"))));
            entity.setLastVerifiedDate(emptyToNull(str(c.get("lastVerifiedDate"))));
            entity.setIsVerified(Boolean.TRUE.equals(c.get("isVerified")));
            entity.setApplicationAvailable(Boolean.TRUE.equals(c.get("applicationAvailable")));
            entity.setStatus("ACTIVE");
            entity.setStateName("ALL_INDIA");
            entity.setValidFrom("2025-01-01");
            entity.setValidUntil("2028-12-31");
            entity.setConfigVersion(1);

            Map<String, Object> defaultRules = defaultRulesForSeed(id);
            List<Map<String, Object>> defaultQuestions = defaultQuestionsForSeed(id);
            entity.setRulesJson(jsonUtils.toJson(defaultRules));
            entity.setQuestionsJson(jsonUtils.toJson(defaultQuestions));
            schemeRepository.save(entity);
        }
    }

    public Map<String, Object> toSchemeMap(GovernmentScheme s) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", s.getId());
        m.put("name", s.getName());
        m.put("shortName", s.getShortName());
        m.put("ministry", s.getMinistry());
        m.put("category", s.getCategory());
        m.put("level", s.getLevel());
        m.put("benefitAmount", s.getBenefitAmount());
        m.put("benefitType", s.getBenefitType());
        m.put("targetAudience", s.getTargetAudience());
        m.put("breakDurationAllowed", s.getBreakDurationAllowed());
        m.put("ageCriteria", s.getAgeCriteria());
        m.put("description", s.getDescription());
        m.put("keyBenefits", jsonUtils.parseList(s.getKeyBenefitsJson()));
        m.put("eligibilityCriteria", jsonUtils.parseList(s.getEligibilityCriteriaJson()));
        m.put("requiredDocuments", jsonUtils.parseList(s.getRequiredDocumentsJson()));
        m.put("applicationSteps", jsonUtils.parseList(s.getApplicationStepsJson()));
        m.put("officialUrl", s.getOfficialUrl());
        m.put("applicationUrl", s.getApplicationUrl());
        m.put("helplinePhone", s.getHelplinePhone());
        m.put("tags", jsonUtils.parseList(s.getTagsJson()));
        m.put("officialSource", s.getOfficialSource() != null ? s.getOfficialSource() : s.getMinistry());
        m.put("lastVerifiedDate", s.getLastVerifiedDate() != null ? s.getLastVerifiedDate() : "2026-11-15");
        m.put("isVerified", s.getIsVerified());
        m.put("applicationAvailable", s.getApplicationAvailable());

        String status = s.getStatus() != null ? s.getStatus().toUpperCase(Locale.ROOT) : "ACTIVE";
        m.put("status", status);
        m.put("stateName", s.getStateName() != null ? s.getStateName() : "ALL_INDIA");
        m.put("districtName", s.getDistrictName());
        m.put("validFrom", s.getValidFrom());
        m.put("validUntil", s.getValidUntil());
        m.put("isExpired", isOutsideValidityWindow(s.getValidFrom(), s.getValidUntil()));
        m.put("rules", parseMapSafe(s.getRulesJson()));
        m.put("questions", parseQuestionsSafe(s.getQuestionsJson()));
        m.put("configVersion", s.getConfigVersion() != null ? s.getConfigVersion() : 1);
        m.put("updatedByAdminId", s.getUpdatedByAdminId());
        return m;
    }

    @Transactional
    public Map<String, Object> evaluateSingleScheme(
            GovernmentScheme scheme,
            AuthenticatedUser currentUser,
            Map<String, Object> submittedAnswers
    ) {
        Profile profile = currentUser != null
                ? profileRepository.findByUserId(currentUser.getId()).orElse(null)
                : null;
        Map<String, Object> mergedAnswers = mergeProfileAndAnswers(profile, submittedAnswers);

        String schemeStatus = scheme.getStatus() != null ? scheme.getStatus().toUpperCase(Locale.ROOT) : "ACTIVE";
        if (!"ACTIVE".equals(schemeStatus)) {
            return persistAndReturnEvaluation(
                    currentUser, scheme, "SCHEME_INACTIVE", 0,
                    List.of(), List.of(),
                    List.of("Scheme status is currently " + schemeStatus + " and not accepting eligibility checks."),
                    submittedAnswers,
                    "This scheme is currently inactive."
            );
        }

        if (isOutsideValidityWindow(scheme.getValidFrom(), scheme.getValidUntil())) {
            return persistAndReturnEvaluation(
                    currentUser, scheme, "SCHEME_EXPIRED", 0,
                    List.of(), List.of(),
                    List.of("Scheme validity window (" + str(scheme.getValidFrom()) + " to " + str(scheme.getValidUntil()) + ") is not active today."),
                    submittedAnswers,
                    "This scheme has expired or is outside its configured validity dates."
            );
        }

        Map<String, Object> rules = parseMapSafe(scheme.getRulesJson());
        List<Map<String, Object>> questions = parseQuestionsSafe(scheme.getQuestionsJson());
        List<Map<String, Object>> missingFields = findMissingFields(rules, questions, mergedAnswers);

        if (!missingFields.isEmpty()) {
            return persistAndReturnEvaluation(
                    currentUser, scheme, "ADDITIONAL_INFORMATION_REQUIRED", 0,
                    missingFields, List.of(), List.of(),
                    submittedAnswers,
                    "Please provide " + missingFields.size() + " additional scheme detail(s) to evaluate eligibility."
            );
        }

        List<String> matched = new ArrayList<>();
        List<String> failed = new ArrayList<>();

        // 1. State check
        String stateRule = str(rules.get("stateName"));
        if (!stateRule.isBlank() && !"ALL_INDIA".equalsIgnoreCase(stateRule) && !"GLOBAL".equalsIgnoreCase(stateRule)) {
            String userState = str(mergedAnswers.get("stateName"));
            if (userState.equalsIgnoreCase(stateRule)) {
                matched.add("Resides in eligible state: " + stateRule);
            } else {
                failed.add("Requires residence in " + stateRule + " (provided: " + (userState.isBlank() ? "None" : userState) + ")");
            }
        } else if (!"ALL_INDIA".equalsIgnoreCase(str(scheme.getStateName())) && !str(scheme.getStateName()).isBlank()) {
            String userState = str(mergedAnswers.get("stateName"));
            if (userState.equalsIgnoreCase(scheme.getStateName())) {
                matched.add("Resides in eligible state: " + scheme.getStateName());
            } else {
                failed.add("Restricted to " + scheme.getStateName() + " residents");
            }
        }

        // 2. Age range check
        Integer minAge = toInt(rules.get("minAge"));
        Integer maxAge = toInt(rules.get("maxAge"));
        Integer userAge = toInt(mergedAnswers.get("age"));
        if (minAge != null || maxAge != null) {
            if (userAge != null) {
                boolean okMin = minAge == null || userAge >= minAge;
                boolean okMax = maxAge == null || userAge <= maxAge;
                if (okMin && okMax) {
                    matched.add("Age (" + userAge + ") falls within permitted range");
                } else {
                    failed.add("Age requirement: " + (minAge != null ? minAge : 0) + "–" + (maxAge != null ? maxAge : 99) + " years (provided: " + userAge + ")");
                }
            }
        }

        // 3. Income check (annualIncomeLakhs)
        Double maxIncome = toDouble(rules.get("maxIncomeLakhs"));
        Double userIncome = toDouble(mergedAnswers.get("annualIncomeLakhs"));
        if (maxIncome != null && userIncome != null) {
            if (userIncome <= maxIncome) {
                matched.add("Annual household income (₹" + userIncome + "L) is within ₹" + maxIncome + "L ceiling");
            } else {
                failed.add("Household income exceeds ₹" + maxIncome + "L limit");
            }
        }

        // 4. Break years check
        Double minBreak = toDouble(rules.get("minBreakYears"));
        Double userBreak = toDouble(mergedAnswers.get("breakYears"));
        if (minBreak != null && userBreak != null) {
            if (userBreak >= minBreak) {
                matched.add("Career break duration (" + userBreak + " yrs) meets minimum " + minBreak + " yr(s)");
            } else {
                failed.add("Requires at least " + minBreak + " year(s) of career break (provided: " + userBreak + ")");
            }
        }

        // 5. Qualifications check
        List<String> allowedQuals = parseStringList(rules.get("allowedQualifications"));
        if (!allowedQuals.isEmpty()) {
            String userQual = str(mergedAnswers.get("qualification")).toLowerCase(Locale.ROOT);
            boolean hit = allowedQuals.stream().anyMatch(q -> {
                String ql = q.toLowerCase(Locale.ROOT);
                return userQual.equals(ql) || userQual.contains(ql) || ql.contains(userQual);
            });
            if (hit) {
                matched.add("Qualification matches scheme requirements");
            } else {
                failed.add("Requires qualification matching one of: " + String.join(", ", allowedQuals));
            }
        }

        // 6. Situation / Category Alignment
        List<String> allowedSituations = parseStringList(rules.get("allowedSituations"));
        if (!allowedSituations.isEmpty()) {
            String userSit = str(mergedAnswers.get("situation"));
            boolean hit = allowedSituations.stream().anyMatch(s -> s.equalsIgnoreCase(userSit));
            if (hit) {
                matched.add("Matches target life/career comeback stage (" + userSit + ")");
            } else {
                failed.add("Targeted toward situations: " + String.join(", ", allowedSituations));
            }
        }

        // 7. Child under 6 check
        if (Boolean.TRUE.equals(rules.get("requiresChildUnder6"))) {
            boolean hasChild = Boolean.TRUE.equals(mergedAnswers.get("hasChildrenUnder6"))
                    || "true".equalsIgnoreCase(str(mergedAnswers.get("hasChildrenUnder6")));
            if (hasChild) {
                matched.add("Confirms dependent child aged 6 months to 6 years");
            } else {
                failed.add("Requires dependent child under 6 years for crèche support");
            }
        }

        // 8. Custom question expectedValues if configured
        for (Map<String, Object> q : questions) {
            String key = str(q.get("key"));
            String expectedVal = str(q.get("expectedValue"));
            if (!key.isBlank() && !expectedVal.isBlank()) {
                String actualVal = str(mergedAnswers.get(key));
                if (actualVal.equalsIgnoreCase(expectedVal)) {
                    matched.add("Verified criterion: " + str(q.get("label")));
                } else {
                    failed.add("Criterion not met for " + str(q.get("label")) + " (expected " + expectedVal + ")");
                }
            }
        }

        if (matched.isEmpty() && failed.isEmpty()) {
            matched.add("Meets universal citizen/returner eligibility criteria");
        }

        boolean eligible = failed.isEmpty();
        int totalChecks = Math.max(1, matched.size() + failed.size());
        int matchPercent = eligible ? 100 : (int) Math.max(15, Math.round((matched.size() * 100.0) / totalChecks));
        String status = eligible ? "ELIGIBLE" : "NOT_ELIGIBLE";
        String reason = eligible
                ? "Eligible — " + String.join("; ", matched)
                : "Not Eligible — " + String.join("; ", failed);

        return persistAndReturnEvaluation(
                currentUser, scheme, status, matchPercent,
                List.of(), matched, failed, submittedAnswers, reason
        );
    }

    @Transactional
    public Map<String, Object> evaluateAllForUser(
            AuthenticatedUser currentUser,
            Map<String, Object> submittedAnswers,
            List<Map<String, Object>> fallbackCatalog
    ) {
        ensureSeeded(fallbackCatalog);
        List<GovernmentScheme> allSchemes = schemeRepository.findAll();
        Profile profile = currentUser != null
                ? profileRepository.findByUserId(currentUser.getId()).orElse(null)
                : null;
        Map<String, Object> mergedAnswers = mergeProfileAndAnswers(profile, submittedAnswers);

        List<Map<String, Object>> scored = new ArrayList<>();
        Map<String, Map<String, Object>> uniqueMissingFields = new LinkedHashMap<>();

        for (GovernmentScheme scheme : allSchemes) {
            Map<String, Object> eval = evaluateSingleScheme(scheme, currentUser, submittedAnswers);
            Map<String, Object> row = new LinkedHashMap<>(toSchemeMap(scheme));
            row.put("eligibilityStatus", eval.get("eligibilityStatus"));
            row.put("matchScore", eval.get("matchPercent"));
            row.put("matchPercent", eval.get("matchPercent"));
            row.put("matchReason", eval.get("reason"));
            row.put("matchedCriteria", eval.get("matchedCriteria"));
            row.put("failedCriteria", eval.get("failedCriteria"));
            row.put("missingFields", eval.get("missingFields"));
            row.put("scheme", toSchemeMap(scheme));
            scored.add(row);

            if (eval.get("missingFields") instanceof List<?> mfList) {
                for (Object item : mfList) {
                    if (item instanceof Map<?, ?> mfMap) {
                        String key = str(mfMap.get("key"));
                        if (!key.isBlank()) {
                            uniqueMissingFields.putIfAbsent(key, new LinkedHashMap<>((Map<String, Object>) mfMap));
                        }
                    }
                }
            }
        }

        scored.sort((a, b) -> {
            int rankA = rankStatus(str(a.get("eligibilityStatus")));
            int rankB = rankStatus(str(b.get("eligibilityStatus")));
            if (rankA != rankB) return Integer.compare(rankA, rankB);
            return Integer.compare(
                    toInt(b.get("matchPercent")) != null ? toInt(b.get("matchPercent")) : 0,
                    toInt(a.get("matchPercent")) != null ? toInt(a.get("matchPercent")) : 0
            );
        });

        Map<String, Object> out = new LinkedHashMap<>();
        out.put("matches", scored);
        out.put("allScored", scored);
        out.put("missingFields", new ArrayList<>(uniqueMissingFields.values()));
        out.put("knownProfileValues", mergedAnswers);
        return out;
    }

    private int rankStatus(String status) {
        return switch (status) {
            case "ELIGIBLE" -> 0;
            case "ADDITIONAL_INFORMATION_REQUIRED" -> 1;
            case "NOT_ELIGIBLE" -> 2;
            case "SCHEME_EXPIRED" -> 3;
            case "SCHEME_INACTIVE" -> 4;
            default -> 5;
        };
    }

    private Map<String, Object> persistAndReturnEvaluation(
            AuthenticatedUser currentUser,
            GovernmentScheme scheme,
            String eligibilityStatus,
            int matchPercent,
            List<Map<String, Object>> missingFields,
            List<String> matchedCriteria,
            List<String> failedCriteria,
            Map<String, Object> submittedAnswers,
            String reason
    ) {
        if (currentUser != null) {
            UserSchemeEligibilityEvaluation entity = new UserSchemeEligibilityEvaluation();
            entity.setUserId(currentUser.getId());
            entity.setSchemeId(scheme.getId());
            entity.setEligibilityStatus(eligibilityStatus);
            entity.setMatchPercent(matchPercent);
            entity.setMissingFieldsJson(jsonUtils.toJson(missingFields));
            entity.setMatchedCriteriaJson(jsonUtils.toJson(matchedCriteria));
            entity.setFailedCriteriaJson(jsonUtils.toJson(failedCriteria));
            entity.setSubmittedAnswersJson(jsonUtils.toJson(submittedAnswers == null ? Map.of() : submittedAnswers));
            evaluationRepository.save(entity);
        }

        Map<String, Object> resp = new LinkedHashMap<>();
        resp.put("schemeId", scheme.getId());
        resp.put("schemeName", scheme.getName());
        resp.put("eligibilityStatus", eligibilityStatus);
        resp.put("matchPercent", matchPercent);
        resp.put("missingFields", missingFields);
        resp.put("matchedCriteria", matchedCriteria);
        resp.put("failedCriteria", failedCriteria);
        resp.put("reason", reason);
        return resp;
    }

    private Map<String, Object> mergeProfileAndAnswers(Profile profile, Map<String, Object> submittedAnswers) {
        Map<String, Object> merged = new LinkedHashMap<>();
        if (profile != null) {
            if (!isBlank(profile.getLifeSituation())) merged.put("situation", normalizeSituation(profile.getLifeSituation()));
            if (!isBlank(profile.getEducation())) merged.put("qualification", profile.getEducation());
            if (!isBlank(profile.getLocationState())) merged.put("stateName", profile.getLocationState());
            if (!isBlank(profile.getLocationCity())) merged.put("city", profile.getLocationCity());
            if (!isBlank(profile.getBreakDuration())) {
                Double yrs = extractBreakYears(profile.getBreakDuration());
                if (yrs != null) merged.put("breakYears", yrs);
            }
        }
        if (submittedAnswers != null) {
            for (Map.Entry<String, Object> e : submittedAnswers.entrySet()) {
                if (e.getValue() != null && !str(e.getValue()).isBlank()) {
                    merged.put(e.getKey(), e.getValue());
                }
            }
            if (submittedAnswers.containsKey("breakDurationYears") && !merged.containsKey("breakYears")) {
                merged.put("breakYears", submittedAnswers.get("breakDurationYears"));
            }
        }
        return merged;
    }

    private List<Map<String, Object>> findMissingFields(
            Map<String, Object> rules,
            List<Map<String, Object>> questions,
            Map<String, Object> mergedAnswers
    ) {
        Map<String, Map<String, Object>> missing = new LinkedHashMap<>();

        for (Map<String, Object> q : questions) {
            String key = str(q.get("key"));
            if (key.isBlank()) continue;
            boolean required = q.get("required") == null || Boolean.TRUE.equals(q.get("required"));
            if (required && (!mergedAnswers.containsKey(key) || str(mergedAnswers.get(key)).isBlank())) {
                missing.put(key, q);
            }
        }

        if ((rules.containsKey("minAge") || rules.containsKey("maxAge"))
                && (!mergedAnswers.containsKey("age") || toInt(mergedAnswers.get("age")) == null)) {
            missing.putIfAbsent("age", Map.of(
                    "key", "age",
                    "label", "Current Age (years)",
                    "type", "number",
                    "required", true
            ));
        }
        if (rules.containsKey("maxIncomeLakhs")
                && (!mergedAnswers.containsKey("annualIncomeLakhs") || toDouble(mergedAnswers.get("annualIncomeLakhs")) == null)) {
            missing.putIfAbsent("annualIncomeLakhs", Map.of(
                    "key", "annualIncomeLakhs",
                    "label", "Annual Household Income (in ₹ Lakhs)",
                    "type", "number",
                    "required", true
            ));
        }
        if (!parseStringList(rules.get("allowedQualifications")).isEmpty()
                && isBlank(str(mergedAnswers.get("qualification")))) {
            missing.putIfAbsent("qualification", Map.of(
                    "key", "qualification",
                    "label", "Highest Educational Qualification",
                    "type", "text",
                    "required", true
            ));
        }
        if (rules.containsKey("minBreakYears")
                && (!mergedAnswers.containsKey("breakYears") || toDouble(mergedAnswers.get("breakYears")) == null)) {
            missing.putIfAbsent("breakYears", Map.of(
                    "key", "breakYears",
                    "label", "Career Break Duration (years)",
                    "type", "number",
                    "required", true
            ));
        }
        String stateRule = str(rules.get("stateName"));
        if (!stateRule.isBlank() && !"ALL_INDIA".equalsIgnoreCase(stateRule) && !"GLOBAL".equalsIgnoreCase(stateRule)
                && isBlank(str(mergedAnswers.get("stateName")))) {
            missing.putIfAbsent("stateName", Map.of(
                    "key", "stateName",
                    "label", "State of Residence",
                    "type", "text",
                    "required", true
            ));
        }
        if (Boolean.TRUE.equals(rules.get("requiresChildUnder6"))
                && !mergedAnswers.containsKey("hasChildrenUnder6")) {
            missing.putIfAbsent("hasChildrenUnder6", Map.of(
                    "key", "hasChildrenUnder6",
                    "label", "Do you have a dependent child under 6 years?",
                    "type", "boolean",
                    "required", true
            ));
        }

        return new ArrayList<>(missing.values());
    }

    public boolean isOutsideValidityWindow(String validFrom, String validUntil) {
        LocalDate today = LocalDate.now();
        try {
            if (!isBlank(validFrom)) {
                LocalDate from = LocalDate.parse(validFrom.trim());
                if (today.isBefore(from)) return true;
            }
            if (!isBlank(validUntil)) {
                LocalDate until = LocalDate.parse(validUntil.trim());
                if (today.isAfter(until)) return true;
            }
        } catch (Exception ignored) {
            return false;
        }
        return false;
    }

    @SuppressWarnings("unchecked")
    private List<Map<String, Object>> parseQuestionsSafe(String json) {
        if (isBlank(json)) return List.of();
        try {
            List<?> raw = jsonUtils.parseList(json);
            List<Map<String, Object>> out = new ArrayList<>();
            for (Object item : raw) {
                if (item instanceof Map<?, ?> m) out.add(new LinkedHashMap<>((Map<String, Object>) m));
            }
            return out;
        } catch (Exception e) {
            return List.of();
        }
    }

    private Map<String, Object> parseMapSafe(String json) {
        if (isBlank(json)) return new LinkedHashMap<>();
        try {
            return new LinkedHashMap<>(jsonUtils.parseMap(json));
        } catch (Exception e) {
            return new LinkedHashMap<>();
        }
    }

    private Map<String, Object> defaultRulesForSeed(String schemeId) {
        Map<String, Object> r = new LinkedHashMap<>();
        switch (schemeId) {
            case "scheme-pmmvy" -> {
                r.put("minAge", 19);
                r.put("maxIncomeLakhs", 8.0);
                r.put("allowedSituations", List.of("PREGNANT", "MATERNITY_LEAVE"));
            }
            case "scheme-wise-kiran" -> {
                r.put("minAge", 27);
                r.put("maxAge", 57);
                r.put("minBreakYears", 1.0);
                r.put("allowedQualifications", List.of("STEM", "TECH", "B.Tech", "M.Tech", "M.Sc", "Ph.D", "Engineering", "Science", "MCA", "BE"));
            }
            case "scheme-palna-creche" -> r.put("requiresChildUnder6", true);
            case "scheme-stand-up-india", "scheme-mudra-mahila" -> r.put("minAge", 18);
            case "scheme-pmkvy-women" -> {
                r.put("minAge", 18);
                r.put("maxAge", 45);
            }
            case "scheme-meity-tide" -> {
                r.put("minAge", 21);
                r.put("allowedQualifications", List.of("STEM", "TECH", "B.Tech", "M.Tech", "Engineering", "Computer", "Science"));
            }
            case "scheme-global-stem" -> r.put("minBreakYears", 1.0);
            default -> { }
        }
        return r;
    }

    private List<Map<String, Object>> defaultQuestionsForSeed(String schemeId) {
        return switch (schemeId) {
            case "scheme-pmmvy" -> List.of(
                    Map.of("key", "age", "label", "Current Age (years)", "type", "number", "required", true),
                    Map.of("key", "annualIncomeLakhs", "label", "Annual Household Income (₹ Lakhs)", "type", "number", "required", true)
            );
            case "scheme-wise-kiran" -> List.of(
                    Map.of("key", "age", "label", "Current Age (years)", "type", "number", "required", true),
                    Map.of("key", "qualification", "label", "Highest Academic Qualification", "type", "text", "required", true),
                    Map.of("key", "breakYears", "label", "Career Break Duration (years)", "type", "number", "required", true)
            );
            case "scheme-palna-creche" -> List.of(
                    Map.of("key", "hasChildrenUnder6", "label", "Do you have a child aged 6 months to 6 years?", "type", "boolean", "required", true)
            );
            default -> List.of(
                    Map.of("key", "age", "label", "Current Age (years)", "type", "number", "required", false)
            );
        };
    }

    private static String normalizeSituation(String raw) {
        String s = raw.trim().toUpperCase(Locale.ROOT);
        if (s.contains("PREGNAN")) return "PREGNANT";
        if (s.contains("MATERN")) return "MATERNITY_LEAVE";
        if (s.contains("ENTREPR")) return "ENTREPRENEURSHIP";
        if (s.contains("BREAK") || s.contains("COMEBACK")) return "CAREER_BREAK";
        return s;
    }

    private static Double extractBreakYears(String breakDuration) {
        if (isBlank(breakDuration)) return null;
        Matcher m = NUMBER_PATTERN.matcher(breakDuration);
        if (!m.find()) return null;
        double val = Double.parseDouble(m.group(1));
        if (breakDuration.toLowerCase(Locale.ROOT).contains("month")) {
            return Math.round((val / 12.0) * 10.0) / 10.0;
        }
        return val;
    }

    private static List<String> parseStringList(Object raw) {
        if (!(raw instanceof List<?> list)) return List.of();
        List<String> out = new ArrayList<>();
        for (Object item : list) {
            if (item != null && !item.toString().isBlank()) out.add(item.toString().trim());
        }
        return out;
    }

    private static Integer toInt(Object raw) {
        if (raw == null) return null;
        if (raw instanceof Number n) return n.intValue();
        try {
            return Integer.parseInt(raw.toString().trim());
        } catch (Exception e) {
            return null;
        }
    }

    private static Double toDouble(Object raw) {
        if (raw == null) return null;
        if (raw instanceof Number n) return n.doubleValue();
        try {
            return Double.parseDouble(raw.toString().trim());
        } catch (Exception e) {
            return null;
        }
    }

    private static String str(Object o) { return o == null ? "" : o.toString().trim(); }
    private static boolean isBlank(String s) { return s == null || s.isBlank(); }
    private static String emptyToNull(String s) { return isBlank(s) ? null : s; }
}
