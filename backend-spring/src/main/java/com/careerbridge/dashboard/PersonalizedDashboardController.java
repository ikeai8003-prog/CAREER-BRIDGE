package com.careerbridge.dashboard;

import com.careerbridge.config.ApiException;
import com.careerbridge.profiles.Profile;
import com.careerbridge.profiles.ProfileRepository;
import com.careerbridge.profiles.UserSupportRequirement;
import com.careerbridge.profiles.UserSupportRequirementRepository;
import com.careerbridge.security.AuthenticatedUser;
import com.careerbridge.security.SecurityUtils;
import com.careerbridge.users.User;
import com.careerbridge.users.UserRepository;
import org.springframework.http.HttpStatus;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.time.Instant;
import java.util.*;
import java.util.stream.Collectors;

@RestController
@RequestMapping("/api/dashboard")
public class PersonalizedDashboardController {

    private final UserRepository userRepository;
    private final ProfileRepository profileRepository;
    private final UserSupportRequirementRepository supportRequirementRepository;
    private final DashboardConfigurationService configurationService;

    public PersonalizedDashboardController(
            UserRepository userRepository,
            ProfileRepository profileRepository,
            UserSupportRequirementRepository supportRequirementRepository,
            DashboardConfigurationService configurationService
    ) {
        this.userRepository = userRepository;
        this.profileRepository = profileRepository;
        this.supportRequirementRepository = supportRequirementRepository;
        this.configurationService = configurationService;
    }

    @GetMapping("/personalized")
    public Map<String, Object> getPersonalizedDashboard() {
        return getDashboardConfiguration();
    }

    @GetMapping("/configuration")
    public Map<String, Object> getDashboardConfiguration() {
        AuthenticatedUser currentUser = SecurityUtils.requireCurrentUser();
        User user = userRepository.findById(currentUser.getId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Authenticated user account not found."));
        Profile profile = profileRepository.findByUserId(user.getId()).orElse(null);
        return configurationService.buildPersonalizedConfiguration(user, profile);
    }

    @PutMapping("/preferences")
    @Transactional
    public Map<String, Object> updateDashboardPreferences(@RequestBody Map<String, Object> body) {
        AuthenticatedUser currentUser = SecurityUtils.requireCurrentUser();
        User user = userRepository.findById(currentUser.getId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Authenticated user account not found."));

        Profile profile = profileRepository.findByUserId(user.getId())
                .orElseGet(() -> {
                    Profile p = new Profile();
                    p.setUserId(user.getId());
                    p.setFullName(user.getEmail() != null ? user.getEmail() : (user.getPhone() != null ? user.getPhone() : "CareerBridge Member"));
                    return p;
                });

        // 1. Update Life Situation if provided
        if (body.containsKey("lifeSituation") && body.get("lifeSituation") != null) {
            String newSituation = body.get("lifeSituation").toString().trim();
            if (!newSituation.isBlank()) {
                profile.setLifeSituation(DashboardConfigurationService.normalizeSituation(newSituation));
            }
        }

        // 2. Update Selected Support Requirements (normalized table + legacy field sync)
        Object needsObj = body.containsKey("selectedNeeds") ? body.get("selectedNeeds")
                : (body.containsKey("supportRequirements") ? body.get("supportRequirements") : body.get("additionalSupportRequirements"));

        List<String> resolvedCleanNeeds = null;
        if (needsObj instanceof List<?> list) {
            List<String> cleanList = new ArrayList<>();
            for (Object item : list) {
                if (item != null) {
                    String norm = DashboardConfigurationService.normalizeSupportKey(item.toString());
                    if (!norm.isBlank() && !cleanList.contains(norm)) {
                        cleanList.add(norm);
                    }
                }
            }
            resolvedCleanNeeds = cleanList;
        } else if (needsObj instanceof String str && !str.isBlank()) {
            resolvedCleanNeeds = DashboardConfigurationService.parseSupportRequirements(str);
        }

        if (resolvedCleanNeeds != null) {
            String jsonArray = "[" + resolvedCleanNeeds.stream().map(s -> "\"" + s + "\"").collect(Collectors.joining(",")) + "]";
            profile.setAdditionalSupportRequirements(jsonArray);
            saveNormalizedSupportRequirements(user.getId(), resolvedCleanNeeds);
        }

        // 3. Update Basic Preferences (location, workPreference, mainGoal, education, language)
        Object locObj = body.containsKey("location") ? body.get("location") : body.get("preferredLocation");
        if (locObj != null) {
            String loc = locObj.toString().trim();
            profile.setPreferredLocation(loc.isEmpty() ? null : loc);
        }

        if (body.containsKey("workPreference") && body.get("workPreference") != null) {
            String wp = body.get("workPreference").toString().trim().toUpperCase();
            if (!wp.isEmpty()) {
                profile.setWorkPreference(wp);
            }
        }

        Object goalObj = body.containsKey("mainGoal") ? body.get("mainGoal") : body.get("careerGoals");
        if (goalObj != null) {
            String goal = goalObj.toString().trim();
            profile.setCareerGoals(goal.isEmpty() ? null : goal);
        }

        if (body.containsKey("education") || body.containsKey("language") || body.containsKey("preferredLanguage")) {
            Map<String, Object> existingPrefs = configurationService.extractPreferences(profile);
            String edu = body.containsKey("education") && body.get("education") != null
                    ? body.get("education").toString().trim()
                    : (existingPrefs.get("education") != null ? existingPrefs.get("education").toString() : "");
            Object langVal = body.containsKey("preferredLanguage") ? body.get("preferredLanguage") : body.get("language");
            String lang = langVal != null
                    ? langVal.toString().trim()
                    : (existingPrefs.get("language") != null ? existingPrefs.get("language").toString() : "en");
            profile.setEducation(edu.isEmpty() ? null : edu);
            profile.setPreferredLanguage(lang.isEmpty() ? "en" : lang);
            String escapedEdu = edu.replace("\"", "\\\"");
            String escapedLang = lang.replace("\"", "\\\"");
            profile.setPreferredLearning("{\"education\":\"" + escapedEdu + "\",\"language\":\"" + escapedLang + "\"}");
        }

        if (Boolean.TRUE.equals(body.get("privacyAccepted"))) {
            profile.setPrivacyAccepted(true);
        }
        if (Boolean.TRUE.equals(body.get("termsAccepted"))) {
            profile.setTermsAccepted(true);
        }
        if (Boolean.TRUE.equals(profile.getPrivacyAccepted()) && Boolean.TRUE.equals(profile.getTermsAccepted())) {
            profile.setConsentAccepted(true);
            if (profile.getConsentDate() == null) {
                profile.setConsentDate(Instant.now());
            }
        }

        // 4. Stage-specific answers collected by the onboarding wizard (all optional)
        if (body.get("pregnancyStage") != null) {
            String stage = body.get("pregnancyStage").toString().trim();
            if (!stage.isEmpty() && stage.length() <= 64) profile.setPregnancyStage(stage);
        }
        String due = isoDateOrNull(body.get("expectedDeliveryDate"), "expected delivery date");
        if (due != null) profile.setExpectedDeliveryDate(due);
        String leave = isoDateOrNull(body.get("leaveStartDate"), "leave start date");
        if (leave != null) profile.setLeaveStartDate(leave);
        String ret = isoDateOrNull(body.get("expectedReturnDate"), "planned return date");
        if (ret != null) profile.setExpectedReturnDate(ret);

        profileRepository.save(profile);

        return configurationService.buildPersonalizedConfiguration(user, profile);
    }

    private static String isoDateOrNull(Object raw, String label) {
        if (raw == null || raw.toString().isBlank()) return null;
        try {
            return java.time.LocalDate.parse(raw.toString().trim()).toString();
        } catch (java.time.format.DateTimeParseException e) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Please enter a valid " + label + ".");
        }
    }

    public void saveNormalizedSupportRequirements(String userId, List<String> codes) {
        supportRequirementRepository.deleteByUserId(userId);
        supportRequirementRepository.flush();
        Set<String> seen = new LinkedHashSet<>();
        java.time.Instant baseTime = java.time.Instant.now();
        long idx = 0;
        for (String raw : codes) {
            String norm = DashboardConfigurationService.normalizeSupportKey(raw);
            if (!norm.isBlank() && seen.add(norm)) {
                UserSupportRequirement req = new UserSupportRequirement();
                req.setUserId(userId);
                req.setRequirementCode(norm);
                req.setCreatedAt(baseTime.plusMillis(idx++));
                supportRequirementRepository.save(req);
            }
        }
    }

    public static String normalizeSituation(String raw) {
        return DashboardConfigurationService.normalizeSituation(raw);
    }

    public static String normalizeSupportKey(String raw) {
        return DashboardConfigurationService.normalizeSupportKey(raw);
    }

    public static List<String> parseSupportRequirements(String raw) {
        return DashboardConfigurationService.parseSupportRequirements(raw);
    }
}
