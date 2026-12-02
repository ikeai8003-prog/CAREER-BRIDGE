package com.careerbridge.ai;

import com.careerbridge.common.JsonUtils;
import com.careerbridge.config.AppProperties;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.core.io.FileSystemResource;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Service;
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.util.MultiValueMap;
import org.springframework.web.client.RestClient;

import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

@Service
public class AiBridgeService {

    private static final Logger log = LoggerFactory.getLogger(AiBridgeService.class);

    private final RestClient aiRestClient;
    private final JsonUtils jsonUtils;
    private final AppProperties appProperties;

    public AiBridgeService(RestClient aiRestClient, JsonUtils jsonUtils, AppProperties appProperties) {
        this.aiRestClient = aiRestClient;
        this.jsonUtils = jsonUtils;
        this.appProperties = appProperties;
    }

    @SuppressWarnings("unchecked")
    public Map<String, Object> parseResumeFile(Path filePath, String originalName) {
        if (appProperties.getAi().isEnabled()) {
            try {
                if (filePath != null && Files.exists(filePath)) {
                    MultiValueMap<String, Object> multipart = new LinkedMultiValueMap<>();
                    multipart.add("file", new FileSystemResource(filePath));
                    multipart.add("filename", originalName != null ? originalName : filePath.getFileName().toString());
                    Map<String, Object> resp = aiRestClient.post()
                            .uri("/api/v1/resume/parse")
                            .contentType(MediaType.MULTIPART_FORM_DATA)
                            .body(multipart)
                            .retrieve()
                            .body(Map.class);
                    if (resp != null) return resp;
                }
            } catch (Exception ex) {
                log.warn("FastAPI resume parse unavailable, using fallback extractor: {}", ex.getMessage());
            }
        }
        return fallbackParseResume(filePath);
    }

    public Map<String, Object> parseResumeText(String text) {
        Map<String, Object> resp = postAiJson("/api/v1/resume/extract-skills", Map.of("text", text));
        return resp != null ? resp : fallbackExtractSkills(text);
    }

    public Map<String, Object> recommendJobs(Map<String, Object> payload) {
        Map<String, Object> resp = postAiJson("/api/v1/matching/recommend-jobs", payload);
        return resp != null ? resp : fallbackRecommendJobs(payload);
    }

    public Map<String, Object> rankCandidates(Map<String, Object> payload) {
        Map<String, Object> resp = postAiJson("/api/v1/matching/rank-candidates", payload);
        return resp != null ? resp : fallbackRankCandidates(payload);
    }

    public Map<String, Object> careerAdvice(Map<String, Object> payload) {
        Map<String, Object> resp = postAiJson("/api/v1/assistant/advice", payload);
        if (resp != null) return resp;
        String fallbackAdvice = "Focus on turning your break experiences into concrete leadership/project narratives in your Career Gap Passport, refresh 2 high-demand skills for your target role, and apply to Verified Returnships with flexible onboarding.";
        return Map.of(
                "response", fallbackAdvice,
                "advice", fallbackAdvice,
                "provider", "spring-fallback-advisor",
                "source", "spring-fallback-advisor",
                "suggestions", List.of(
                        "Add 2 transferable project or caregiving milestones in Career Gap Passport",
                        "Refresh core technical/domain tools in Learning Hub",
                        "Apply to high-match returnship openings with your passport attached"
                )
        );
    }

    public Map<String, Object> skillGap(Map<String, Object> payload) {
        Map<String, Object> resp = postAiJson("/api/v1/matching/skill-gap", payload);
        return resp != null ? resp : fallbackSkillGap(payload);
    }

    public Map<String, Object> interviewPrep(Map<String, Object> payload) {
        Map<String, Object> resp = postAiJson("/api/v1/assistant/interview-prep", payload);
        if (resp != null) return resp;
        String role = String.valueOf(payload.getOrDefault("targetRole", "Software / Product Specialist"));
        return Map.of(
                "targetRole", role,
                "source", "spring-fallback-prep",
                "questions", List.of(
                        Map.of("question", "Walk me through a major project you delivered before your career break and the measurable impact.",
                                "tip", "Use STAR: Situation, Task, Action, quantifiable Result."),
                        Map.of("question", "How have you kept your " + role + " skills current during your break?",
                                "tip", "Highlight certifications, open-source/portfolio labs, and transferable planning/stakeholder skills."),
                        Map.of("question", "What onboarding structure helps you ramp up fastest in a 12-week returnship?",
                                "tip", "Mention paired code/design reviews, clear 30/60/90-day milestones, and collaborative documentation.")
                )
        );
    }

    @SuppressWarnings("unchecked")
    private Map<String, Object> postAiJson(String uri, Map<String, Object> payload) {
        if (!appProperties.getAi().isEnabled()) {
            return null;
        }
        try {
            return aiRestClient.post()
                    .uri(uri)
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(payload)
                    .retrieve()
                    .body(Map.class);
        } catch (Exception ex) {
            log.warn("FastAPI {} unavailable, using local fallback: {}", uri, ex.getMessage());
            return null;
        }
    }

    public Map<String, Object> checkHealth() {
        if (!appProperties.getAi().isEnabled()) {
            return Map.of("reachable", false, "enabled", false, "serviceUrl", appProperties.getAi().getServiceUrl());
        }
        try {
            @SuppressWarnings("unchecked")
            Map<String, Object> resp = aiRestClient.get()
                    .uri("/health")
                    .retrieve()
                    .body(Map.class);
            return Map.of("reachable", true, "serviceUrl", appProperties.getAi().getServiceUrl(), "details", resp != null ? resp : Map.of());
        } catch (Exception ex) {
            return Map.of("reachable", false, "serviceUrl", appProperties.getAi().getServiceUrl(), "error", ex.getMessage());
        }
    }

    private Map<String, Object> fallbackParseResume(Path filePath) {
        String text = "";
        if (filePath != null && Files.exists(filePath)) {
            try {
                byte[] bytes = Files.readAllBytes(filePath);
                text = new String(bytes, java.nio.charset.StandardCharsets.UTF_8)
                        .replaceAll("[^\\x20-\\x7E\\r\\n]", " ")
                        .replaceAll("\\s+", " ");
            } catch (Exception ignored) {
            }
        }
        return fallbackExtractSkills(text);
    }

    private Map<String, Object> fallbackExtractSkills(String text) {
        List<String> known = List.of(
                "Java", "Spring Boot", "Python", "FastAPI", "React", "TypeScript", "JavaScript",
                "SQL", "MySQL", "PostgreSQL", "Docker", "Kubernetes", "AWS", "Product Management",
                "Agile", "Scrum", "Data Analysis", "Machine Learning", "Figma", "REST API",
                "Communication", "Leadership", "Project Management", "Testing", "QA"
        );
        String lower = text == null ? "" : text.toLowerCase();
        List<String> found = new ArrayList<>();
        for (String skill : known) {
            if (lower.contains(skill.toLowerCase())) {
                found.add(skill);
            }
        }
        String preview = text == null ? "" : text.substring(0, Math.min(400, text.length()));
        return Map.of(
                "extractedSkills", found,
                "textPreview", preview,
                "experienceYearsEstimate", 2,
                "seniorityHint", found.size() >= 5 ? "Mid-Senior Returner" : "Returning Specialist",
                "source", "spring-fallback-extractor"
        );
    }

    @SuppressWarnings("unchecked")
    private Map<String, Object> fallbackRecommendJobs(Map<String, Object> payload) {
        Set<String> candidateSkills = parseSkillSet(payload.get("candidateSkills"));
        List<Map<String, Object>> jobs = payload.get("jobs") instanceof List<?> l ? (List<Map<String, Object>>) l : List.of();
        List<Map<String, Object>> scored = new ArrayList<>();

        for (Map<String, Object> job : jobs) {
            Set<String> reqSkills = parseSkillSet(job.get("requiredSkills"));
            List<String> matched = new ArrayList<>();
            List<String> missing = new ArrayList<>();
            for (String rs : reqSkills) {
                boolean has = candidateSkills.stream().anyMatch(cs -> cs.equalsIgnoreCase(rs) || cs.toLowerCase().contains(rs.toLowerCase()));
                if (has) matched.add(rs);
                else missing.add(rs);
            }
            // Honest score: share of the job's listed skills she has (0 when nothing matches; no floor, no default).
            int pct = reqSkills.isEmpty() ? 0 : (int) Math.round((matched.size() * 100.0) / reqSkills.size());
            Map<String, Object> item = new LinkedHashMap<>();
            item.put("jobId", job.get("id"));
            item.put("title", job.get("title"));
            item.put("companyName", job.get("companyName"));
            item.put("matchScore", pct);
            item.put("skillOverlapScore", reqSkills.isEmpty() ? 0.0 : (double) matched.size() / reqSkills.size());
            item.put("semanticSimilarity", pct / 100.0);
            item.put("matchedSkills", matched);
            item.put("missingSkills", missing);
            item.put("reasons", List.of(reqSkills.isEmpty()
                    ? "This job does not list required skills"
                    : matched.isEmpty() ? "None of the job's listed skills are in your profile yet"
                    : "Matched " + matched.size() + " of " + reqSkills.size() + " listed skills: " + String.join(", ", matched)));
            scored.add(item);
        }
        scored.sort((a, b) -> Integer.compare((int) b.get("matchScore"), (int) a.get("matchScore")));
        return Map.of("recommendations", scored, "source", "spring-fallback-matcher");
    }

    @SuppressWarnings("unchecked")
    private Map<String, Object> fallbackRankCandidates(Map<String, Object> payload) {
        Map<String, Object> job = payload.get("job") instanceof Map<?, ?> m ? (Map<String, Object>) m : Map.of();
        Set<String> reqSkills = parseSkillSet(job.get("requiredSkills"));
        List<Map<String, Object>> candidates = payload.get("candidates") instanceof List<?> l ? (List<Map<String, Object>>) l : List.of();
        List<Map<String, Object>> ranked = new ArrayList<>();

        for (Map<String, Object> c : candidates) {
            Set<String> candSkills = parseSkillSet(c.get("skills"));
            List<String> matched = new ArrayList<>();
            List<String> missing = new ArrayList<>();
            for (String rs : reqSkills) {
                boolean has = candSkills.stream().anyMatch(cs -> cs.equalsIgnoreCase(rs));
                if (has) matched.add(rs);
                else missing.add(rs);
            }
            // No invented defaults: unknown readiness counts as 0, a job without listed skills gives 0 overlap.
            int readiness = c.get("readinessScore") instanceof Number n ? n.intValue() : 0;
            int overlapPct = reqSkills.isEmpty() ? 0 : (int) Math.round((matched.size() * 100.0) / reqSkills.size());
            int totalScore = (int) Math.min(100, Math.round(overlapPct * 0.75 + readiness * 0.25));

            Map<String, Object> row = new LinkedHashMap<>();
            row.put("userId", c.get("userId"));
            row.put("fullName", c.get("fullName"));
            row.put("matchScore", totalScore);
            row.put("matchedSkills", matched);
            row.put("missingSkills", missing);
            row.put("readinessScore", readiness);
            ranked.add(row);
        }
        ranked.sort((a, b) -> Integer.compare((int) b.get("matchScore"), (int) a.get("matchScore")));
        return Map.of("rankedCandidates", ranked, "source", "spring-fallback-ranker");
    }

    private Map<String, Object> fallbackSkillGap(Map<String, Object> payload) {
        Set<String> current = parseSkillSet(payload.get("currentSkills"));
        Set<String> target = parseSkillSet(payload.get("targetSkills"));
        if (target.isEmpty()) {
            target = Set.of("Communication", "Agile Delivery", "Cloud Fundamentals", "System Design", "AI Literacy");
        }
        List<String> matched = new ArrayList<>();
        List<String> missing = new ArrayList<>();
        for (String t : target) {
            if (current.stream().anyMatch(c -> c.equalsIgnoreCase(t))) matched.add(t);
            else missing.add(t);
        }
        int readiness = target.isEmpty() ? 70 : (int) Math.round((matched.size() * 100.0) / target.size());
        return Map.of(
                "matchedSkills", matched,
                "missingSkills", missing,
                "readinessEstimate", readiness,
                "source", "spring-fallback-gap"
        );
    }

    private Set<String> parseSkillSet(Object raw) {
        if (raw == null) return Set.of();
        if (raw instanceof List<?> list) {
            Set<String> s = new LinkedHashSet<>();
            for (Object item : list) {
                if (item != null && !item.toString().isBlank()) s.add(item.toString().trim());
            }
            return s;
        }
        Set<String> s = new LinkedHashSet<>();
        Arrays.stream(raw.toString().split(","))
                .map(String::trim)
                .filter(v -> !v.isEmpty())
                .forEach(s::add);
        return s;
    }
}
