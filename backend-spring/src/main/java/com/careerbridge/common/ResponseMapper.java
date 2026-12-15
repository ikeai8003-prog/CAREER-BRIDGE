package com.careerbridge.common;

import com.careerbridge.profiles.Profile;
import com.careerbridge.users.User;

import java.util.LinkedHashMap;
import java.util.Map;

public final class ResponseMapper {

    private ResponseMapper() {
    }

    public static Map<String, Object> userWithProfile(User user, Profile profile) {
        Map<String, Object> map = new LinkedHashMap<>();
        map.put("id", user.getId());
        map.put("email", user.getEmail());
        map.put("phone", user.getPhone());
        map.put("phoneCountryCode", user.getPhoneCountryCode());
        map.put("phoneNationalNumber", user.getPhoneNationalNumber());
        map.put("phoneVerified", Boolean.TRUE.equals(user.getPhoneVerified()));
        map.put("role", user.getRole());
        map.put("status", user.getStatus());
        map.put("mustChangePassword", Boolean.TRUE.equals(user.getMustChangePassword()));
        map.put("createdAt", user.getCreatedAt());
        map.put("updatedAt", user.getUpdatedAt());
        map.put("profile", profile == null ? null : profileMap(profile));
        return map;
    }

    public static Map<String, Object> profileMap(Profile p) {
        if (p == null) return null;
        Map<String, Object> map = new LinkedHashMap<>();
        map.put("id", p.getId());
        map.put("userId", p.getUserId());
        map.put("fullName", p.getFullName());
        map.put("phone", p.getPhone());
        map.put("phoneCountryCode", p.getPhoneCountryCode());
        map.put("phoneNationalNumber", p.getPhoneNationalNumber());
        map.put("headline", p.getHeadline());
        map.put("bio", p.getBio());
        map.put("lifeSituation", p.getLifeSituation());
        map.put("pregnancyStage", p.getPregnancyStage());
        map.put("expectedDeliveryDate", p.getExpectedDeliveryDate());
        map.put("healthcareSupportPreferences", p.getHealthcareSupportPreferences());
        map.put("postpartumSupportPreferences", p.getPostpartumSupportPreferences());
        map.put("additionalSupportRequirements", p.getAdditionalSupportRequirements());
        map.put("leaveStartDate", p.getLeaveStartDate());
        map.put("expectedReturnDate", p.getExpectedReturnDate());
        map.put("childcarePreference", p.getChildcarePreference());
        map.put("preferredHospitalId", p.getPreferredHospitalId());
        map.put("preferredHospitalName", p.getPreferredHospitalName());
        map.put("previousRole", p.getPreviousRole());
        map.put("previousCompany", p.getPreviousCompany());
        map.put("previousCTC", p.getPreviousCTC());
        map.put("previousIndustry", p.getPreviousIndustry());
        map.put("previousEmploymentDetails", p.getPreviousEmploymentDetails());
        map.put("yearsExperience", p.getYearsExperience());
        map.put("breakStartDate", p.getBreakStartDate());
        map.put("breakDuration", p.getBreakDuration());
        map.put("breakReason", p.getBreakReason());
        map.put("breakReasonOther", p.getBreakReasonOther());
        map.put("isPlaced", p.getIsPlaced());
        map.put("placementEmployer", p.getPlacementEmployer());
        map.put("placementJobTitle", p.getPlacementJobTitle());
        map.put("placementDate", p.getPlacementDate());
        map.put("placementVerified", p.getPlacementVerified());
        map.put("placementStatus", p.getPlacementStatus());
        map.put("skills", p.getSkills());
        map.put("careerGoals", p.getCareerGoals());
        map.put("targetRole", p.getTargetRole());
        map.put("preferredLocation", p.getPreferredLocation());
        map.put("locationCountry", p.getLocationCountry());
        map.put("locationState", p.getLocationState());
        map.put("locationCity", p.getLocationCity());
        map.put("workPreference", p.getWorkPreference());
        map.put("availability", p.getAvailability());
        map.put("preferredLearning", p.getPreferredLearning());
        map.put("education", p.getEducation());
        map.put("preferredLanguage", p.getPreferredLanguage());
        map.put("privacyAccepted", p.getPrivacyAccepted());
        map.put("termsAccepted", p.getTermsAccepted());
        map.put("onboardingStatus", p.getOnboardingStatus());
        map.put("onboardingCompleted", p.getOnboardingCompleted());
        map.put("readinessScore", p.getReadinessScore());
        map.put("profileVisibility", p.getProfileVisibility());
        map.put("consentAccepted", p.getConsentAccepted());
        map.put("consentDate", p.getConsentDate());
        map.put("createdAt", p.getCreatedAt());
        map.put("updatedAt", p.getUpdatedAt());
        return map;
    }

    public static int computeReadinessScore(Profile p, long passportEntryCount) {
        int score = 35;
        String skills = p.getSkills() == null ? "" : p.getSkills();
        long nonEmptySkills = java.util.Arrays.stream(skills.split(","))
                .map(String::trim)
                .filter(s -> !s.isEmpty())
                .count();
        if (nonEmptySkills >= 2) score += 15;
        if (p.getBio() != null && p.getBio().trim().length() > 20) score += 10;
        if (p.getTargetRole() != null && !p.getTargetRole().isBlank()) score += 10;
        if (p.getPreviousRole() != null && !p.getPreviousRole().isBlank()) score += 10;
        if (p.getBreakDuration() != null && !p.getBreakDuration().isBlank()) score += 5;
        score += (int) Math.min(passportEntryCount * 5, 15);
        return Math.min(100, score);
    }

    public static String nonBlankOrNull(String value) {
        if (value == null) return null;
        String trimmed = value.trim();
        return trimmed.isEmpty() ? null : trimmed;
    }
}

