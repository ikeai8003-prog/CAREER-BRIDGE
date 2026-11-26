package com.careerbridge.recruiters;

import com.careerbridge.applications.JobApplication;
import com.careerbridge.applications.JobApplicationRepository;
import com.careerbridge.common.ResponseMapper;
import com.careerbridge.companies.Company;
import com.careerbridge.companies.CompanyRepository;
import com.careerbridge.config.ApiException;
import com.careerbridge.jobs.Job;
import com.careerbridge.jobs.JobRepository;
import com.careerbridge.notifications.NotificationService;
import com.careerbridge.profiles.CareerGapPassportEntry;
import com.careerbridge.profiles.PassportRepository;
import com.careerbridge.profiles.Profile;
import com.careerbridge.profiles.ProfileRepository;
import com.careerbridge.security.AuthenticatedUser;
import com.careerbridge.security.SecurityUtils;
import com.careerbridge.users.User;
import com.careerbridge.users.UserRepository;
import org.springframework.http.HttpStatus;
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

    public EmployerController(
            JobRepository jobRepository,
            JobApplicationRepository jobApplicationRepository,
            UserRepository userRepository,
            ProfileRepository profileRepository,
            PassportRepository passportRepository,
            CompanyRepository companyRepository,
            NotificationService notificationService,
            com.careerbridge.infrastructure.DomainEventPublisher domainEventPublisher
    ) {
        this.jobRepository = jobRepository;
        this.jobApplicationRepository = jobApplicationRepository;
        this.userRepository = userRepository;
        this.profileRepository = profileRepository;
        this.passportRepository = passportRepository;
        this.companyRepository = companyRepository;
        this.notificationService = notificationService;
        this.domainEventPublisher = domainEventPublisher;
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
        List<Map<String, Object>> result = new ArrayList<>();
        for (Job job : jobs) {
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
            map.put("status", job.getStatus());
            map.put("createdAt", job.getCreatedAt());
            map.put("updatedAt", job.getUpdatedAt());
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
        String title = str(body.get("title"));
        String companyName = str(body.get("companyName"));
        String description = str(body.get("description"));
        String requiredSkills = str(body.get("requiredSkills"));
        String location = str(body.get("location"));

        if (title == null || companyName == null || description == null || requiredSkills == null || location == null) {
            throw new ApiException(HttpStatus.BAD_REQUEST,
                    "Title, company name, description, required skills, and location are required.");
        }

        Job job = new Job();
        job.setEmployerId(current.getId());
        job.setTitle(title);
        job.setCompanyName(companyName);
        job.setDescription(description);
        job.setResponsibilities(str(body.get("responsibilities")));
        job.setRequirements(str(body.get("requirements")));
        job.setRequiredSkills(requiredSkills);
        job.setLocation(location);
        job.setWorkMode(str(body.get("workMode")) != null ? str(body.get("workMode")) : "HYBRID");
        job.setEmploymentType(str(body.get("employmentType")) != null ? str(body.get("employmentType")) : "RETURNERSHIP");
        job.setIsReturnship(body.get("isReturnship") == null || Boolean.TRUE.equals(body.get("isReturnship")));
        job.setMinExperienceYears(body.get("minExperienceYears") instanceof Number n ? n.intValue() : 2);
        job.setSalaryRange(str(body.get("salaryRange")));
        job.setStatus("ACTIVE");
        jobRepository.save(job);
        domainEventPublisher.publish(
                "careerbridge.job.posted",
                current.getId(),
                "JOB_POSTED",
                Map.of("jobId", job.getId(), "title", title, "companyName", companyName)
        );

        return Map.of("message", "Job posting published", "job", job);
    }

    @PutMapping("/jobs/{id}")
    @Transactional
    public Map<String, Object> updateJob(@PathVariable String id, @RequestBody Map<String, Object> body) {
        AuthenticatedUser current = SecurityUtils.requireCurrentUser();
        Job job = jobRepository.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Job not found."));
        ensureOwnsJobOrAdmin(current, job);

        if (body.containsKey("title") && str(body.get("title")) != null) job.setTitle(str(body.get("title")));
        if (body.containsKey("companyName") && str(body.get("companyName")) != null) job.setCompanyName(str(body.get("companyName")));
        if (body.containsKey("description") && str(body.get("description")) != null) job.setDescription(str(body.get("description")));
        if (body.containsKey("responsibilities")) job.setResponsibilities(str(body.get("responsibilities")));
        if (body.containsKey("requirements")) job.setRequirements(str(body.get("requirements")));
        if (body.containsKey("requiredSkills") && str(body.get("requiredSkills")) != null) job.setRequiredSkills(str(body.get("requiredSkills")));
        if (body.containsKey("location") && str(body.get("location")) != null) job.setLocation(str(body.get("location")));
        if (body.containsKey("workMode") && str(body.get("workMode")) != null) job.setWorkMode(str(body.get("workMode")));
        if (body.containsKey("employmentType") && str(body.get("employmentType")) != null) job.setEmploymentType(str(body.get("employmentType")));
        if (body.containsKey("isReturnship")) job.setIsReturnship(Boolean.TRUE.equals(body.get("isReturnship")));
        if (body.containsKey("minExperienceYears") && body.get("minExperienceYears") instanceof Number n) {
            job.setMinExperienceYears(n.intValue());
        }
        if (body.containsKey("salaryRange")) job.setSalaryRange(str(body.get("salaryRange")));
        if (body.containsKey("status") && str(body.get("status")) != null) job.setStatus(str(body.get("status")));
        jobRepository.save(job);

        return Map.of("message", "Job updated", "job", job);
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
        job.setStatus(status.toUpperCase());
        jobRepository.save(job);
        return Map.of("message", "Job status updated", "job", job);
    }

    @DeleteMapping("/jobs/{id}")
    @Transactional
    public Map<String, Object> deleteJob(@PathVariable String id) {
        AuthenticatedUser current = SecurityUtils.requireCurrentUser();
        Job job = jobRepository.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Job not found."));
        ensureOwnsJobOrAdmin(current, job);
        jobRepository.delete(job);
        return Map.of("message", "Job deleted");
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
                "Application Update: " + job.getTitle(),
                "Your application status at " + job.getCompanyName() + " changed to " + normalized + ".",
                "APPLICATION",
                "Job Opportunities",
                "CAREER_BREAK",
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
                "Interview Scheduled: " + job.getTitle(),
                interviewType + " interview scheduled on " + interviewDate + " at " + interviewTime + ".",
                "INTERVIEW",
                "Interviews",
                "CAREER_BREAK",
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
            candidate.put("user", Map.of("id", u.getId(), "email", u.getEmail(), "passportEntries", entries));
            candidates.add(candidate);
        }
        return Map.of("candidates", candidates);
    }

    @GetMapping("/company")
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
        return Map.of("company", company, "profile", ResponseMapper.profileMap(profile));
    }

    @PutMapping("/company")
    @Transactional
    public Map<String, Object> updateCompany(@RequestBody Map<String, Object> body) {
        AuthenticatedUser current = SecurityUtils.requireCurrentUser();
        Company company = companyRepository.findByOwnerUserId(current.getId()).orElseGet(() -> {
            Company c = new Company();
            c.setOwnerUserId(current.getId());
            c.setName("Partner Organization");
            return c;
        });

        if (str(body.get("name")) != null) company.setName(str(body.get("name")));
        if (str(body.get("companyName")) != null) company.setName(str(body.get("companyName")));
        if (body.containsKey("industry")) company.setIndustry(str(body.get("industry")));
        if (body.containsKey("location")) company.setLocation(str(body.get("location")));
        if (body.containsKey("website")) company.setWebsite(str(body.get("website")));
        if (body.containsKey("description")) company.setDescription(str(body.get("description")));
        companyRepository.save(company);

        profileRepository.findByUserId(current.getId()).ifPresent(p -> {
            p.setHeadline("Hiring Partner @ " + company.getName());
            if (company.getDescription() != null) p.setBio(company.getDescription());
            if (company.getIndustry() != null) p.setPreviousIndustry(company.getIndustry());
            if (company.getLocation() != null) p.setPreferredLocation(company.getLocation());
            profileRepository.save(p);
        });

        return Map.of("message", "Company profile updated", "company", company);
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

    private boolean contains(String field, String needle) {
        return field != null && field.toLowerCase().contains(needle);
    }

    private String str(Object o) {
        if (o == null) return null;
        String s = o.toString().trim();
        return s.isEmpty() ? null : s;
    }
}
