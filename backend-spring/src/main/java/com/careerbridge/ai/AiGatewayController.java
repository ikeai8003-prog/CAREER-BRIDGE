package com.careerbridge.ai;

import com.careerbridge.applications.JobApplication;
import com.careerbridge.applications.JobApplicationRepository;
import com.careerbridge.common.JsonUtils;
import com.careerbridge.config.ApiException;
import com.careerbridge.config.AppProperties;
import com.careerbridge.jobs.Job;
import com.careerbridge.jobs.JobRepository;
import com.careerbridge.profiles.Profile;
import com.careerbridge.profiles.ProfileRepository;
import com.careerbridge.recruiters.CompanyJobConfigurationService;
import com.careerbridge.resumes.ResumeDocument;
import com.careerbridge.resumes.ResumeDocumentRepository;
import com.careerbridge.security.AuthenticatedUser;
import com.careerbridge.security.SecurityUtils;
import org.springframework.http.HttpStatus;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.nio.file.Path;
import java.nio.file.Paths;
import java.time.Instant;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

@RestController
@RequestMapping("/api/ai")
public class AiGatewayController {

    private final AiBridgeService aiBridgeService;
    private final ProfileRepository profileRepository;
    private final JobRepository jobRepository;
    private final JobApplicationRepository jobApplicationRepository;
    private final ResumeDocumentRepository resumeDocumentRepository;
    private final CandidateSkillAnalysisRepository skillAnalysisRepository;

    @org.springframework.beans.factory.annotation.Autowired(required = false)
    private CareerAiService careerAiService;
    private final JobMatchScoreRepository jobMatchScoreRepository;
    private final CompanyJobConfigurationService companyJobConfigurationService;
    private final AppProperties appProperties;
    private final JsonUtils jsonUtils;

    public AiGatewayController(
            AiBridgeService aiBridgeService,
            ProfileRepository profileRepository,
            JobRepository jobRepository,
            JobApplicationRepository jobApplicationRepository,
            ResumeDocumentRepository resumeDocumentRepository,
            CandidateSkillAnalysisRepository skillAnalysisRepository,
            JobMatchScoreRepository jobMatchScoreRepository,
            CompanyJobConfigurationService companyJobConfigurationService,
            AppProperties appProperties,
            JsonUtils jsonUtils
    ) {
        this.aiBridgeService = aiBridgeService;
        this.profileRepository = profileRepository;
        this.jobRepository = jobRepository;
        this.jobApplicationRepository = jobApplicationRepository;
        this.resumeDocumentRepository = resumeDocumentRepository;
        this.skillAnalysisRepository = skillAnalysisRepository;
        this.jobMatchScoreRepository = jobMatchScoreRepository;
        this.companyJobConfigurationService = companyJobConfigurationService;
        this.appProperties = appProperties;
        this.jsonUtils = jsonUtils;
    }

    @GetMapping("/health")
    public Map<String, Object> aiHealth() {
        return aiBridgeService.checkHealth();
    }

    @PostMapping("/parse-resume")
    @Transactional
    @SuppressWarnings("unchecked")
    public Map<String, Object> parseResume(@RequestBody(required = false) Map<String, Object> body) {
        AuthenticatedUser current = SecurityUtils.requireCurrentUser();
        Map<String, Object> req = body == null ? Map.of() : body;

        String resumeDocId = req.get("resumeDocumentId") != null ? req.get("resumeDocumentId").toString() : null;
        String rawText = req.get("resumeText") != null ? req.get("resumeText").toString() : null;
        boolean mergeSkills = Boolean.TRUE.equals(req.get("mergeSkills"));

        ResumeDocument doc = null;
        if (resumeDocId != null && !resumeDocId.isBlank()) {
            doc = resumeDocumentRepository.findById(resumeDocId)
                    .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Resume document not found."));
            if (!current.getId().equals(doc.getUserId()) && !"ADMIN".equalsIgnoreCase(current.getRole())) {
                throw new ApiException(HttpStatus.FORBIDDEN, "Not authorized to parse this resume.");
            }
        } else if (rawText == null || rawText.isBlank()) {
            doc = resumeDocumentRepository.findFirstByUserIdOrderByIsPrimaryDescCreatedAtDesc(current.getId())
                    .orElseThrow(() -> new ApiException(HttpStatus.BAD_REQUEST, "No uploaded resume found. Upload a resume or provide resumeText."));
        }

        Map<String, Object> parsed;
        if (doc != null) {
            Path filePath = Paths.get(appProperties.getStorage().getUploadDir())
                    .toAbsolutePath().normalize().resolve(doc.getStorageKey()).normalize();
            parsed = aiBridgeService.parseResumeFile(filePath, doc.getFileName());
            doc.setParsingStatus("COMPLETED");
            doc.setExtractedTextPreview(parsed.get("textPreview") != null ? parsed.get("textPreview").toString() : null);
            doc.setExtractedSkillsJson(jsonUtils.toJson(parsed.getOrDefault("extractedSkills", List.of())));
            if (parsed.get("experienceYearsEstimate") instanceof Number n) {
                doc.setExperienceYearsEstimate(n.intValue());
            }
            resumeDocumentRepository.save(doc);
        } else {
            parsed = aiBridgeService.parseResumeText(rawText);
        }

        List<String> extractedSkills = parsed.get("extractedSkills") instanceof List<?> l
                ? l.stream().map(Object::toString).toList() : List.of();

        CandidateSkillAnalysis analysis = new CandidateSkillAnalysis();
        analysis.setUserId(current.getId());
        analysis.setResumeDocumentId(doc != null ? doc.getId() : null);
        analysis.setExtractedSkillsJson(jsonUtils.toJson(extractedSkills));
        analysis.setCategoriesJson(jsonUtils.toJson(parsed.getOrDefault("skillCategories", Map.of())));
        analysis.setSeniorityHint(parsed.get("seniorityHint") != null ? parsed.get("seniorityHint").toString() : "Returning Specialist");
        analysis.setSummarySuggestion(parsed.get("summarySuggestion") != null ? parsed.get("summarySuggestion").toString() : null);
        analysis.setModelVersion(parsed.get("modelVersion") != null ? parsed.get("modelVersion").toString() : "nlp-skill-extractor-v1");
        skillAnalysisRepository.save(analysis);

        if (mergeSkills && !extractedSkills.isEmpty()) {
            profileRepository.findByUserId(current.getId()).ifPresent(profile -> {
                Set<String> merged = new LinkedHashSet<>();
                if (profile.getSkills() != null && !profile.getSkills().isBlank()) {
                    for (String s : profile.getSkills().split(",")) {
                        if (!s.isBlank()) merged.add(s.trim());
                    }
                }
                merged.addAll(extractedSkills);
                profile.setSkills(String.join(", ", merged));
                profileRepository.save(profile);
            });
        }

        Map<String, Object> result = new LinkedHashMap<>();
        result.put("message", "Resume analyzed successfully");
        result.put("analysis", analysis);
        result.put("extractedSkills", extractedSkills);
        result.put("parsed", parsed);
        if (doc != null) result.put("document", doc);
        return result;
    }

    @GetMapping("/recommended-jobs")
    @Transactional
    @SuppressWarnings("unchecked")
    public Map<String, Object> getRecommendedJobs() {
        AuthenticatedUser current = SecurityUtils.requireCurrentUser();
        Profile profile = profileRepository.findByUserId(current.getId()).orElse(null);
        Instant now = Instant.now();
        List<Job> activeJobs = companyJobConfigurationService.filterEligibleJobsForCandidates(
                jobRepository.findEligibleActiveJobs(now),
                now
        );

        List<Map<String, Object>> jobPayloads = new ArrayList<>();
        for (Job j : activeJobs) {
            Map<String, Object> jm = new LinkedHashMap<>();
            jm.put("id", j.getId());
            jm.put("title", j.getTitle());
            jm.put("companyName", j.getCompanyName());
            jm.put("description", j.getDescription());
            jm.put("requiredSkills", j.getRequiredSkills());
            jm.put("workMode", j.getWorkMode());
            jm.put("location", j.getLocation());
            jm.put("isReturnship", j.getIsReturnship());
            jm.put("minExperienceYears", j.getMinExperienceYears());
            jobPayloads.add(jm);
        }

        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("userId", current.getId());
        payload.put("candidateSkills", profile != null && profile.getSkills() != null ? profile.getSkills() : "");
        payload.put("targetRole", profile != null && profile.getTargetRole() != null ? profile.getTargetRole() : "");
        payload.put("previousRole", profile != null && profile.getPreviousRole() != null ? profile.getPreviousRole() : "");
        payload.put("bio", profile != null && profile.getBio() != null ? profile.getBio() : "");
        payload.put("yearsExperience", profile != null && profile.getYearsExperience() != null ? profile.getYearsExperience() : 0);
        payload.put("workPreference", profile != null && profile.getWorkPreference() != null ? profile.getWorkPreference() : "HYBRID");
        payload.put("jobs", jobPayloads);

        Map<String, Object> aiResult = aiBridgeService.recommendJobs(payload);
        List<Map<String, Object>> recs = aiResult.get("recommendations") instanceof List<?> l
                ? (List<Map<String, Object>>) l : List.of();

        for (Map<String, Object> r : recs) {
            String jobId = r.get("jobId") != null ? r.get("jobId").toString() : null;
            if (jobId == null) continue;
            JobMatchScore entity = jobMatchScoreRepository.findByUserIdAndJobId(current.getId(), jobId)
                    .orElseGet(() -> {
                        JobMatchScore jms = new JobMatchScore();
                        jms.setUserId(current.getId());
                        jms.setJobId(jobId);
                        return jms;
                    });
            entity.setMatchScore(r.get("matchScore") instanceof Number n ? n.intValue() : 60);
            entity.setSkillOverlapScore(r.get("skillOverlapScore") instanceof Number n ? n.doubleValue() : 0.0);
            entity.setSemanticSimilarity(r.get("semanticSimilarity") instanceof Number n ? n.doubleValue() : 0.0);
            entity.setMatchedSkillsJson(jsonUtils.toJson(r.getOrDefault("matchedSkills", List.of())));
            entity.setMissingSkillsJson(jsonUtils.toJson(r.getOrDefault("missingSkills", List.of())));
            entity.setReasonsJson(jsonUtils.toJson(r.getOrDefault("reasons", List.of())));
            entity.setComputedAt(Instant.now());
            jobMatchScoreRepository.save(entity);
        }

        return aiResult;
    }

    @GetMapping("/jobs/{jobId}/rank-candidates")
    @Transactional
    public Map<String, Object> rankCandidatesForJob(@PathVariable String jobId) {
        AuthenticatedUser current = SecurityUtils.requireCurrentUser();
        if (!"EMPLOYER".equalsIgnoreCase(current.getRole()) && !"ADMIN".equalsIgnoreCase(current.getRole())) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Only employers or administrators can rank job candidates.");
        }
        Job job = jobRepository.findById(jobId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Job not found."));
        if (!current.getId().equals(job.getEmployerId()) && !"ADMIN".equalsIgnoreCase(current.getRole())) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Not authorized for this job posting.");
        }

        List<JobApplication> apps = jobApplicationRepository.findByJobIdOrderByAppliedAtDesc(jobId);
        List<Map<String, Object>> candidatePayloads = new ArrayList<>();
        for (JobApplication app : apps) {
            Profile p = profileRepository.findByUserId(app.getUserId()).orElse(null);
            Map<String, Object> cm = new LinkedHashMap<>();
            cm.put("applicationId", app.getId());
            cm.put("applicationStatus", app.getStatus());
            cm.put("userId", app.getUserId());
            cm.put("fullName", p != null ? p.getFullName() : "Candidate");
            cm.put("skills", p != null && p.getSkills() != null ? p.getSkills() : "");
            cm.put("bio", p != null && p.getBio() != null ? p.getBio() : "");
            cm.put("targetRole", p != null && p.getTargetRole() != null ? p.getTargetRole() : "");
            cm.put("yearsExperience", p != null && p.getYearsExperience() != null ? p.getYearsExperience() : 0);
            cm.put("readinessScore", p != null && p.getReadinessScore() != null ? p.getReadinessScore() : 65);
            candidatePayloads.add(cm);
        }

        Map<String, Object> jobMap = Map.of(
                "id", job.getId(),
                "title", job.getTitle(),
                "description", job.getDescription(),
                "requiredSkills", job.getRequiredSkills(),
                "minExperienceYears", job.getMinExperienceYears() != null ? job.getMinExperienceYears() : 0
        );

        return aiBridgeService.rankCandidates(Map.of("job", jobMap, "candidates", candidatePayloads));
    }

    @PostMapping({"/career-advice", "/chat"})
    public Map<String, Object> careerAdvice(@RequestBody Map<String, Object> body) {
        AuthenticatedUser current = SecurityUtils.requireCurrentUser();
        Profile profile = profileRepository.findByUserId(current.getId()).orElse(null);

        Map<String, Object> payload = new LinkedHashMap<>(body);
        if (profile != null) {
            payload.putIfAbsent("lifeSituation", profile.getLifeSituation());
            payload.putIfAbsent("targetRole", profile.getTargetRole());
            payload.putIfAbsent("skills", profile.getSkills());
            payload.putIfAbsent("yearsExperience", profile.getYearsExperience());
            payload.putIfAbsent("breakDuration", profile.getBreakDuration());
        }
        return aiBridgeService.careerAdvice(payload);
    }

    @PostMapping("/skill-gap")
    public Map<String, Object> skillGap(@RequestBody(required = false) Map<String, Object> body) {
        AuthenticatedUser current = SecurityUtils.requireCurrentUser();
        Profile profile = profileRepository.findByUserId(current.getId()).orElse(null);
        Map<String, Object> payload = new LinkedHashMap<>(body == null ? Map.of() : body);
        if (profile != null && profile.getSkills() != null) {
            payload.putIfAbsent("currentSkills", profile.getSkills());
        }
        String roleUpper = current.getRole() != null ? current.getRole().toUpperCase() : "";
        if (careerAiService != null && ("USER".equals(roleUpper) || "RETURNER".equals(roleUpper))) {
            Map<String, Object> dynamic = careerAiService.dynamicSkillGap(current, payload);
            Map<String, Object> response = new LinkedHashMap<>(dynamic);
            response.put("analysis", dynamic);
            return response;
        }
        return aiBridgeService.skillGap(payload);
    }

    @PostMapping("/interview-prep")
    public Map<String, Object> interviewPrep(@RequestBody Map<String, Object> body) {
        AuthenticatedUser current = SecurityUtils.requireCurrentUser();
        Profile profile = profileRepository.findByUserId(current.getId()).orElse(null);
        Map<String, Object> payload = new LinkedHashMap<>(body);
        if (profile != null) {
            payload.putIfAbsent("targetRole", profile.getTargetRole());
            payload.putIfAbsent("skills", profile.getSkills());
            payload.putIfAbsent("breakDuration", profile.getBreakDuration());
        }
        return aiBridgeService.interviewPrep(payload);
    }
}

