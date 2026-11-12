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
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    public Map<String, Object> createEntry(@RequestBody Map<String, Object> body) {
        AuthenticatedUser current = SecurityUtils.requireCurrentUser();
        String category = str(body.get("category"));
        String title = str(body.get("title"));
        String description = str(body.get("description"));
        if (category == null || title == null || description == null) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Category, title, and description are required.");
        }

        CareerGapPassportEntry entry = new CareerGapPassportEntry();
        entry.setUserId(current.getId());
        entry.setCategory(category);
        entry.setTitle(title);
        entry.setOrganization(str(body.get("organization")));
        entry.setStartDate(str(body.get("startDate")));
        entry.setEndDate(str(body.get("endDate")));
        entry.setIsOngoing(Boolean.TRUE.equals(body.get("isOngoing")));
        entry.setDescription(description);
        entry.setSkillsDemonstrated(str(body.get("skillsDemonstrated")));
        entry.setEvidenceUrl(str(body.get("evidenceUrl")));
        if (body.get("sortOrder") instanceof Number n) {
            entry.setSortOrder(n.intValue());
        }
        passportRepository.save(entry);
        refreshReadiness(current.getId());

        return Map.of("message", "Passport entry added", "entry", entry);
    }

    @PutMapping({"/{id}", "/entries/{id}"})
    @Transactional
    public Map<String, Object> updateEntry(@PathVariable String id, @RequestBody Map<String, Object> body) {
        AuthenticatedUser current = SecurityUtils.requireCurrentUser();
        CareerGapPassportEntry existing = passportRepository.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Passport entry not found."));
        if (!current.getId().equals(existing.getUserId())) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Not authorized to edit this entry.");
        }

        if (body.containsKey("category") && str(body.get("category")) != null) existing.setCategory(str(body.get("category")));
        if (body.containsKey("title") && str(body.get("title")) != null) existing.setTitle(str(body.get("title")));
        if (body.containsKey("organization")) existing.setOrganization(str(body.get("organization")));
        if (body.containsKey("startDate")) existing.setStartDate(str(body.get("startDate")));
        if (body.containsKey("endDate")) existing.setEndDate(str(body.get("endDate")));
        if (body.containsKey("isOngoing")) existing.setIsOngoing(Boolean.TRUE.equals(body.get("isOngoing")));
        if (body.containsKey("description") && str(body.get("description")) != null) existing.setDescription(str(body.get("description")));
        if (body.containsKey("skillsDemonstrated")) existing.setSkillsDemonstrated(str(body.get("skillsDemonstrated")));
        if (body.containsKey("evidenceUrl")) existing.setEvidenceUrl(str(body.get("evidenceUrl")));
        passportRepository.save(existing);

        return Map.of("message", "Passport entry updated", "entry", existing);
    }

    @DeleteMapping({"/{id}", "/entries/{id}"})
    @Transactional
    public Map<String, Object> deleteEntry(@PathVariable String id) {
        AuthenticatedUser current = SecurityUtils.requireCurrentUser();
        CareerGapPassportEntry existing = passportRepository.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Passport entry not found."));
        if (!current.getId().equals(existing.getUserId())) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Not authorized.");
        }
        passportRepository.delete(existing);
        refreshReadiness(current.getId());
        return Map.of("message", "Entry deleted");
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

