package com.careerbridge.jobs;

import com.careerbridge.ai.JobMatchScore;
import com.careerbridge.ai.JobMatchScoreRepository;
import com.careerbridge.applications.JobApplication;
import com.careerbridge.applications.JobApplicationRepository;
import com.careerbridge.config.ApiException;
import com.careerbridge.notifications.NotificationService;
import com.careerbridge.profiles.Profile;
import com.careerbridge.profiles.ProfileRepository;
import com.careerbridge.security.AuthenticatedUser;
import com.careerbridge.security.SecurityUtils;
import org.springframework.http.HttpStatus;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;

@RestController
@RequestMapping("/api/jobs")
public class JobsController {

    private final JobRepository jobRepository;
    private final ProfileRepository profileRepository;
    private final SavedJobRepository savedJobRepository;
    private final JobApplicationRepository jobApplicationRepository;
    private final JobMatchScoreRepository jobMatchScoreRepository;
    private final NotificationService notificationService;
    private final com.careerbridge.infrastructure.DomainEventPublisher domainEventPublisher;

    public JobsController(
            JobRepository jobRepository,
            ProfileRepository profileRepository,
            SavedJobRepository savedJobRepository,
            JobApplicationRepository jobApplicationRepository,
            JobMatchScoreRepository jobMatchScoreRepository,
            NotificationService notificationService,
            com.careerbridge.infrastructure.DomainEventPublisher domainEventPublisher
    ) {
        this.jobRepository = jobRepository;
        this.profileRepository = profileRepository;
        this.savedJobRepository = savedJobRepository;
        this.jobApplicationRepository = jobApplicationRepository;
        this.jobMatchScoreRepository = jobMatchScoreRepository;
        this.notificationService = notificationService;
        this.domainEventPublisher = domainEventPublisher;
    }

    @GetMapping
    public Map<String, Object> listJobs(
            @RequestParam(required = false) String search,
            @RequestParam(required = false) String workMode,
            @RequestParam(required = false) String employmentType,
            @RequestParam(required = false) String isReturnship,
            @RequestParam(required = false) String location,
            @RequestParam(defaultValue = "ACTIVE") String status,
            @RequestParam(defaultValue = "1") int page,
            @RequestParam(defaultValue = "20") int limit
    ) {
        AuthenticatedUser current = SecurityUtils.getOptionalCurrentUser();

        List<Job> all = "ALL".equalsIgnoreCase(status)
                ? jobRepository.findAllByOrderByCreatedAtDesc()
                : jobRepository.findByStatusOrderByCreatedAtDesc(status);

        String q = search != null ? search.trim().toLowerCase() : "";
        String locFilter = location != null ? location.trim().toLowerCase() : "";

        List<Job> filtered = all.stream().filter(job -> {
            if (!q.isEmpty()) {
                boolean matches = containsIgnoreCase(job.getTitle(), q)
                        || containsIgnoreCase(job.getCompanyName(), q)
                        || containsIgnoreCase(job.getRequiredSkills(), q)
                        || containsIgnoreCase(job.getLocation(), q);
                if (!matches) return false;
            }
            if (workMode != null && !workMode.isBlank() && !"ALL".equalsIgnoreCase(workMode)
                    && !workMode.equalsIgnoreCase(job.getWorkMode())) {
                return false;
            }
            if (employmentType != null && !employmentType.isBlank() && !"ALL".equalsIgnoreCase(employmentType)
                    && !employmentType.equalsIgnoreCase(job.getEmploymentType())) {
                return false;
            }
            if ("true".equalsIgnoreCase(isReturnship) && !Boolean.TRUE.equals(job.getIsReturnship())) {
                return false;
            }
            if (!locFilter.isEmpty() && !containsIgnoreCase(job.getLocation(), locFilter)) {
                return false;
            }
            return true;
        }).toList();

        int safePage = Math.max(1, page);
        int safeLimit = Math.max(1, Math.min(100, limit));
        int fromIdx = Math.min((safePage - 1) * safeLimit, filtered.size());
        int toIdx = Math.min(fromIdx + safeLimit, filtered.size());
        List<Job> pageSlice = filtered.subList(fromIdx, toIdx);

        Set<String> savedIds = current == null ? Set.of() : savedJobRepository.findByUserIdOrderBySavedAtDesc(current.getId())
                .stream().map(SavedJob::getJobId).collect(Collectors.toSet());
        Map<String, JobApplication> userApps = current == null ? Map.of() : jobApplicationRepository.findByUserIdOrderByAppliedAtDesc(current.getId())
                .stream().collect(Collectors.toMap(JobApplication::getJobId, a -> a, (a, b) -> a));
        Map<String, Integer> matchScores = current == null ? Map.of() : jobMatchScoreRepository.findByUserIdOrderByMatchScoreDesc(current.getId())
                .stream().collect(Collectors.toMap(JobMatchScore::getJobId, JobMatchScore::getMatchScore, (a, b) -> a));

        List<String> employerIds = pageSlice.stream().map(Job::getEmployerId).distinct().toList();
        Map<String, Profile> employerProfiles = employerIds.isEmpty() ? Map.of() : profileRepository.findByUserIdIn(employerIds)
                .stream().collect(Collectors.toMap(Profile::getUserId, p -> p, (a, b) -> a));

        List<Map<String, Object>> formatted = new ArrayList<>();
        for (Job job : pageSlice) {
            formatted.add(toJobDto(job, employerProfiles.get(job.getEmployerId()), savedIds, userApps, matchScores));
        }

        return Map.of(
                "jobs", formatted,
                "pagination", Map.of(
                        "total", filtered.size(),
                        "page", safePage,
                        "limit", safeLimit,
                        "totalPages", (int) Math.ceil((double) filtered.size() / safeLimit)
                )
        );
    }

    @GetMapping("/my/applications")
    public Map<String, Object> myApplications() {
        AuthenticatedUser current = SecurityUtils.requireCurrentUser();
        List<JobApplication> apps = jobApplicationRepository.findByUserIdOrderByAppliedAtDesc(current.getId());
        List<Map<String, Object>> result = new ArrayList<>();
        for (JobApplication app : apps) {
            Job job = jobRepository.findById(app.getJobId()).orElse(null);
            Map<String, Object> item = new LinkedHashMap<>();
            item.put("id", app.getId());
            item.put("jobId", app.getJobId());
            item.put("userId", app.getUserId());
            item.put("status", app.getStatus());
            item.put("coverLetter", app.getCoverLetter());
            item.put("includePassport", app.getIncludePassport());
            item.put("resumeUrl", app.getResumeUrl());
            item.put("employerNotes", app.getEmployerNotes());
            item.put("appliedAt", app.getAppliedAt());
            item.put("updatedAt", app.getUpdatedAt());
            item.put("job", job);
            result.add(item);
        }
        return Map.of("applications", result);
    }

    @GetMapping("/my/saved")
    public Map<String, Object> mySavedJobs() {
        AuthenticatedUser current = SecurityUtils.requireCurrentUser();
        List<SavedJob> saved = savedJobRepository.findByUserIdOrderBySavedAtDesc(current.getId());
        List<Map<String, Object>> result = new ArrayList<>();
        for (SavedJob s : saved) {
            Job job = jobRepository.findById(s.getJobId()).orElse(null);
            Map<String, Object> item = new LinkedHashMap<>();
            item.put("id", s.getId());
            item.put("userId", s.getUserId());
            item.put("jobId", s.getJobId());
            item.put("savedAt", s.getSavedAt());
            item.put("job", job);
            result.add(item);
        }
        return Map.of("savedJobs", result);
    }

    @GetMapping("/{id}")
    public Map<String, Object> getJob(@PathVariable String id) {
        AuthenticatedUser current = SecurityUtils.getOptionalCurrentUser();
        Job job = jobRepository.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Job not found."));
        Profile employer = profileRepository.findByUserId(job.getEmployerId()).orElse(null);

        Set<String> savedIds = current == null ? Set.of()
                : savedJobRepository.findByUserIdAndJobId(current.getId(), id).isPresent() ? Set.of(id) : Set.of();
        Map<String, JobApplication> userApps = new LinkedHashMap<>();
        if (current != null) {
            jobApplicationRepository.findByJobIdAndUserId(id, current.getId())
                    .ifPresent(app -> userApps.put(id, app));
        }
        Map<String, Integer> matchScores = new LinkedHashMap<>();
        if (current != null) {
            jobMatchScoreRepository.findByUserIdAndJobId(current.getId(), id)
                    .ifPresent(score -> matchScores.put(id, score.getMatchScore()));
        }
        return Map.of("job", toJobDto(job, employer, savedIds, userApps, matchScores));
    }

    @PostMapping("/{id}/apply")
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    public Map<String, Object> applyToJob(@PathVariable String id, @RequestBody(required = false) Map<String, Object> body) {
        AuthenticatedUser current = SecurityUtils.requireCurrentUser();
        if (!"RETURNER".equalsIgnoreCase(current.getRole())) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Only returner accounts can apply to jobs.");
        }

        Job job = jobRepository.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Job not found."));
        if (!"ACTIVE".equalsIgnoreCase(job.getStatus())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "This job is no longer accepting applications.");
        }
        if (jobApplicationRepository.findByJobIdAndUserId(id, current.getId()).isPresent()) {
            throw new ApiException(HttpStatus.CONFLICT, "You have already applied for this position.");
        }

        Map<String, Object> payload = body == null ? Map.of() : body;
        JobApplication application = new JobApplication();
        application.setJobId(id);
        application.setUserId(current.getId());
        application.setCoverLetter(payload.get("coverLetter") != null ? payload.get("coverLetter").toString() : null);
        application.setIncludePassport(payload.get("includePassport") == null || Boolean.TRUE.equals(payload.get("includePassport")));
        application.setResumeUrl(payload.get("resumeUrl") != null ? payload.get("resumeUrl").toString() : null);
        application.setStatus("APPLIED");
        jobApplicationRepository.save(application);

        notificationService.createNotification(
                job.getEmployerId(),
                "New Candidate Application: " + job.getTitle(),
                "A returning candidate (" + current.getEmail() + ") applied for " + job.getTitle() + ".",
                "APPLICATION",
                "Job Applications",
                "RECRUITER",
                current.getId(),
                current.getEmail(),
                "EMPLOYER"
        );
        notificationService.createNotification(
                current.getId(),
                "Application Submitted: " + job.getTitle(),
                "Your application for " + job.getTitle() + " at " + job.getCompanyName() + " was submitted.",
                "APPLICATION",
                "Job Opportunities",
                "CAREER_BREAK",
                job.getEmployerId(),
                job.getCompanyName(),
                "RETURNER"
        );
        domainEventPublisher.publish(
                "careerbridge.application.submitted",
                current.getId(),
                "APPLICATION_SUBMITTED",
                Map.of("applicationId", application.getId(), "jobId", id, "companyName", job.getCompanyName())
        );

        return Map.of("message", "Application submitted successfully", "application", application);
    }

    @PostMapping("/{id}/save")
    @Transactional
    public Map<String, Object> toggleSave(@PathVariable String id) {
        AuthenticatedUser current = SecurityUtils.requireCurrentUser();
        var existing = savedJobRepository.findByUserIdAndJobId(current.getId(), id);
        if (existing.isPresent()) {
            savedJobRepository.delete(existing.get());
            return Map.of("saved", false, "message", "Removed from saved jobs");
        }
        SavedJob saved = new SavedJob();
        saved.setUserId(current.getId());
        saved.setJobId(id);
        savedJobRepository.save(saved);
        return Map.of("saved", true, "message", "Job saved");
    }

    private Map<String, Object> toJobDto(
            Job job,
            Profile employerProfile,
            Set<String> savedIds,
            Map<String, JobApplication> userApps,
            Map<String, Integer> matchScores
    ) {
        Map<String, Object> map = new LinkedHashMap<>();
        map.put("id", job.getId());
        map.put("employerId", job.getEmployerId());
        map.put("title", job.getTitle());
        map.put("companyName", job.getCompanyName());
        map.put("companyLogo", job.getCompanyLogo());
        map.put("description", job.getDescription());
        map.put("responsibilities", job.getResponsibilities());
        map.put("requirements", job.getRequirements());
        map.put("requiredSkills", job.getRequiredSkills());
        map.put("location", job.getLocation());
        map.put("workMode", job.getWorkMode());
        map.put("employmentType", job.getEmploymentType());
        map.put("isReturnship", job.getIsReturnship());
        map.put("minExperienceYears", job.getMinExperienceYears());
        map.put("salaryRange", job.getSalaryRange());
        map.put("applicationDeadline", job.getApplicationDeadline());
        map.put("status", job.getStatus());
        map.put("adminRemarks", job.getAdminRemarks());
        map.put("createdAt", job.getCreatedAt());
        map.put("updatedAt", job.getUpdatedAt());
        map.put("_count", Map.of("applications", jobApplicationRepository.countByJobId(job.getId())));

        if (employerProfile != null) {
            map.put("employer", Map.of(
                    "profile", Map.of(
                            "fullName", employerProfile.getFullName(),
                            "headline", employerProfile.getHeadline() != null ? employerProfile.getHeadline() : ""
                    )
            ));
        }

        JobApplication app = userApps.get(job.getId());
        map.put("isSaved", savedIds.contains(job.getId()));
        map.put("hasApplied", app != null);
        map.put("applicationStatus", app != null ? app.getStatus() : null);
        map.put("applicationId", app != null ? app.getId() : null);
        if (matchScores.containsKey(job.getId())) {
            map.put("aiMatchScore", matchScores.get(job.getId()));
        }
        return map;
    }

    private boolean containsIgnoreCase(String field, String needle) {
        return field != null && field.toLowerCase().contains(needle);
    }
}
