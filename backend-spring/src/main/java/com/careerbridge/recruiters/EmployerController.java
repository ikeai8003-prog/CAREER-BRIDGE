package com.careerbridge.recruiters;

import com.careerbridge.ai.CareerInterviewSession;
import com.careerbridge.ai.CareerInterviewSessionRepository;
import com.careerbridge.applications.JobApplication;
import com.careerbridge.applications.JobApplicationRepository;
import com.careerbridge.common.JsonUtils;
import com.careerbridge.common.ResponseMapper;
import com.careerbridge.companies.Company;
import com.careerbridge.companies.CompanyRepository;
import com.careerbridge.config.ApiException;
import com.careerbridge.jobs.Job;
import com.careerbridge.jobs.JobContentAndDocumentService;
import com.careerbridge.jobs.JobDocument;
import com.careerbridge.jobs.JobRepository;
import com.careerbridge.notifications.NotificationService;
import com.careerbridge.profiles.CareerGapPassportEntry;
import com.careerbridge.profiles.OrganizationProfileRevisionService;
import com.careerbridge.profiles.PassportRepository;
import com.careerbridge.profiles.Profile;
import com.careerbridge.profiles.ProfileRepository;
import com.careerbridge.security.AuthenticatedUser;
import com.careerbridge.security.SecurityUtils;
import com.careerbridge.users.User;
import com.careerbridge.users.UserRepository;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestMethod;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;

@RestController
@RequestMapping("/api/employer")
public class EmployerController {

    private static final Set<String> VALID_APP_STATUSES = Set.of(
            "APPLIED", "SHORTLISTED", "INTERVIEW", "INTERVIEW_SCHEDULED", "OFFER", "OFFERED", "REJECTED", "WITHDRAWN"
    );

    private final JobRepository jobRepository;
    private final JobApplicationRepository jobApplicationRepository;
    private final UserRepository userRepository;
    private final ProfileRepository profileRepository;
    private final PassportRepository passportRepository;
    private final CompanyRepository companyRepository;
    private final NotificationService notificationService;
    private final com.careerbridge.infrastructure.DomainEventPublisher domainEventPublisher;
    private final OrganizationProfileRevisionService profileRevisionService;
    private final JobContentAndDocumentService jobContentAndDocumentService;
    private final CompanyJobConfigurationService companyJobConfigService;

    @org.springframework.beans.factory.annotation.Autowired(required = false)
    private CareerInterviewSessionRepository careerInterviewSessionRepository;

    @org.springframework.beans.factory.annotation.Autowired(required = false)
    private JsonUtils jsonUtils;

    public EmployerController(
            JobRepository jobRepository,
            JobApplicationRepository jobApplicationRepository,
            UserRepository userRepository,
            ProfileRepository profileRepository,
            PassportRepository passportRepository,
            CompanyRepository companyRepository,
            NotificationService notificationService,
            com.careerbridge.infrastructure.DomainEventPublisher domainEventPublisher,
            OrganizationProfileRevisionService profileRevisionService,
            JobContentAndDocumentService jobContentAndDocumentService,
            CompanyJobConfigurationService companyJobConfigService
    ) {
        this.jobRepository = jobRepository;
        this.jobApplicationRepository = jobApplicationRepository;
        this.userRepository = userRepository;
        this.profileRepository = profileRepository;
        this.passportRepository = passportRepository;
        this.companyRepository = companyRepository;
        this.notificationService = notificationService;
        this.domainEventPublisher = domainEventPublisher;
        this.profileRevisionService = profileRevisionService;
        this.jobContentAndDocumentService = jobContentAndDocumentService;
        this.companyJobConfigService = companyJobConfigService;
    }

    @GetMapping("/verification-status")
    public Map<String, Object> getVerificationStatus() {
        AuthenticatedUser current = SecurityUtils.requireCurrentUser();
        Company company = companyRepository.findByOwnerUserId(current.getId()).orElse(null);
        String compStatus = company != null && company.getVerificationStatus() != null
                ? company.getVerificationStatus().trim().toUpperCase()
                : "PENDING";
        if ("REJECTED".equalsIgnoreCase(compStatus)) {
            String remarks = company != null ? company.getVerificationRemarks() : null;
            String reasonMsg = (remarks != null && !remarks.isBlank()) ? " Reason: " + remarks.trim() : "";
            throw new ApiException(
                    HttpStatus.FORBIDDEN,
                    "Your recruiter registration has been rejected by the CareerBridge administration team. You cannot access your recruiter account. Please contact the administrator for further clarification." + reasonMsg,
                    Map.of(
                            "code", "RECRUITER_REJECTED",
                            "verificationStatus", "REJECTED",
                            "rejectionReason", remarks != null ? remarks : "",
                            "rejectionTimestamp", company != null && company.getVerifiedAt() != null ? company.getVerifiedAt().toString() : ""
                    )
            );
        }
        boolean isVerified = "VERIFIED".equalsIgnoreCase(compStatus) || "APPROVED".equalsIgnoreCase(compStatus);
        return Map.of(
                "status", compStatus,
                "verificationStatus", compStatus,
                "isVerified", isVerified,
                "verificationRemarks", company != null && company.getVerificationRemarks() != null ? company.getVerificationRemarks() : "",
                "verifiedAt", company != null && company.getVerifiedAt() != null ? company.getVerifiedAt().toString() : ""
        );
    }

    @GetMapping("/metrics")
    public Map<String, Object> getMetrics() {
        AuthenticatedUser current = SecurityUtils.requireCurrentUser();
        requireVerifiedCompany(current.getId());
        List<Job> employerJobs = jobRepository.findByEmployerIdOrderByCreatedAtDesc(current.getId());
        List<String> jobIds = employerJobs.stream().map(Job::getId).toList();
        long activeJobs = employerJobs.stream().filter(j -> "ACTIVE".equalsIgnoreCase(j.getStatus())).count();
        long totalApplicants = jobIds.isEmpty() ? 0 : jobApplicationRepository.countByJobIdIn(jobIds);
        long shortlistedCount = jobIds.isEmpty() ? 0 : jobApplicationRepository.countByJobIdInAndStatus(jobIds, "SHORTLISTED");
        long interviewCount = jobIds.isEmpty() ? 0 : jobApplicationRepository.countByJobIdInAndStatus(jobIds, "INTERVIEW");
        long offerCount = jobIds.isEmpty() ? 0 : jobApplicationRepository.countByJobIdInAndStatus(jobIds, "OFFER");

        Map<String, Object> metrics = new LinkedHashMap<>();
        metrics.put("totalJobs", employerJobs.size());
        metrics.put("activeJobs", activeJobs);
        metrics.put("totalApplicants", totalApplicants);
        metrics.put("shortlistedCount", shortlistedCount);
        metrics.put("interviewCount", interviewCount);
        metrics.put("offerCount", offerCount);
        return Map.of("metrics", metrics);
    }

    @GetMapping("/jobs")
    public Map<String, Object> listEmployerJobs() {
        AuthenticatedUser current = SecurityUtils.requireCurrentUser();
        List<Job> jobs = jobRepository.findByEmployerIdOrderByCreatedAtDesc(current.getId());
        Map<String, JobDocument> docsByJob = jobContentAndDocumentService.getDocumentsByJobIds(
                jobs.stream().map(Job::getId).toList()
        );
        List<Map<String, Object>> result = new ArrayList<>();
        for (Job job : jobs) {
            Map<String, Object> map = jobContentAndDocumentService.enrichJobMap(job, docsByJob.get(job.getId()));
            map.put("_count", Map.of("applications", jobApplicationRepository.countByJobId(job.getId())));
            result.add(map);
        }
        return Map.of("jobs", result);
    }

    @PostMapping("/jobs")
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    public Map<String, Object> createJob(@RequestBody Map<String, Object> body) {
        AuthenticatedUser current = SecurityUtils.requireCurrentUser();
        ensureRecruiterOrAdmin(current);

        // Enforce approved company profile derived strictly from authenticated recruiter (ignore client-supplied companyName/companyId)
        Company approvedCompany = companyJobConfigService.requireApprovedCompanyForJobPosting(current);

        String rawJobRole = str(body.get("jobRole"));
        String rawTitle = str(body.get("title"));
        String description = body.get("description") != null ? body.get("description").toString() : null;
        String location = str(body.get("location"));
        boolean hasSkills = (body.get("requiredSkills") != null && !body.get("requiredSkills").toString().trim().isEmpty())
                || (body.get("requiredSkillsList") instanceof java.util.Collection<?> c && !c.isEmpty());

        if (description == null || description.trim().isEmpty() || !hasSkills || location == null) {
            throw new ApiException(HttpStatus.BAD_REQUEST,
                    "Description, required skills, and location are required.");
        }

        CompanyJobConfigurationService.ValidatedRoleAndTitle validated =
                companyJobConfigService.validateActiveSelections(approvedCompany.getId(), rawJobRole, rawTitle);

        Job job = new Job();
        job.setEmployerId(current.getId());
        job.setCompanyId(approvedCompany.getId());
        job.setCompanyName(approvedCompany.getName());
        job.setJobRole(validated.jobRole());
        job.setTitle(validated.jobTitle());
        job.setLocation(location);
        job.setWorkMode(str(body.get("workMode")) != null ? str(body.get("workMode")) : "HYBRID");
        job.setEmploymentType(str(body.get("employmentType")) != null ? str(body.get("employmentType")) : "RETURNERSHIP");
        job.setSalaryRange(str(body.get("salaryRange")));
        String requestedStatus = str(body.get("status"));
        String targetStatus = requestedStatus != null ? requestedStatus.toUpperCase() : "ACTIVE";
        if (!Set.of("ACTIVE", "DRAFT").contains(targetStatus)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "New job status must be ACTIVE or DRAFT.");
        }
        job.setStatus(targetStatus);

        jobContentAndDocumentService.applyJobPayload(job, body, false);
        job = jobRepository.save(job);
        jobContentAndDocumentService.linkDocumentToJob(job, current, body.get("documentId"), body.get("removeDocument"));

        JobDocument linkedDoc = jobContentAndDocumentService.getDocumentsByJobIds(List.of(job.getId())).get(job.getId());
        if ("ACTIVE".equals(targetStatus)) {
            domainEventPublisher.publish(
                    "careerbridge.job.posted",
                    current.getId(),
                    "JOB_POSTED",
                    Map.of("jobId", job.getId(), "title", job.getTitle(), "jobRole", job.getJobRole(), "companyName", approvedCompany.getName())
            );
        }

        String msg = "DRAFT".equals(targetStatus) ? "Job saved as draft" : "Job posting published";
        return Map.of("message", msg, "job", jobContentAndDocumentService.enrichJobMap(job, linkedDoc));
    }

    @PutMapping("/jobs/{id}")
    @Transactional
    public Map<String, Object> updateJob(@PathVariable String id, @RequestBody Map<String, Object> body) {
        AuthenticatedUser current = SecurityUtils.requireCurrentUser();
        Job job = jobRepository.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Job not found."));
        ensureOwnsJobOrAdmin(current, job);

        Company company = companyJobConfigService.findRecruiterCompany(job.getEmployerId());
        if (!"ADMIN".equalsIgnoreCase(current.getRole())) {
            company = companyJobConfigService.requireApprovedCompanyForJobPosting(current);
        }
        if (company != null) {
            job.setCompanyId(company.getId());
            job.setCompanyName(company.getName());
        }

        if (body.containsKey("jobRole") || body.containsKey("title")) {
            String targetRole = body.containsKey("jobRole") ? str(body.get("jobRole")) : job.getJobRole();
            String targetTitle = body.containsKey("title") ? str(body.get("title")) : job.getTitle();
            if (company != null) {
                var validated = companyJobConfigService.validateActiveSelections(company.getId(), targetRole, targetTitle);
                job.setJobRole(validated.jobRole());
                job.setTitle(validated.jobTitle());
            } else {
                if (targetRole != null) job.setJobRole(targetRole);
                if (targetTitle != null) job.setTitle(targetTitle);
            }
        }
        if (body.containsKey("location") && str(body.get("location")) != null) job.setLocation(str(body.get("location")));
        if (body.containsKey("workMode") && str(body.get("workMode")) != null) job.setWorkMode(str(body.get("workMode")));
        if (body.containsKey("employmentType") && str(body.get("employmentType")) != null) job.setEmploymentType(str(body.get("employmentType")));
        if (body.containsKey("salaryRange")) job.setSalaryRange(str(body.get("salaryRange")));
        if (body.containsKey("status") && str(body.get("status")) != null) {
            String nextStatus = str(body.get("status")).toUpperCase();
            if (!Set.of("ACTIVE", "DRAFT", "PAUSED", "CLOSED").contains(nextStatus)) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "Invalid job status. Must be ACTIVE, DRAFT, PAUSED, or CLOSED.");
            }
            if ("ACTIVE".equals(nextStatus) && !"ADMIN".equalsIgnoreCase(current.getRole())) {
                companyJobConfigService.requireApprovedCompanyForJobPosting(current);
            }
            job.setStatus(nextStatus);
        }

        jobContentAndDocumentService.applyJobPayload(job, body, true);
        job = jobRepository.save(job);
        jobContentAndDocumentService.linkDocumentToJob(job, current, body.get("documentId"), body.get("removeDocument"));

        JobDocument linkedDoc = jobContentAndDocumentService.getDocumentsByJobIds(List.of(job.getId())).get(job.getId());
        return Map.of("message", "Job updated", "job", jobContentAndDocumentService.enrichJobMap(job, linkedDoc));
    }

    // =========================================================================
    // COMPANY-SPECIFIC JOB ROLE & JOB TITLE CONFIGURATION
    // =========================================================================

    @GetMapping("/job-configs")
    public Map<String, Object> getJobConfigurations(
            @RequestParam(value = "type", required = false) String type,
            @RequestParam(value = "activeOnly", defaultValue = "false") boolean activeOnly
    ) {
        AuthenticatedUser current = SecurityUtils.requireCurrentUser();
        ensureRecruiterOrAdmin(current);
        return companyJobConfigService.getConfigurationOverview(current, type, activeOnly);
    }

    @PostMapping("/job-configs")
    @ResponseStatus(HttpStatus.CREATED)
    public Map<String, Object> createJobConfig(@RequestBody Map<String, Object> body) {
        AuthenticatedUser current = SecurityUtils.requireCurrentUser();
        ensureRecruiterOrAdmin(current);
        CompanyJobConfig saved = companyJobConfigService.createManualOption(
                current,
                str(body.get("configType")),
                str(body.get("name"))
        );
        return Map.of("message", "Configuration option added.", "item", saved);
    }

    @PostMapping("/job-configs/bulk")
    @ResponseStatus(HttpStatus.CREATED)
    @SuppressWarnings("unchecked")
    public Map<String, Object> confirmJobConfigImport(@RequestBody Map<String, Object> body) {
        AuthenticatedUser current = SecurityUtils.requireCurrentUser();
        ensureRecruiterOrAdmin(current);
        List<String> items = body.get("items") instanceof List<?> rawList
                ? rawList.stream().filter(java.util.Objects::nonNull).map(Object::toString).toList()
                : List.of();
        return companyJobConfigService.bulkConfirmSave(
                current,
                str(body.get("configType")),
                items,
                str(body.get("sourceDocumentName"))
        );
    }

    @PostMapping("/job-configs/extract")
    public Map<String, Object> extractJobConfigFromDocument(
            @RequestParam("file") MultipartFile file,
            @RequestParam("configType") String configType
    ) {
        AuthenticatedUser current = SecurityUtils.requireCurrentUser();
        ensureRecruiterOrAdmin(current);
        return companyJobConfigService.extractFromDocument(current, configType, file);
    }

    @PutMapping("/job-configs/{id}")
    public Map<String, Object> updateJobConfig(@PathVariable String id, @RequestBody Map<String, Object> body) {
        AuthenticatedUser current = SecurityUtils.requireCurrentUser();
        ensureRecruiterOrAdmin(current);
        Boolean active = body.containsKey("isActive")
                ? (Boolean.TRUE.equals(body.get("isActive")) || "true".equalsIgnoreCase(String.valueOf(body.get("isActive"))))
                : null;
        CompanyJobConfig updated = companyJobConfigService.updateConfig(
                current,
                id,
                body.containsKey("name") ? str(body.get("name")) : null,
                active
        );
        return Map.of("message", "Configuration option updated.", "item", updated);
    }

    @DeleteMapping("/job-configs/{id}")
    public Map<String, Object> deleteJobConfig(@PathVariable String id) {
        AuthenticatedUser current = SecurityUtils.requireCurrentUser();
        ensureRecruiterOrAdmin(current);
        companyJobConfigService.deleteConfig(current, id);
        return Map.of("message", "Configuration option deleted.");
    }

    @RequestMapping(value = "/jobs/{id}/status", method = {RequestMethod.PUT, RequestMethod.PATCH})
    @Transactional
    public Map<String, Object> updateJobStatus(@PathVariable String id, @RequestBody Map<String, Object> body) {
        AuthenticatedUser current = SecurityUtils.requireCurrentUser();
        Job job = jobRepository.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Job not found."));
        ensureOwnsJobOrAdmin(current, job);
        String status = str(body.get("status"));
        if (status == null) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "status is required.");
        }
        String normalized = status.toUpperCase();
        if (!Set.of("ACTIVE", "DRAFT", "PAUSED", "CLOSED").contains(normalized)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Invalid status. Allowed: ACTIVE, DRAFT, PAUSED, CLOSED.");
        }
        if ("ACTIVE".equals(normalized) && !"ADMIN".equalsIgnoreCase(current.getRole())) {
            Company company = companyJobConfigService.requireApprovedCompanyForJobPosting(current);
            job.setCompanyId(company.getId());
            job.setCompanyName(company.getName());
        }
        job.setStatus(normalized);
        job = jobRepository.save(job);
        JobDocument linkedDoc = jobContentAndDocumentService.getDocumentsByJobIds(List.of(job.getId())).get(job.getId());
        return Map.of("message", "Job status updated", "job", jobContentAndDocumentService.enrichJobMap(job, linkedDoc));
    }

    @DeleteMapping("/jobs/{id}")
    @Transactional
    public Map<String, Object> deleteJob(@PathVariable String id) {
        AuthenticatedUser current = SecurityUtils.requireCurrentUser();
        Job job = jobRepository.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Job not found."));
        ensureOwnsJobOrAdmin(current, job);
        jobContentAndDocumentService.deleteDocumentsForJob(id);
        jobRepository.delete(job);
        return Map.of("message", "Job deleted");
    }

    @PostMapping("/jobs/documents")
    @ResponseStatus(HttpStatus.CREATED)
    public Map<String, Object> uploadJobDocumentDraft(
            @RequestParam("file") MultipartFile file,
            @RequestParam(value = "jobId", required = false) String jobId
    ) {
        AuthenticatedUser current = SecurityUtils.requireCurrentUser();
        ensureRecruiterOrAdmin(current);
        Job existingJob = null;
        if (jobId != null && !jobId.isBlank()) {
            existingJob = jobRepository.findById(jobId)
                    .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Job not found."));
            ensureOwnsJobOrAdmin(current, existingJob);
        }
        JobDocument doc = jobContentAndDocumentService.uploadJobDocument(file, current, existingJob != null ? existingJob.getId() : null, existingJob);
        return Map.of(
                "message", "Job description document uploaded successfully.",
                "document", jobContentAndDocumentService.toDocumentMetadata(doc)
        );
    }

    @PostMapping("/jobs/{id}/document")
    @ResponseStatus(HttpStatus.CREATED)
    public Map<String, Object> uploadDocumentForExistingJob(
            @PathVariable String id,
            @RequestParam("file") MultipartFile file
    ) {
        AuthenticatedUser current = SecurityUtils.requireCurrentUser();
        ensureRecruiterOrAdmin(current);
        Job job = jobRepository.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Job not found."));
        ensureOwnsJobOrAdmin(current, job);
        JobDocument doc = jobContentAndDocumentService.uploadJobDocument(file, current, job.getId(), job);
        return Map.of(
                "message", "Job description document uploaded and linked to job.",
                "document", jobContentAndDocumentService.toDocumentMetadata(doc)
        );
    }

    @GetMapping("/jobs/documents/{docId}")
    public ResponseEntity<byte[]> streamRecruiterDocument(
            @PathVariable String docId,
            @RequestParam(value = "disposition", defaultValue = "inline") String disposition
    ) {
        AuthenticatedUser current = SecurityUtils.requireCurrentUser();
        ensureRecruiterOrAdmin(current);
        boolean inline = !"attachment".equalsIgnoreCase(disposition);
        return jobContentAndDocumentService.streamDocumentForOwner(docId, current, inline);
    }

    @DeleteMapping("/jobs/documents/{docId}")
    @Transactional
    public Map<String, Object> deleteRecruiterDocument(@PathVariable String docId) {
        AuthenticatedUser current = SecurityUtils.requireCurrentUser();
        ensureRecruiterOrAdmin(current);
        jobContentAndDocumentService.deleteDocumentById(docId, current);
        return Map.of("message", "Uploaded job description document deleted.");
    }

    @DeleteMapping("/jobs/{id}/document")
    @Transactional
    public Map<String, Object> deleteJobDocument(@PathVariable String id) {
        AuthenticatedUser current = SecurityUtils.requireCurrentUser();
        Job job = jobRepository.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Job not found."));
        ensureOwnsJobOrAdmin(current, job);
        jobContentAndDocumentService.deleteDocumentsForJob(id);
        return Map.of("message", "Job description document removed.");
    }

    @GetMapping("/jobs/{id}/applicants")
    public Map<String, Object> getApplicants(@PathVariable String id) {
        AuthenticatedUser current = SecurityUtils.requireCurrentUser();
        Job job = jobRepository.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Job not found."));
        ensureOwnsJobOrAdmin(current, job);

        List<JobApplication> apps = jobApplicationRepository.findByJobIdOrderByAppliedAtDesc(id);
        List<Map<String, Object>> applicants = new ArrayList<>();
        for (JobApplication app : apps) {
            User applicantUser = userRepository.findById(app.getUserId()).orElse(null);
            Profile applicantProfile = profileRepository.findByUserId(app.getUserId()).orElse(null);
            List<CareerGapPassportEntry> passportEntries = Boolean.TRUE.equals(app.getIncludePassport())
                    ? passportRepository.findByUserIdOrderBySortOrderAscCreatedAtDesc(app.getUserId())
                    : List.of();

            Map<String, Object> userMap = new LinkedHashMap<>();
            if (applicantUser != null) {
                userMap.put("id", applicantUser.getId());
                userMap.put("email", applicantUser.getEmail());
                userMap.put("role", applicantUser.getRole());
                userMap.put("profile", ResponseMapper.profileMap(applicantProfile));
                userMap.put("passportEntries", passportEntries);
                userMap.put("sharedInterviewReports", loadConsentedInterviewReports(applicantUser.getId()));
            }

            Map<String, Object> appMap = new LinkedHashMap<>();
            appMap.put("id", app.getId());
            appMap.put("jobId", app.getJobId());
            appMap.put("userId", app.getUserId());
            appMap.put("status", app.getStatus());
            appMap.put("coverLetter", app.getCoverLetter());
            appMap.put("includePassport", app.getIncludePassport());
            appMap.put("resumeUrl", app.getResumeUrl());
            appMap.put("employerNotes", app.getEmployerNotes());
            appMap.put("appliedAt", app.getAppliedAt());
            appMap.put("updatedAt", app.getUpdatedAt());
            appMap.put("user", userMap);
            applicants.add(appMap);
        }

        return Map.of("job", job, "applicants", applicants);
    }

    @RequestMapping(value = "/applications/{id}/status", method = {RequestMethod.PUT, RequestMethod.PATCH})
    @Transactional
    public Map<String, Object> updateApplicationStatus(@PathVariable String id, @RequestBody Map<String, Object> body) {
        AuthenticatedUser current = SecurityUtils.requireCurrentUser();
        String status = str(body.get("status"));
        if (status == null || !VALID_APP_STATUSES.contains(status.toUpperCase())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Invalid status");
        }
        String normalized = status.toUpperCase();
        String employerNotes = str(body.get("employerNotes"));

        JobApplication app = jobApplicationRepository.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Application not found."));
        Job job = jobRepository.findById(app.getJobId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Associated job not found."));
        ensureOwnsJobOrAdmin(current, job);

        app.setStatus(normalized);
        if (employerNotes != null) {
            app.setEmployerNotes(employerNotes);
        }
        jobApplicationRepository.save(app);

        notificationService.createNotification(
                app.getUserId(),
                null,
                "Job Opportunities",
                "Application Update: " + job.getTitle(),
                "Your application status at " + job.getCompanyName() + " changed to " + normalized + ".",
                "APPLICATION",
                app.getId(),
                current.getId(),
                job.getCompanyName(),
                "RETURNER"
        );
        domainEventPublisher.publish(
                "careerbridge.application.status_changed",
                current.getId(),
                "APPLICATION_STATUS_CHANGED",
                Map.of("applicationId", id, "jobId", job.getId(), "status", normalized, "candidateId", app.getUserId())
        );

        return Map.of("message", "Status updated", "application", app);
    }

    @GetMapping("/interviews")
    public Map<String, Object> getInterviews() {
        AuthenticatedUser current = SecurityUtils.requireCurrentUser();
        List<Job> employerJobs = jobRepository.findByEmployerIdOrderByCreatedAtDesc(current.getId());
        Map<String, Job> jobById = employerJobs.stream().collect(Collectors.toMap(Job::getId, j -> j));
        List<Map<String, Object>> interviews = new ArrayList<>();

        for (Job job : employerJobs) {
            List<JobApplication> apps = jobApplicationRepository.findByJobIdOrderByAppliedAtDesc(job.getId());
            for (JobApplication app : apps) {
                if ("SHORTLISTED".equals(app.getStatus()) || "INTERVIEW".equals(app.getStatus()) || "OFFER".equals(app.getStatus())) {
                    User u = userRepository.findById(app.getUserId()).orElse(null);
                    Profile p = profileRepository.findByUserId(app.getUserId()).orElse(null);
                    Map<String, Object> row = new LinkedHashMap<>();
                    row.put("id", app.getId());
                    row.put("jobId", app.getJobId());
                    row.put("userId", app.getUserId());
                    row.put("status", app.getStatus());
                    row.put("employerNotes", app.getEmployerNotes());
                    row.put("updatedAt", app.getUpdatedAt());
                    row.put("job", Map.of("id", job.getId(), "title", job.getTitle(), "companyName", job.getCompanyName()));
                    row.put("user", Map.of(
                            "id", app.getUserId(),
                            "email", u != null ? u.getEmail() : "",
                            "profile", ResponseMapper.profileMap(p)
                    ));
                    interviews.add(row);
                }
            }
        }
        return Map.of("interviews", interviews);
    }

    @PostMapping("/interviews")
    @Transactional
    public Map<String, Object> scheduleInterview(@RequestBody Map<String, Object> body) {
        AuthenticatedUser current = SecurityUtils.requireCurrentUser();
        String applicationId = str(body.get("applicationId"));
        String interviewDate = str(body.get("interviewDate"));
        String interviewTime = str(body.get("interviewTime"));
        if (applicationId == null || interviewDate == null || interviewTime == null) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Application ID, date, and time are required.");
        }
        JobApplication app = jobApplicationRepository.findById(applicationId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Application not found."));
        Job job = jobRepository.findById(app.getJobId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Job not found."));
        ensureOwnsJobOrAdmin(current, job);

        String interviewType = str(body.get("interviewType")) != null ? str(body.get("interviewType")) : "Video";
        String meetingLink = str(body.get("meetingLink")) != null ? str(body.get("meetingLink")) : "https://meet.google.com/crb-interview";
        String notes = str(body.get("notes"));
        app.setStatus("INTERVIEW_SCHEDULED");
        app.setEmployerNotes("Interview: " + interviewType + " on " + interviewDate + " at " + interviewTime
                + ". Link: " + meetingLink + ". Notes: " + (notes != null ? notes : ""));
        jobApplicationRepository.save(app);

        notificationService.createNotification(
                app.getUserId(),
                null,
                "Interviews",
                "Interview Scheduled: " + job.getTitle(),
                interviewType + " interview scheduled on " + interviewDate + " at " + interviewTime + ".",
                "INTERVIEW",
                app.getId(),
                current.getId(),
                job.getCompanyName(),
                "RETURNER"
        );

        Map<String, Object> interview = new LinkedHashMap<>();
        interview.put("applicationId", applicationId);
        interview.put("date", interviewDate);
        interview.put("time", interviewTime);
        interview.put("type", interviewType);
        interview.put("meetingLink", meetingLink);
        interview.put("notes", notes);
        interview.put("application", app);
        return Map.of(
                "message", "Interview scheduled successfully and invitation dispatched to candidate.",
                "interview", interview
        );
    }

    @GetMapping("/candidates/{userId}/passport")
    public Map<String, Object> getCandidatePassport(@PathVariable String userId) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ApiException(HttpStatus.FORBIDDEN, "Candidate profile is private or not found."));
        Profile p = profileRepository.findByUserId(userId).orElse(null);
        if (p != null && "PRIVATE".equalsIgnoreCase(p.getProfileVisibility())) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Candidate profile is private or not found.");
        }
        List<CareerGapPassportEntry> entries = passportRepository.findByUserIdOrderBySortOrderAscCreatedAtDesc(userId);
        Map<String, Object> candidate = new LinkedHashMap<>();
        candidate.put("id", user.getId());
        candidate.put("email", user.getEmail());
        candidate.put("profile", ResponseMapper.profileMap(p));
        candidate.put("passportEntries", entries);
        candidate.put("sharedInterviewReports", loadConsentedInterviewReports(userId));
        return Map.of("candidate", candidate);
    }

    @GetMapping("/candidates")
    public Map<String, Object> searchCandidates(
            @RequestParam(required = false) String search,
            @RequestParam(required = false) String skill,
            @RequestParam(required = false) String workPreference
    ) {
        List<User> returners = userRepository.findByRoleOrderByCreatedAtDesc("RETURNER");
        String searchLower = search != null ? search.trim().toLowerCase() : "";
        String skillLower = skill != null ? skill.trim().toLowerCase() : "";

        List<Map<String, Object>> candidates = new ArrayList<>();
        for (User u : returners) {
            if (!"ACTIVE".equalsIgnoreCase(u.getStatus())) continue;
            Profile p = profileRepository.findByUserId(u.getId()).orElse(null);
            if (p == null || "PRIVATE".equalsIgnoreCase(p.getProfileVisibility())) continue;
            if (workPreference != null && !workPreference.isBlank() && !"ALL".equalsIgnoreCase(workPreference)
                    && !workPreference.equalsIgnoreCase(p.getWorkPreference())) {
                continue;
            }
            if (!searchLower.isEmpty()) {
                boolean matches = contains(p.getFullName(), searchLower)
                        || contains(p.getSkills(), searchLower)
                        || contains(p.getTargetRole(), searchLower)
                        || contains(p.getPreviousRole(), searchLower);
                if (!matches) continue;
            }
            if (!skillLower.isEmpty() && !contains(p.getSkills(), skillLower)) {
                continue;
            }

            List<CareerGapPassportEntry> entries = passportRepository.findByUserIdOrderBySortOrderAscCreatedAtDesc(u.getId());
            Map<String, Object> candidate = new LinkedHashMap<>(ResponseMapper.profileMap(p));
            Map<String, Object> userInfo = new LinkedHashMap<>();
            userInfo.put("id", u.getId());
            userInfo.put("email", u.getEmail());
            userInfo.put("passportEntries", entries);
            userInfo.put("sharedInterviewReports", loadConsentedInterviewReports(u.getId()));
            candidate.put("user", userInfo);
            candidates.add(candidate);
        }
        return Map.of("candidates", candidates);
    }

    @GetMapping({"/company", "/profile", "/settings/profile"})
    public Map<String, Object> getCompany() {
        AuthenticatedUser current = SecurityUtils.requireCurrentUser();
        Profile profile = profileRepository.findByUserId(current.getId()).orElse(null);
        Company company = companyRepository.findByOwnerUserId(current.getId()).orElseGet(() -> {
            Company fallback = new Company();
            fallback.setOwnerUserId(current.getId());
            fallback.setName(profile != null && profile.getHeadline() != null
                    ? profile.getHeadline().replace("Hiring Partner @ ", "")
                    : "Partner Organization");
            fallback.setDescription(profile != null ? profile.getBio() : null);
            return companyRepository.save(fallback);
        });
        return profileRevisionService.getCompanyProfileState(company, profile);
    }

    @RequestMapping(value = {"/company", "/company/revisions", "/profile", "/settings/profile"}, method = {RequestMethod.PUT, RequestMethod.POST})
    @Transactional
    public Map<String, Object> updateCompany(@RequestBody Map<String, Object> body) {
        AuthenticatedUser current = SecurityUtils.requireCurrentUser();
        requireVerifiedCompany(current.getId());
        Profile profile = profileRepository.findByUserId(current.getId()).orElse(null);
        Company company = companyRepository.findByOwnerUserId(current.getId()).orElseGet(() -> {
            Company c = new Company();
            c.setOwnerUserId(current.getId());
            c.setName("Partner Organization");
            return companyRepository.save(c);
        });
        if (!current.getId().equals(company.getOwnerUserId())) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Not authorized to modify another organization's company profile.");
        }
        String submitterName = profile != null && profile.getFullName() != null
                ? profile.getFullName()
                : current.getEmail();
        return profileRevisionService.submitCompanyRevision(company, current, submitterName, body);
    }

    private Company requireVerifiedCompany(String userId) {
        Company company = companyRepository.findByOwnerUserId(userId).orElse(null);
        String compStatus = company != null && company.getVerificationStatus() != null
                ? company.getVerificationStatus().trim().toUpperCase()
                : null;
        if ("REJECTED".equalsIgnoreCase(compStatus)) {
            String remarks = company != null ? company.getVerificationRemarks() : null;
            String reasonMsg = (remarks != null && !remarks.isBlank()) ? " Reason: " + remarks.trim() : "";
            throw new ApiException(
                    HttpStatus.FORBIDDEN,
                    "Your recruiter registration has been rejected by the CareerBridge administration team. You cannot access your recruiter account. Please contact the administrator for further clarification." + reasonMsg,
                    Map.of(
                            "code", "RECRUITER_REJECTED",
                            "verificationStatus", "REJECTED",
                            "rejectionReason", remarks != null ? remarks : "",
                            "rejectionTimestamp", company != null && company.getVerifiedAt() != null ? company.getVerifiedAt().toString() : ""
                    )
            );
        }
        if ("SUSPENDED".equalsIgnoreCase(compStatus)) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Your recruiter account has been suspended by administration. Access denied.",
                    Map.of("code", "RECRUITER_SUSPENDED", "verificationStatus", "SUSPENDED"));
        }
        return company;
    }

    private void ensureOwnsJobOrAdmin(AuthenticatedUser current, Job job) {
        if (!current.getId().equals(job.getEmployerId()) && !"ADMIN".equalsIgnoreCase(current.getRole())) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Not authorized.");
        }
    }

    private void ensureRecruiterOrAdmin(AuthenticatedUser current) {
        String role = current.getRole() != null ? current.getRole().toUpperCase() : "";
        if (!"EMPLOYER".equals(role) && !"ADMIN".equals(role)) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Only authorized recruiters can manage job postings or documents.");
        }
    }

    private boolean contains(String field, String needle) {
        return field != null && field.toLowerCase().contains(needle);
    }

    private String str(Object o) {
        if (o == null) return null;
        String s = o.toString().trim();
        return s.isEmpty() ? null : s;
    }

    private List<Map<String, Object>> loadConsentedInterviewReports(String userId) {
        if (careerInterviewSessionRepository == null || userId == null) {
            return List.of();
        }
        return careerInterviewSessionRepository
                .findByUserIdAndShareWithHrConsentTrueAndStatusOrderByCreatedAtDesc(userId, "COMPLETED")
                .stream()
                .map(s -> {
                    Map<String, Object> row = new LinkedHashMap<>();
                    row.put("sessionId", s.getId());
                    row.put("targetRole", s.getTargetRole());
                    row.put("overallScore", s.getOverallScore());
                    row.put("consentUpdatedAt", s.getConsentUpdatedAt());
                    row.put("completedAt", s.getUpdatedAt());
                    row.put("evaluation", (jsonUtils != null && s.getEvaluationJson() != null)
                            ? jsonUtils.parseMap(s.getEvaluationJson())
                            : null);
                    return row;
                })
                .toList();
    }
}
