package com.careerbridge.dashboard;

import com.careerbridge.admin.AuditService;
import com.careerbridge.common.ResponseMapper;
import com.careerbridge.config.ApiException;
import com.careerbridge.profiles.Profile;
import com.careerbridge.profiles.ProfileRepository;
import com.careerbridge.security.AuthenticatedUser;
import com.careerbridge.security.SecurityUtils;
import com.careerbridge.users.User;
import com.careerbridge.users.UserRepository;
import org.springframework.http.HttpStatus;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.time.Instant;
import java.util.*;

@RestController
@RequestMapping("/api/onboarding")
public class OnboardingProfileController {

    private final UserRepository userRepository;
    private final ProfileRepository profileRepository;
    private final PersonalizedDashboardController dashboardController;
    private final DashboardConfigurationService configurationService;
    private final AuditService auditService;

    public OnboardingProfileController(
            UserRepository userRepository,
            ProfileRepository profileRepository,
            PersonalizedDashboardController dashboardController,
            DashboardConfigurationService configurationService,
            AuditService auditService
    ) {
        this.userRepository = userRepository;
        this.profileRepository = profileRepository;
        this.dashboardController = dashboardController;
        this.configurationService = configurationService;
        this.auditService = auditService;
    }

    @GetMapping("/profile")
    public Map<String, Object> getOnboardingProfile() {
        AuthenticatedUser currentUser = SecurityUtils.requireCurrentUser();
        User user = userRepository.findById(currentUser.getId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "User account not found"));

        Profile profile = profileRepository.findByUserId(user.getId()).orElse(null);
        String rawSituation = profile != null ? profile.getLifeSituation() : "CAREER_BREAK_RETURN";
        String normalizedSituation = DashboardConfigurationService.normalizeSituation(rawSituation);
        List<String> selectedNeeds = configurationService.resolveUserSupportNeeds(user.getId(), profile);
        Map<String, Object> prefs = configurationService.extractPreferences(profile);

        boolean completed = profile != null && (
                Boolean.TRUE.equals(profile.getOnboardingCompleted())
                || "COMPLETED".equalsIgnoreCase(profile.getOnboardingStatus())
                || !selectedNeeds.isEmpty()
        );

        Map<String, Object> resp = new LinkedHashMap<>();
        resp.put("userId", user.getId());
        resp.put("email", user.getEmail());
        resp.put("phone", user.getPhone());
        resp.put("role", user.getRole());
        resp.put("lifeSituation", normalizedSituation);
        resp.put("selectedNeeds", selectedNeeds);
        resp.put("supportRequirements", selectedNeeds);
        resp.put("preferences", prefs);
        resp.put("location", prefs.get("location"));
        resp.put("education", prefs.get("education"));
        resp.put("language", prefs.get("language"));
        resp.put("workPreference", prefs.get("workPreference"));
        resp.put("mainGoal", prefs.get("mainGoal"));
        resp.put("privacyAccepted", profile != null && Boolean.TRUE.equals(profile.getPrivacyAccepted()));
        resp.put("termsAccepted", profile != null && Boolean.TRUE.equals(profile.getTermsAccepted()));
        resp.put("onboardingStatus", completed ? "COMPLETED" : "INCOMPLETE");
        resp.put("isOnboardingCompleted", completed);
        resp.put("profile", ResponseMapper.profileMap(profile));
        return resp;
    }

    @PutMapping("/profile")
    @Transactional
    public Map<String, Object> updateOnboardingProfile(@RequestBody Map<String, Object> body) {
        return dashboardController.updateDashboardPreferences(body);
    }

    @PostMapping("/complete")
    @Transactional
    public Map<String, Object> completeOnboarding(@RequestBody Map<String, Object> body) {
        AuthenticatedUser currentUser = SecurityUtils.requireCurrentUser();
        User user = userRepository.findById(currentUser.getId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "User account not found"));

        Object sitObj = body.get("lifeSituation");
        if (sitObj == null || sitObj.toString().isBlank()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Please select your current life situation.");
        }

        Object needsObj = body.containsKey("selectedNeeds") ? body.get("selectedNeeds")
                : (body.containsKey("supportRequirements") ? body.get("supportRequirements") : body.get("additionalSupportRequirements"));
        List<String> needs = new ArrayList<>();
        if (needsObj instanceof List<?> list) {
            for (Object item : list) {
                if (item != null) {
                    String norm = DashboardConfigurationService.normalizeSupportKey(item.toString());
                    if (!norm.isBlank() && !needs.contains(norm)) {
                        needs.add(norm);
                    }
                }
            }
        }
        if (needs.isEmpty()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Please select at least one support requirement.");
        }

        if (!Boolean.TRUE.equals(body.get("privacyAccepted")) || !Boolean.TRUE.equals(body.get("termsAccepted"))) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Please accept the Privacy Policy and Terms and Conditions to complete registration.");
        }

        Map<String, Object> mergedBody = new LinkedHashMap<>(body);
        mergedBody.put("selectedNeeds", needs);
        mergedBody.put("privacyAccepted", true);
        mergedBody.put("termsAccepted", true);

        Map<String, Object> config = dashboardController.updateDashboardPreferences(mergedBody);

        Profile profile = profileRepository.findByUserId(user.getId()).orElse(null);
        if (profile != null) {
            profile.setOnboardingStatus("COMPLETED");
            profile.setOnboardingCompleted(true);
            profile.setPrivacyAccepted(true);
            profile.setTermsAccepted(true);
            profile.setConsentAccepted(true);
            if (profile.getConsentDate() == null) {
                profile.setConsentDate(Instant.now());
            }
            profileRepository.save(profile);
            config = configurationService.buildPersonalizedConfiguration(user, profile);
        }

        auditService.log(user.getId(), "ONBOARDING_COMPLETED",
                "Completed 5-step onboarding with life situation " + DashboardConfigurationService.normalizeSituation(sitObj.toString())
                        + " and " + needs.size() + " support requirements.");

        return config;
    }
}
