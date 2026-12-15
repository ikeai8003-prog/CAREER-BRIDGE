package com.careerbridge.jobs;

import com.careerbridge.ai.JobMatchScore;
import com.careerbridge.ai.JobMatchScoreRepository;
import com.careerbridge.applications.JobApplication;
import com.careerbridge.applications.JobApplicationRepository;
import com.careerbridge.companies.Company;
import com.careerbridge.companies.CompanyRepository;
import com.careerbridge.config.ApiException;
import com.careerbridge.notifications.NotificationService;
import com.careerbridge.profiles.Profile;
import com.careerbridge.profiles.ProfileRepository;
import com.careerbridge.recruiters.CompanyJobConfigurationService;
import com.careerbridge.security.AuthenticatedUser;
import com.careerbridge.security.SecurityUtils;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.time.Instant;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.util.stream.Collectors;

@RestController
@RequestMapping("/api/jobs")
public class JobsController {

    private static final Pattern NUMBER_PATTERN = Pattern.compile("(\\d+(?:\\.\\d+)?)");

    private final JobRepository jobRepository;
    private final ProfileRepository profileRepository;
    private final SavedJobRepository savedJobRepository;
    private final JobApplicationRepository jobApplicationRepository;
    private final JobMatchScoreRepository jobMatchScoreRepository;
    private final NotificationService notificationService;
    private final com.careerbridge.infrastructure.DomainEventPublisher domainEventPublisher;
    private final JobContentAndDocumentService jobContentAndDocumentService;
    private final CompanyRepository companyRepository;
    private final CompanyJobConfigurationService companyJobConfigurationService;

    public JobsController(
            JobRepository jobRepository,
            ProfileRepository profileRepository,
            SavedJobRepository savedJobRepository,
            JobApplicationRepository jobApplicationRepository,
            JobMatchScoreRepository jobMatchScoreRepository,
            NotificationService notificationService,
            com.careerbridge.infrastructure.DomainEventPublisher domainEventPublisher,
            JobContentAndDocumentService jobContentAndDocumentService,
            CompanyRepository companyRepository,
            CompanyJobConfigurationService companyJobConfigurationService
    ) {
        this.jobRepository = jobRepository;
        this.profileRepository = profileRepository;
        this.savedJobRepository = savedJobRepository;
        this.jobApplicationRepository = jobApplicationRepository;
        this.jobMatchScoreRepository = jobMatchScoreRepository;
        this.notificationService = notificationService;
        this.domainEventPublisher = domainEventPublisher;
        this.jobContentAndDocumentService = jobContentAndDocumentService;
        this.companyRepository = companyRepository;
        this.companyJobConfigurationService = companyJobConfigurationService;
    }

    @GetMapping
    public Map<String, Object> listJobs(
            @RequestParam(required = false) String search,
            @RequestParam(required = false) String q,
            @RequestParam(required = false) String workMode,
            @RequestParam(required = false) String employmentType,
            @RequestParam(required = false) String isReturnship,
            @RequestParam(required = false) String careerBreakFriendly,
            @RequestParam(required = false) String partTimeAvailable,
            @RequestParam(required = false) String flexibleWorkingHours,
            @RequestParam(required = false) String experienceLevel,
            @RequestParam(required = false) String department,
            @RequestParam(required = false) String location,
            @RequestParam(required = false) String salaryRange,
            @RequestParam(defaultValue = "ACTIVE") String status,
            @RequestParam(defaultValue = "1") int page,
            @RequestParam(defaultValue = "100") int limit
    ) {
        AuthenticatedUser current = SecurityUtils.getOptionalCurrentUser();
        boolean isAdminUser = current != null && "ADMIN".equalsIgnoreCase(current.getRole());

        Instant now = Instant.now();
        List<Job> all = "ALL".equalsIgnoreCase(status)
                ? jobRepository.findAllByOrderByCreatedAtDesc()
                : ("ACTIVE".equalsIgnoreCase(status)
                        ? companyJobConfigurationService.filterEligibleJobsForCandidates(jobRepository.findEligibleActiveJobs(now), now)
                        : jobRepository.findByStatusOrderByCreatedAtDesc(status));

        List<Company> allCompanies = companyRepository.findAll();
        Map<String, Company> companyById = new LinkedHashMap<>();
        Map<String, Company> companyByOwnerId = new LinkedHashMap<>();
        for (Company company : allCompanies) {
            if (company.getId() != null) companyById.put(company.getId(), company);
            if (company.getOwnerUserId() != null) companyByOwnerId.put(company.getOwnerUserId(), company);
        }

        String rawSearch = firstNonBlank(search, q);
        String searchQuery = rawSearch != null ? rawSearch.trim().toLowerCase(Locale.ROOT) : "";
        String locFilter = location != null ? location.trim().toLowerCase(Locale.ROOT) : "";
        String deptFilter = department != null ? department.trim().toLowerCase(Locale.ROOT) : "";
        String salaryFilter = salaryRange != null ? salaryRange.trim().toLowerCase(Locale.ROOT) : "";
        String expFilter = experienceLevel != null ? experienceLevel.trim().toUpperCase(Locale.ROOT) : "";

        List<Job> filtered = all.stream().filter(job -> {
            Company company = resolveCompany(job, companyById, companyByOwnerId);

            // Candidate discovery enforces ACTIVE status, non-expired deadline, and approved company
            if ((!isAdminUser || "ACTIVE".equalsIgnoreCase(status))
                    && !companyJobConfigurationService.isJobEligibleForCandidates(job, company, null, now)) {
                return false;
            }

            if (!searchQuery.isEmpty()) {
                String canonicalCompanyName = company != null && company.getName() != null && !company.getName().isBlank()
                        ? company.getName()
                        : job.getCompanyName();
                boolean matches = containsIgnoreCase(job.getTitle(), searchQuery)
                        || containsIgnoreCase(job.getJobRole(), searchQuery)
                        || containsIgnoreCase(job.getDepartment(), searchQuery)
                        || containsIgnoreCase(canonicalCompanyName, searchQuery)
                        || containsIgnoreCase(job.getRequiredSkills(), searchQuery)
                        || containsIgnoreCase(job.getLocation(), searchQuery)
                        || containsIgnoreCase(stripHtmlTags(job.getDescription()), searchQuery);
                if (!matches) return false;
            }
            if (workMode != null && !workMode.isBlank() && !"ALL".equalsIgnoreCase(workMode)
                    && !workMode.equalsIgnoreCase(job.getWorkMode())) {
                return false;
            }
            if (employmentType != null && !employmentType.isBlank() && !"ALL".equalsIgnoreCase(employmentType)) {
                if ("PART_TIME".equalsIgnoreCase(employmentType)) {
                    boolean partTimeMatch = "PART_TIME".equalsIgnoreCase(job.getEmploymentType())
                            || Boolean.TRUE.equals(job.getPartTimeAvailable());
                    if (!partTimeMatch) return false;
                } else if (!employmentType.equalsIgnoreCase(job.getEmploymentType())) {
                    return false;
                }
            }
            if ("true".equalsIgnoreCase(isReturnship)) {
                boolean returnshipMatch = Boolean.TRUE.equals(job.getIsReturnship())
                        || "RETURNERSHIP".equalsIgnoreCase(job.getEmploymentType());
                if (!returnshipMatch) return false;
            }
            if ("true".equalsIgnoreCase(careerBreakFriendly)) {
                boolean friendlyMatch = Boolean.TRUE.equals(job.getCareerBreakFriendly())
                        || Boolean.TRUE.equals(job.getIsReturnship())
                        || Boolean.TRUE.equals(job.getMaternityReturnerFriendly());
                if (!friendlyMatch) return false;
            }
            if ("true".equalsIgnoreCase(partTimeAvailable)) {
                boolean partTimeMatch = Boolean.TRUE.equals(job.getPartTimeAvailable())
                        || "PART_TIME".equalsIgnoreCase(job.getEmploymentType());
                if (!partTimeMatch) return false;
            }
            if ("true".equalsIgnoreCase(flexibleWorkingHours)) {
                if (!Boolean.TRUE.equals(job.getFlexibleWorkingHours())) return false;
            }
            if (!deptFilter.isEmpty() && !"all".equalsIgnoreCase(deptFilter)) {
                if (!containsIgnoreCase(job.getDepartment(), deptFilter) && !containsIgnoreCase(job.getJobRole(), deptFilter)) {
                    return false;
                }
            }
            if (!locFilter.isEmpty() && !"all".equalsIgnoreCase(locFilter)) {
                boolean locMatches = containsIgnoreCase(job.getLocation(), locFilter)
                        || ("remote".equals(locFilter) && "REMOTE".equalsIgnoreCase(job.getWorkMode()));
                if (!locMatches) return false;
            }
            if (!expFilter.isEmpty() && !"ALL".equals(expFilter)) {
                if (!matchesExperienceLevel(job, expFilter)) return false;
            }
            if (!salaryFilter.isEmpty() && !"all".equalsIgnoreCase(salaryFilter)) {
                if (!containsIgnoreCase(job.getSalaryRange(), salaryFilter)) return false;
            }
            return true;
        }).toList();

        int safePage = Math.max(1, page);
        int safeLimit = Math.max(1, Math.min(200, limit));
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
        Map<String, JobDocument> docsByJob = jobContentAndDocumentService.getDocumentsByJobIds(
                pageSlice.stream().map(Job::getId).toList()
        );

        List<Map<String, Object>> formatted = new ArrayList<>();
        for (Job job : pageSlice) {
            Company company = resolveCompany(job, companyById, companyByOwnerId);
            formatted.add(toJobDto(job, company, docsByJob.get(job.getId()), employerProfiles.get(job.getEmployerId()), savedIds, userApps, matchScores));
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
        List<String> jobIds = apps.stream().map(JobApplication::getJobId).distinct().toList();
        Map<String, JobDocument> docsByJob = jobIds.isEmpty() ? Map.of() : jobContentAndDocumentService.getDocumentsByJobIds(jobIds);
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
            if (job != null) {
                Map<String, Object> jobMap = jobContentAndDocumentService.enrichJobMap(job, docsByJob.get(job.getId()));
                applyCanonicalCompanyName(jobMap, job, resolveSingleCompany(job));
                item.put("job", jobMap);
            } else {
                item.put("job", null);
            }
            result.add(item);
        }
        return Map.of("applications", result);
    }

    @GetMapping("/my/saved")
    public Map<String, Object> mySavedJobs() {
        AuthenticatedUser current = SecurityUtils.requireCurrentUser();
        List<SavedJob> saved = savedJobRepository.findByUserIdOrderBySavedAtDesc(current.getId());
        List<String> jobIds = saved.stream().map(SavedJob::getJobId).distinct().toList();
        Map<String, JobDocument> docsByJob = jobIds.isEmpty() ? Map.of() : jobContentAndDocumentService.getDocumentsByJobIds(jobIds);
        List<Map<String, Object>> result = new ArrayList<>();
        for (SavedJob s : saved) {
            Job job = jobRepository.findById(s.getJobId()).orElse(null);
            Map<String, Object> item = new LinkedHashMap<>();
            item.put("id", s.getId());
            item.put("userId", s.getUserId());
            item.put("jobId", s.getJobId());
            item.put("savedAt", s.getSavedAt());
            if (job != null) {
                Map<String, Object> jobMap = jobContentAndDocumentService.enrichJobMap(job, docsByJob.get(job.getId()));
                applyCanonicalCompanyName(jobMap, job, resolveSingleCompany(job));
                item.put("job", jobMap);
            } else {
                item.put("job", null);
            }
            result.add(item);
        }
        return Map.of("savedJobs", result);
    }

    @GetMapping("/{id}")
    public Map<String, Object> getJob(@PathVariable String id) {
        AuthenticatedUser current = SecurityUtils.getOptionalCurrentUser();
        Job job = jobRepository.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Job not found."));
        Company company = resolveSingleCompany(job);

        boolean canViewUnpublished = current != null
                && ("ADMIN".equalsIgnoreCase(current.getRole()) || current.getId().equals(job.getEmployerId()));
        if (!canViewUnpublished) {
            if (!"ACTIVE".equalsIgnoreCase(job.getStatus())
                    || (job.getApplicationDeadline() != null && job.getApplicationDeadline().isBefore(Instant.now()))
                    || (company != null && !companyJobConfigurationService.isCompanyProfileApproved(company))) {
                throw new ApiException(HttpStatus.NOT_FOUND, "This job posting is no longer active or available.");
            }
        }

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
        JobDocument doc = jobContentAndDocumentService.getDocumentsByJobIds(List.of(id)).get(id);
        return Map.of("job", toJobDto(job, company, doc, employer, savedIds, userApps, matchScores));
    }

    @GetMapping("/{id}/document")
    public ResponseEntity<byte[]> getJobDocument(
            @PathVariable String id,
            @RequestParam(value = "disposition", defaultValue = "inline") String disposition
    ) {
        AuthenticatedUser current = SecurityUtils.requireCurrentUser();
        Job job = jobRepository.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Job not found."));
        boolean inline = !"attachment".equalsIgnoreCase(disposition);
        return jobContentAndDocumentService.streamDocumentForJob(job, current, inline);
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
        if (job.getApplicationDeadline() != null && job.getApplicationDeadline().isBefore(Instant.now())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "The application deadline for this job has passed.");
        }
        Company company = resolveSingleCompany(job);
        if (company != null && !companyJobConfigurationService.isCompanyProfileApproved(company)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "This job is temporarily unavailable while the company profile is under review.");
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


        String displayCompanyName =
                company != null
                && company.getName() != null
                && !company.getName().isBlank()
                ? company.getName()
                : (job.getCompanyName() != null
                    ? job.getCompanyName()
                    : "the company");

        // Notify employer about the new application
        notificationService.createNotification(
                job.getEmployerId(),
                null,
                "Job Applications",
                "New Candidate Application: " + job.getTitle(),
                "A returning candidate (" + current.getEmail()
                        + ") applied for " + job.getTitle() + ".",
                "APPLICATION",
                application.getId(),
                current.getId(),
                current.getEmail()
        );

        // Notify candidate that the application was submitted
        notificationService.createNotification(
                current.getId(),
                null,
                "Job Opportunities",
                "Application Submitted: " + job.getTitle(),
                "Your application for " + job.getTitle()
                        + " at " + displayCompanyName + " was submitted.",
                "APPLICATION",
                application.getId(),
                job.getEmployerId(),
                displayCompanyName
        );

        // Publish application event
        domainEventPublisher.publish(
                "careerbridge.application.submitted",
                current.getId(),
                "APPLICATION_SUBMITTED",
                Map.of(
                        "applicationId", application.getId(),
                        "jobId", id,
                        "companyName", displayCompanyName
                )
        );

        domainEventPublisher.publish(
                "careerbridge.application.submitted",
                current.getId(),
                "APPLICATION_SUBMITTED",
                Map.of("applicationId", application.getId(), "jobId", id, "companyName", displayCompanyName)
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
            Company company,
            JobDocument doc,
            Profile employerProfile,
            Set<String> savedIds,
            Map<String, JobApplication> userApps,
            Map<String, Integer> matchScores
    ) {
        Map<String, Object> map = jobContentAndDocumentService.enrichJobMap(job, doc);
        applyCanonicalCompanyName(map, job, company);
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

    private Company resolveCompany(Job job, Map<String, Company> companyById, Map<String, Company> companyByOwnerId) {
        if (job.getCompanyId() != null && companyById.containsKey(job.getCompanyId())) {
            return companyById.get(job.getCompanyId());
        }
        if (job.getEmployerId() != null) {
            return companyByOwnerId.get(job.getEmployerId());
        }
        return null;
    }

    private Company resolveSingleCompany(Job job) {
        if (job.getCompanyId() != null && !job.getCompanyId().isBlank()) {
            Company byId = companyRepository.findById(job.getCompanyId()).orElse(null);
            if (byId != null) return byId;
        }
        if (job.getEmployerId() != null && !job.getEmployerId().isBlank()) {
            return companyRepository.findByOwnerUserId(job.getEmployerId()).orElse(null);
        }
        return null;
    }

    private void applyCanonicalCompanyName(Map<String, Object> map, Job job, Company company) {
        if (company != null && company.getName() != null && !company.getName().isBlank()) {
            map.put("companyId", company.getId());
            map.put("companyName", company.getName());
            if (company.getLogoUrl() != null && !company.getLogoUrl().isBlank()) {
                map.put("companyLogo", company.getLogoUrl());
            }
        } else if (job.getCompanyName() != null) {
            map.put("companyName", job.getCompanyName());
        }
    }

    private boolean matchesExperienceLevel(Job job, String expFilter) {
        Integer years = job.getMinExperienceYears();
        if (years == null && job.getRequiredExperience() != null) {
            Matcher m = NUMBER_PATTERN.matcher(job.getRequiredExperience());
            if (m.find()) {
                try {
                    years = (int) Math.floor(Double.parseDouble(m.group(1)));
                } catch (NumberFormatException ignored) {
                    years = null;
                }
            }
        }
        // Do not hide jobs whose experience metadata is missing when filtering softly unless strict bucket mismatches
        if (years == null) return true;
        return switch (expFilter) {
            case "ENTRY", "FRESHER", "0-2" -> years <= 2;
            case "MID", "2-5", "JUNIOR" -> years >= 1 && years <= 5;
            case "SENIOR", "5+" -> years >= 5;
            default -> true;
        };
    }

    private String firstNonBlank(String a, String b) {
        if (a != null && !a.trim().isEmpty()) return a;
        if (b != null && !b.trim().isEmpty()) return b;
        return null;
    }

    private String stripHtmlTags(String html) {
        if (html == null) return null;
        return html.replaceAll("<[^>]*>", " ").replaceAll("\\s+", " ").trim();
    }

    private boolean containsIgnoreCase(String field, String needle) {
        return field != null && field.toLowerCase(Locale.ROOT).contains(needle);
    }
}
