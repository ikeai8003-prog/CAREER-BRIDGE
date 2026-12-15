package com.careerbridge.profiles;

import com.careerbridge.common.ResponseMapper;
import com.careerbridge.config.ApiException;
import com.careerbridge.security.AuthenticatedUser;
import com.careerbridge.security.SecurityUtils;
import com.careerbridge.users.User;
import com.careerbridge.users.UserRepository;
import org.springframework.http.HttpStatus;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/passport")
public class PassportController {

    private final PassportRepository passportRepository;
    private final ProfileRepository profileRepository;
    private final UserRepository userRepository;

    public PassportController(
            PassportRepository passportRepository,
            ProfileRepository profileRepository,
            UserRepository userRepository
    ) {
        this.passportRepository = passportRepository;
        this.profileRepository = profileRepository;
        this.userRepository = userRepository;
    }

    @GetMapping
    public Map<String, Object> getPassport() {
        AuthenticatedUser current = SecurityUtils.requireCurrentUser();
        List<CareerGapPassportEntry> entries = passportRepository.findByUserIdOrderBySortOrderAscCreatedAtDesc(current.getId());
        Profile profile = profileRepository.findByUserId(current.getId()).orElse(null);
        User user = userRepository.findById(current.getId()).orElse(null);

        Map<String, List<CareerGapPassportEntry>> grouped = new LinkedHashMap<>();
        grouped.put("WORK_EXPERIENCE", new ArrayList<>());
        grouped.put("CAREER_BREAK", new ArrayList<>());
        grouped.put("CAREGIVING", new ArrayList<>());
        grouped.put("VOLUNTEERING", new ArrayList<>());
        grouped.put("UPSKILLING", new ArrayList<>());
        grouped.put("CERTIFICATION", new ArrayList<>());
        grouped.put("PROJECT", new ArrayList<>());

        for (CareerGapPassportEntry entry : entries) {
            grouped.computeIfAbsent(entry.getCategory(), k -> new ArrayList<>()).add(entry);
        }

        Map<String, Object> summary = new LinkedHashMap<>();
        summary.put("fullName", profile != null ? profile.getFullName() : "Returner");
        summary.put("targetRole", profile != null && profile.getTargetRole() != null ? profile.getTargetRole() : "Technology & Product Specialist");
        summary.put("yearsExperience", profile != null && profile.getYearsExperience() != null ? profile.getYearsExperience() : 0);
        summary.put("breakDuration", profile != null && profile.getBreakDuration() != null ? profile.getBreakDuration() : "Career Break");
        summary.put("readinessScore", profile != null && profile.getReadinessScore() != null ? profile.getReadinessScore() : 65);
        summary.put("totalEntries", entries.size());
        summary.put("narrative", buildNarrative(profile, entries.size()));

        Map<String, Object> result = new LinkedHashMap<>();
        result.put("entries", entries);
        result.put("grouped", grouped);
        result.put("user", user != null ? ResponseMapper.userWithProfile(user, profile) : null);
        result.put("summary", summary);
        return result;
    }

    @PostMapping({"", "/entries"})
    @ResponseStatus(HttpStatus.FORBIDDEN)
    public Map<String, Object> createEntry(@RequestBody(required = false) Map<String, Object> body) {
        SecurityUtils.requireCurrentUser();
        throw new ApiException(
                HttpStatus.FORBIDDEN,
                "Manual Career Gap Passport entry creation is disabled. Complete and pass course assignments to earn verified Career Gap Passport credentials."
        );
    }

    @PutMapping({"/{id}", "/entries/{id}"})
    @ResponseStatus(HttpStatus.FORBIDDEN)
    public Map<String, Object> updateEntry(@PathVariable String id, @RequestBody(required = false) Map<String, Object> body) {
        SecurityUtils.requireCurrentUser();
        throw new ApiException(
                HttpStatus.FORBIDDEN,
                "Manual Career Gap Passport editing is disabled. Credentials are managed through verified assignment completions."
        );
    }

    @DeleteMapping({"/{id}", "/entries/{id}"})
    @ResponseStatus(HttpStatus.FORBIDDEN)
    public Map<String, Object> deleteEntry(@PathVariable String id) {
        SecurityUtils.requireCurrentUser();
        throw new ApiException(
                HttpStatus.FORBIDDEN,
                "Manual Career Gap Passport entry deletion is disabled."
        );
    }

    @PostMapping("/generate-summary")
    public Map<String, Object> generateSummary() {
        AuthenticatedUser current = SecurityUtils.requireCurrentUser();
        Profile profile = profileRepository.findByUserId(current.getId()).orElse(null);
        List<CareerGapPassportEntry> entries = passportRepository.findByUserIdOrderBySortOrderAscCreatedAtDesc(current.getId());
        String summary = buildNarrative(profile, entries.size());
        return Map.of("summary", summary, "entryCount", entries.size());
    }

    private void refreshReadiness(String userId) {
        profileRepository.findByUserId(userId).ifPresent(profile -> {
            long count = passportRepository.countByUserId(userId);
            profile.setReadinessScore(ResponseMapper.computeReadinessScore(profile, count));
            profileRepository.save(profile);
        });
    }

    private String buildNarrative(Profile profile, int totalEntries) {
        String name = profile != null && profile.getFullName() != null ? profile.getFullName() : "Candidate";
        int years = profile != null && profile.getYearsExperience() != null ? profile.getYearsExperience() : 0;
        String prevRole = profile != null && profile.getPreviousRole() != null ? profile.getPreviousRole() : "Industry Specialist";
        String targetRole = profile != null && profile.getTargetRole() != null ? profile.getTargetRole() : "Returnship Role";
        return name + " brings " + years + "+ years of prior experience as a " + prevRole
                + " and has documented " + totalEntries + " verified milestones across their Career Gap Passport while preparing for a "
                + targetRole + " opportunity.";
    }

    private String str(Object o) {
        if (o == null) return null;
        String s = o.toString().trim();
        return s.isEmpty() ? null : s;
    }
}

