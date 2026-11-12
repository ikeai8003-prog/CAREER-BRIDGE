package com.careerbridge.admin;

import com.careerbridge.ai.CandidateSkillAnalysisRepository;
import com.careerbridge.ai.JobMatchScoreRepository;
import com.careerbridge.applications.JobApplicationRepository;
import com.careerbridge.common.ResponseMapper;
import com.careerbridge.community.CommunityPostRepository;
import com.careerbridge.community.PostCommentRepository;
import com.careerbridge.community.PostReport;
import com.careerbridge.community.PostReportRepository;
import com.careerbridge.companies.Company;
import com.careerbridge.companies.CompanyRepository;
import com.careerbridge.config.ApiException;
import com.careerbridge.finance.BudgetPlanRepository;
import com.careerbridge.finance.SavingsGoalRepository;
import com.careerbridge.healthcare.ClinicalScanReportRepository;
import com.careerbridge.healthcare.HealthNotificationRepository;
import com.careerbridge.healthcare.HealthcareFacility;
import com.careerbridge.healthcare.HealthcareFacilityRepository;
import com.careerbridge.healthcare.MaternalPatientRepository;
import com.careerbridge.jobs.Job;
import com.careerbridge.jobs.JobRepository;
import com.careerbridge.jobs.SavedJobRepository;
import com.careerbridge.learning.LearningProgressRepository;
import com.careerbridge.learning.LearningResource;
import com.careerbridge.learning.LearningResourceRepository;
import com.careerbridge.notifications.NotificationService;
import com.careerbridge.profiles.PassportRepository;
import com.careerbridge.profiles.Profile;
import com.careerbridge.profiles.ProfileRepository;
import com.careerbridge.referrals.JobReferral;
import com.careerbridge.referrals.JobReferralRepository;
import com.careerbridge.resumes.ResumeDocumentRepository;
import com.careerbridge.security.AuthenticatedUser;
import com.careerbridge.security.SecurityUtils;
import com.careerbridge.tickets.SupportTicket;
import com.careerbridge.tickets.SupportTicketRepository;
import com.careerbridge.users.User;
import com.careerbridge.users.UserRepository;
import org.springframework.data.domain.PageRequest;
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
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.time.Instant;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;

@RestController
@RequestMapping("/api/admin")
public class AdminController {

    private static final Set<String> VALID_JOURNEY_STAGES = Set.of(
            "PREGNANT", "MATERNITY_LEAVE", "CAREER_BREAK_RETURN", "EMPLOYER"
    );

    private final UserRepository userRepository;
    private final ProfileRepository profileRepository;
    private final PassportRepository passportRepository;
    private final JobRepository jobRepository;
    private final JobApplicationRepository jobApplicationRepository;
    private final SavedJobRepository savedJobRepository;
    private final CompanyRepository companyRepository;
    private final SupportTicketRepository supportTicketRepository;
    private final JobReferralRepository jobReferralRepository;
    private final JourneyAuditHistoryRepository journeyAuditHistoryRepository;
    private final AuditLogRepository auditLogRepository;
    private final AuditService auditService;
    private final NotificationService notificationService;
    private final LearningResourceRepository learningResourceRepository;
    private final LearningProgressRepository learningProgressRepository;
    private final PostReportRepository postReportRepository;
    private final CommunityPostRepository communityPostRepository;
    private final PostCommentRepository postCommentRepository;
    private final HealthcareFacilityRepository facilityRepository;
    private final MaternalPatientRepository maternalPatientRepository;
    private final ClinicalScanReportRepository scanReportRepository;
    private final HealthNotificationRepository healthNotificationRepository;
    private final BudgetPlanRepository budgetPlanRepository;
    private final SavingsGoalRepository savingsGoalRepository;
    private final ResumeDocumentRepository resumeDocumentRepository;
    private final CandidateSkillAnalysisRepository skillAnalysisRepository;
    private final JobMatchScoreRepository jobMatchScoreRepository;

    public AdminController(
            UserRepository userRepository,
            ProfileRepository profileRepository,
            PassportRepository passportRepository,
            JobRepository jobRepository,
            JobApplicationRepository jobApplicationRepository,
            SavedJobRepository savedJobRepository,
            CompanyRepository companyRepository,
            SupportTicketRepository supportTicketRepository,
            JobReferralRepository jobReferralRepository,
            JourneyAuditHistoryRepository journeyAuditHistoryRepository,
            AuditLogRepository auditLogRepository,
            AuditService auditService,
            NotificationService notificationService,
            LearningResourceRepository learningResourceRepository,
            LearningProgressRepository learningProgressRepository,
            PostReportRepository postReportRepository,
            CommunityPostRepository communityPostRepository,
            PostCommentRepository postCommentRepository,
            HealthcareFacilityRepository facilityRepository,
            MaternalPatientRepository maternalPatientRepository,
            ClinicalScanReportRepository scanReportRepository,
            HealthNotificationRepository healthNotificationRepository,
            BudgetPlanRepository budgetPlanRepository,
            SavingsGoalRepository savingsGoalRepository,
            ResumeDocumentRepository resumeDocumentRepository,
            CandidateSkillAnalysisRepository skillAnalysisRepository,
            JobMatchScoreRepository jobMatchScoreRepository
    ) {
        this.userRepository = userRepository;
        this.profileRepository = profileRepository;
        this.passportRepository = passportRepository;
        this.jobRepository = jobRepository;
        this.jobApplicationRepository = jobApplicationRepository;
        this.savedJobRepository = savedJobRepository;
        this.companyRepository = companyRepository;
        this.supportTicketRepository = supportTicketRepository;
        this.jobReferralRepository = jobReferralRepository;
        this.journeyAuditHistoryRepository = journeyAuditHistoryRepository;
        this.auditLogRepository = auditLogRepository;
        this.auditService = auditService;
        this.notificationService = notificationService;
        this.learningResourceRepository = learningResourceRepository;
        this.learningProgressRepository = learningProgressRepository;
        this.postReportRepository = postReportRepository;
        this.communityPostRepository = communityPostRepository;
        this.postCommentRepository = postCommentRepository;
        this.facilityRepository = facilityRepository;
        this.maternalPatientRepository = maternalPatientRepository;
        this.scanReportRepository = scanReportRepository;
        this.healthNotificationRepository = healthNotificationRepository;
        this.budgetPlanRepository = budgetPlanRepository;
        this.savingsGoalRepository = savingsGoalRepository;
        this.resumeDocumentRepository = resumeDocumentRepository;
        this.skillAnalysisRepository = skillAnalysisRepository;
        this.jobMatchScoreRepository = jobMatchScoreRepository;
    }

    @GetMapping("/metrics")
    public Map<String, Object> getMetrics() {
        List<User> allUsers = userRepository.findAll();
        List<Profile> allProfiles = profileRepository.findAll();

        long totalUsers = allUsers.size();
        long activeUsers = allUsers.stream().filter(u -> "ACTIVE".equalsIgnoreCase(u.getStatus())).count();
        long employersCount = allUsers.stream().filter(u -> "EMPLOYER".equalsIgnoreCase(u.getRole())).count();
        long returnersCount = allUsers.stream().filter(u -> "RETURNER".equalsIgnoreCase(u.getRole())).count();
        long activeJobsCount = jobRepository.countByStatus("ACTIVE");
        long pausedJobsCount = jobRepository.countByStatus("PAUSED");
        long totalApplications = jobApplicationRepository.count();
        long offersCount = jobApplicationRepository.countByStatus("OFFER");
        long pendingReports = postReportRepository.countByStatus("PENDING");
        long openTickets = supportTicketRepository.countByStatus("PENDING") + supportTicketRepository.countByStatus("IN_REVIEW");
        long pendingReferrals = jobReferralRepository.countByStatus("PENDING");

        long pregnantCount = allProfiles.stream().filter(p -> "PREGNANT".equalsIgnoreCase(p.getLifeSituation())).count();
        long maternityLeaveCount = allProfiles.stream().filter(p -> "MATERNITY_LEAVE".equalsIgnoreCase(p.getLifeSituation())).count();
        long careerBreakCount = allProfiles.stream().filter(p -> "CAREER_BREAK_RETURN".equalsIgnoreCase(p.getLifeSituation())).count();
        long placedCount = allProfiles.stream().filter(p -> Boolean.TRUE.equals(p.getIsPlaced())).count();
        long verifiedPlacedCount = allProfiles.stream().filter(p -> Boolean.TRUE.equals(p.getIsPlaced()) && Boolean.TRUE.equals(p.getPlacementVerified())).count();

        Map<String, Object> metrics = new LinkedHashMap<>();
        metrics.put("totalUsers", totalUsers);
        metrics.put("activeUsers", activeUsers);
        metrics.put("employersCount", employersCount);
        metrics.put("returnersCount", returnersCount);
        metrics.put("activeJobsCount", activeJobsCount);
        metrics.put("pausedJobsCount", pausedJobsCount);
        metrics.put("totalApplications", totalApplications);
        metrics.put("offersCount", offersCount);
        metrics.put("pendingReports", pendingReports);
        metrics.put("openTickets", openTickets);
        metrics.put("pendingReferrals", pendingReferrals);
        metrics.put("placedCount", placedCount);
        metrics.put("verifiedPlacedCount", verifiedPlacedCount);
        metrics.put("categoryCounts", Map.of(
                "PREGNANT", pregnantCount,
                "MATERNITY_LEAVE", maternityLeaveCount,
                "CAREER_BREAK_RETURN", careerBreakCount,
                "EMPLOYER", employersCount,
                "PLACED", placedCount
        ));
        return Map.of("metrics", metrics);
    }

    @GetMapping("/users")
    public Map<String, Object> listUsers(
            @RequestParam(required = false) String role,
            @RequestParam(required = false) String category,
            @RequestParam(required = false) String status,
            @RequestParam(required = false) String placed,
            @RequestParam(required = false) String search,
            @RequestParam(defaultValue = "1") int page,
            @RequestParam(defaultValue = "50") int limit
    ) {
        List<User> users = userRepository.findAll();
        String q = search != null ? search.trim().toLowerCase() : "";

        List<Map<String, Object>> combined = new ArrayList<>();
        for (User u : users) {
            if (role != null && !role.isBlank() && !"ALL".equalsIgnoreCase(role) && !role.equalsIgnoreCase(u.getRole())) {
                continue;
            }
            if (status != null && !status.isBlank() && !"ALL".equalsIgnoreCase(status) && !status.equalsIgnoreCase(u.getStatus())) {
                continue;
            }
            Profile p = profileRepository.findByUserId(u.getId()).orElse(null);
            if (category != null && !category.isBlank() && !"ALL".equalsIgnoreCase(category)) {
                if (p == null || !category.equalsIgnoreCase(p.getLifeSituation())) continue;
            }
            if ("true".equalsIgnoreCase(placed) && (p == null || !Boolean.TRUE.equals(p.getIsPlaced()))) continue;
            if ("false".equalsIgnoreCase(placed) && p != null && Boolean.TRUE.equals(p.getIsPlaced())) continue;

            if (!q.isEmpty()) {
                boolean match = contains(u.getEmail(), q)
                        || (p != null && (contains(p.getFullName(), q)
                        || contains(p.getPreviousRole(), q)
                        || contains(p.getPreviousCompany(), q)
                        || contains(p.getPlacementEmployer(), q)));
                if (!match) continue;
            }

            Map<String, Object> row = new LinkedHashMap<>(ResponseMapper.userWithProfile(u, p));
            row.put("_count", Map.of(
                    "applications", jobApplicationRepository.findByUserIdOrderByAppliedAtDesc(u.getId()).size(),
                    "passportEntries", passportRepository.countByUserId(u.getId()),
                    "postedJobs", jobRepository.findByEmployerIdOrderByCreatedAtDesc(u.getId()).size(),
                    "supportTickets", supportTicketRepository.findByUserIdOrderByCreatedAtDesc(u.getId()).size()
            ));
            combined.add(row);
        }

        int safePage = Math.max(1, page);
        int safeLimit = Math.max(1, Math.min(200, limit));
        int from = Math.min((safePage - 1) * safeLimit, combined.size());
        int to = Math.min(from + safeLimit, combined.size());

        return Map.of(
                "users", combined.subList(from, to),
                "total", combined.size(),
                "page", safePage,
                "limit", safeLimit
        );
    }

    @PatchMapping("/users/{id}/placement")
    @Transactional
    public Map<String, Object> updatePlacement(@PathVariable String id, @RequestBody Map<String, Object> body) {
        AuthenticatedUser admin = SecurityUtils.requireCurrentUser();
        Profile profile = profileRepository.findByUserId(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "User profile not found."));

        boolean isPlaced = Boolean.TRUE.equals(body.get("isPlaced"));
        profile.setIsPlaced(isPlaced);
        profile.setPlacementEmployer(str(body.get("placementEmployer")));
        profile.setPlacementJobTitle(str(body.get("placementJobTitle")));
        if (str(body.get("placementDate")) != null) {
            try {
                profile.setPlacementDate(Instant.parse(str(body.get("placementDate"))));
            } catch (Exception ignored) {
                profile.setPlacementDate(Instant.now());
            }
        } else if (isPlaced) {
            profile.setPlacementDate(Instant.now());
        } else {
            profile.setPlacementDate(null);
        }
        profile.setPlacementVerified(isPlaced && !Boolean.FALSE.equals(body.get("placementVerified")));
        profile.setPlacementStatus(Boolean.TRUE.equals(profile.getPlacementVerified()) ? "VERIFIED" : "UNVERIFIED");
        profileRepository.save(profile);

        auditService.log(admin.getId(), "ADMIN_PLACEMENT_UPDATED",
                "Placement updated for user " + id + ": placed=" + isPlaced);

        return Map.of("message", "Placement updated", "profile", ResponseMapper.profileMap(profile));
    }

    @PatchMapping("/users/{id}/role")
    @Transactional
    public Map<String, Object> updateUserRole(@PathVariable String id, @RequestBody Map<String, Object> body) {
        AuthenticatedUser admin = SecurityUtils.requireCurrentUser();
        String newRole = str(body.get("role"));
        if (newRole == null || !Set.of("RETURNER", "EMPLOYER", "ADMIN").contains(newRole.toUpperCase())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Role must be RETURNER, EMPLOYER, or ADMIN.");
        }
        User user = userRepository.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "User not found."));
        user.setRole(newRole.toUpperCase());
        userRepository.save(user);

        auditService.log(admin.getId(), "USER_ROLE_UPDATED",
                "Changed role for " + user.getEmail() + " to " + user.getRole());

        Profile profile = profileRepository.findByUserId(id).orElse(null);
        return Map.of("message", "User role updated", "user", ResponseMapper.userWithProfile(user, profile));
    }

    @PatchMapping("/users/{id}/status")
    @Transactional
    public Map<String, Object> updateUserStatus(@PathVariable String id, @RequestBody Map<String, Object> body) {
        AuthenticatedUser admin = SecurityUtils.requireCurrentUser();
        String newStatus = str(body.get("status"));
        if (newStatus == null || !Set.of("ACTIVE", "SUSPENDED", "DEACTIVATED").contains(newStatus.toUpperCase())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Invalid user status.");
        }
        User user = userRepository.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "User not found."));
        user.setStatus(newStatus.toUpperCase());
        userRepository.save(user);

        auditService.log(admin.getId(), "USER_STATUS_CHANGED",
                "Changed status for " + user.getEmail() + " to " + user.getStatus());

        return Map.of("message", "User status updated", "user", Map.of(
                "id", user.getId(),
                "email", user.getEmail(),
                "status", user.getStatus()
        ));
    }

    @DeleteMapping("/users/{id}")
    @Transactional
    public Map<String, Object> deleteUser(@PathVariable String id) {
        AuthenticatedUser admin = SecurityUtils.requireCurrentUser();
        if (admin.getId().equals(id)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Administrators cannot delete their own account.");
        }
        User target = userRepository.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "User not found."));

        maternalPatientRepository.findByUserId(id).ifPresent(mp -> {
            scanReportRepository.deleteByPatientId(mp.getId());
            maternalPatientRepository.delete(mp);
        });
        healthNotificationRepository.deleteByUserId(id);
        resumeDocumentRepository.deleteByUserId(id);
        skillAnalysisRepository.deleteByUserId(id);
        jobMatchScoreRepository.deleteByUserId(id);
        jobApplicationRepository.deleteByUserId(id);
        savedJobRepository.deleteByUserId(id);
        jobRepository.deleteByEmployerId(id);
        companyRepository.findByOwnerUserId(id).ifPresent(companyRepository::delete);
        passportRepository.deleteByUserId(id);
        learningProgressRepository.deleteByUserId(id);
        budgetPlanRepository.deleteByUserId(id);
        savingsGoalRepository.deleteByUserId(id);
        postReportRepository.deleteByReporterId(id);
        postCommentRepository.deleteByUserId(id);
        communityPostRepository.deleteByUserId(id);
        notificationService.deleteAllForUser(id);
        supportTicketRepository.deleteByUserId(id);
        jobReferralRepository.deleteByReferrerId(id);
        journeyAuditHistoryRepository.deleteByUserId(id);
        profileRepository.deleteByUserId(id);
        userRepository.delete(target);

        auditService.log(admin.getId(), "USER_DELETED", "Deleted user " + target.getEmail() + " permanently.");
        return Map.of("message", "User and associated records deleted.");
    }

    @PostMapping("/users/{id}/verify-recruiter")
    @Transactional
    public Map<String, Object> verifyRecruiter(@PathVariable String id, @RequestBody Map<String, Object> body) {
        AuthenticatedUser admin = SecurityUtils.requireCurrentUser();
        User recruiter = userRepository.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Recruiter not found."));
        String action = str(body.get("action"));
        String remarks = str(body.get("remarks"));
        boolean verified = !"REJECT".equalsIgnoreCase(action) && !"SUSPEND".equalsIgnoreCase(action);

        Company company = companyRepository.findByOwnerUserId(id).orElseGet(() -> {
            Company c = new Company();
            c.setOwnerUserId(id);
            c.setName(recruiter.getEmail());
            return c;
        });
        company.setVerificationStatus(verified ? "VERIFIED" : "REJECTED");
        company.setVerificationRemarks(remarks);
        company.setVerifiedByAdminId(admin.getId());
        company.setVerifiedAt(Instant.now());
        companyRepository.save(company);

        Profile profile = profileRepository.findByUserId(id).orElse(null);
        if (profile != null) {
            String baseHeadline = (profile.getHeadline() == null ? "Hiring Partner" : profile.getHeadline())
                    .replace(" [Verified Recruiter]", "")
                    .replace(" [Unverified]", "")
                    .trim();
            profile.setHeadline(baseHeadline + (verified ? " [Verified Recruiter]" : " [Unverified]"));
            profileRepository.save(profile);
        }

        notificationService.notifyUser(
                id,
                verified ? "Employer Account Verified" : "Employer Verification Update",
                verified ? "Your recruiter account has been verified by Platform Administration."
                        : "Your recruiter verification requires updates: " + (remarks != null ? remarks : "Contact admin."),
                "SYSTEM"
        );
        auditService.log(admin.getId(), "RECRUITER_VERIFICATION",
                "Recruiter " + recruiter.getEmail() + " verification set to " + company.getVerificationStatus());

        return Map.of("message", "Recruiter verification updated", "company", company);
    }

    @GetMapping("/recruiters")
    public Map<String, Object> listRecruiters() {
        List<User> employers = userRepository.findByRoleOrderByCreatedAtDesc("EMPLOYER");
        List<Map<String, Object>> result = new ArrayList<>();
        for (User u : employers) {
            Profile p = profileRepository.findByUserId(u.getId()).orElse(null);
            Company company = companyRepository.findByOwnerUserId(u.getId()).orElse(null);
            List<Job> jobs = jobRepository.findByEmployerIdOrderByCreatedAtDesc(u.getId());

            Map<String, Object> item = new LinkedHashMap<>(ResponseMapper.userWithProfile(u, p));
            item.put("company", company);
            item.put("jobsCount", jobs.size());
            item.put("activeJobsCount", jobs.stream().filter(j -> "ACTIVE".equalsIgnoreCase(j.getStatus())).count());
            result.add(item);
        }
        return Map.of("recruiters", result);
    }

    @GetMapping("/jobs")
    public Map<String, Object> listAllJobs(@RequestParam(required = false) String status) {
        List<Job> jobs = status != null && !status.isBlank() && !"ALL".equalsIgnoreCase(status)
                ? jobRepository.findByStatusOrderByCreatedAtDesc(status)
                : jobRepository.findAllByOrderByCreatedAtDesc();
        List<Map<String, Object>> result = new ArrayList<>();
        for (Job job : jobs) {
            Profile ep = profileRepository.findByUserId(job.getEmployerId()).orElse(null);
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("id", job.getId());
            m.put("employerId", job.getEmployerId());
            m.put("title", job.getTitle());
            m.put("companyName", job.getCompanyName());
            m.put("location", job.getLocation());
            m.put("workMode", job.getWorkMode());
            m.put("employmentType", job.getEmploymentType());
            m.put("requiredSkills", job.getRequiredSkills());
            m.put("status", job.getStatus());
            m.put("adminRemarks", job.getAdminRemarks());
            m.put("createdAt", job.getCreatedAt());
            m.put("_count", Map.of("applications", jobApplicationRepository.countByJobId(job.getId())));
            m.put("employerName", ep != null ? ep.getFullName() : "Employer");
            result.add(m);
        }
        return Map.of("jobs", result);
    }

    @PatchMapping("/jobs/{id}/status")
    @Transactional
    public Map<String, Object> moderateJob(@PathVariable String id, @RequestBody Map<String, Object> body) {
        AuthenticatedUser admin = SecurityUtils.requireCurrentUser();
        String status = str(body.get("status"));
        if (status == null) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "status is required.");
        }
        Job job = jobRepository.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Job not found."));
        job.setStatus(status.toUpperCase());
        if (body.containsKey("adminRemarks")) job.setAdminRemarks(str(body.get("adminRemarks")));
        jobRepository.save(job);

        auditService.log(admin.getId(), "ADMIN_JOB_MODERATION",
                "Job '" + job.getTitle() + "' set to " + job.getStatus());
        return Map.of("message", "Job status updated", "job", job);
    }

    @GetMapping("/learning-resources")
    public Map<String, Object> listLearningResources() {
        return Map.of("resources", learningResourceRepository.findAllByOrderByCreatedAtDesc());
    }

    @PostMapping("/learning-resources")
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    public Map<String, Object> createLearningResource(@RequestBody Map<String, Object> body) {
        String title = str(body.get("title"));
        String skill = str(body.get("skill"));
        String category = str(body.get("category"));
        String platform = str(body.get("platform"));
        String description = str(body.get("description"));
        String resourceType = str(body.get("resource_type")) != null ? str(body.get("resource_type")) : str(body.get("resourceType"));
        String difficulty = str(body.get("difficulty"));
        String resourceUrl = str(body.get("resource_url")) != null ? str(body.get("resource_url")) : str(body.get("resourceUrl"));

        if (title == null || skill == null || category == null || platform == null || description == null || resourceType == null || difficulty == null || resourceUrl == null) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "All learning resource fields are required.");
        }

        LearningResource lr = new LearningResource();
        lr.setTitle(title);
        lr.setSkill(skill);
        lr.setCategory(category);
        lr.setPlatform(platform);
        lr.setDescription(description);
        lr.setResourceType(resourceType);
        lr.setDifficulty(difficulty);
        lr.setResourceUrl(resourceUrl);
        lr.setIsFree(body.get("is_free") != null ? Boolean.TRUE.equals(body.get("is_free"))
                : (body.get("isFree") == null || Boolean.TRUE.equals(body.get("isFree"))));
        learningResourceRepository.save(lr);

        return Map.of("message", "Learning resource created", "resource", lr);
    }

    @PutMapping("/learning-resources/{id}")
    @Transactional
    public Map<String, Object> updateLearningResource(@PathVariable Integer id, @RequestBody Map<String, Object> body) {
        LearningResource lr = learningResourceRepository.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Learning resource not found."));
        if (str(body.get("title")) != null) lr.setTitle(str(body.get("title")));
        if (str(body.get("skill")) != null) lr.setSkill(str(body.get("skill")));
        if (str(body.get("category")) != null) lr.setCategory(str(body.get("category")));
        if (str(body.get("platform")) != null) lr.setPlatform(str(body.get("platform")));
        if (str(body.get("description")) != null) lr.setDescription(str(body.get("description")));
        if (str(body.get("resource_type")) != null) lr.setResourceType(str(body.get("resource_type")));
        if (str(body.get("difficulty")) != null) lr.setDifficulty(str(body.get("difficulty")));
        if (str(body.get("resource_url")) != null) lr.setResourceUrl(str(body.get("resource_url")));
        if (body.containsKey("is_free")) lr.setIsFree(Boolean.TRUE.equals(body.get("is_free")));
        learningResourceRepository.save(lr);
        return Map.of("message", "Learning resource updated", "resource", lr);
    }

    @DeleteMapping("/learning-resources/{id}")
    @Transactional
    public Map<String, Object> deleteLearningResource(@PathVariable Integer id) {
        if (!learningResourceRepository.existsById(id)) {
            throw new ApiException(HttpStatus.NOT_FOUND, "Learning resource not found.");
        }
        learningResourceRepository.deleteById(id);
        return Map.of("message", "Learning resource deleted");
    }

    @GetMapping("/reports")
    public Map<String, Object> listReports() {
        List<PostReport> reports = postReportRepository.findByOrderByCreatedAtDesc();
        List<Map<String, Object>> result = new ArrayList<>();
        for (PostReport report : reports) {
            var post = communityPostRepository.findById(report.getPostId()).orElse(null);
            var reporter = userRepository.findById(report.getReporterId()).orElse(null);
            Map<String, Object> row = new LinkedHashMap<>();
            row.put("id", report.getId());
            row.put("postId", report.getPostId());
            row.put("reporterId", report.getReporterId());
            row.put("reason", report.getReason());
            row.put("status", report.getStatus());
            row.put("createdAt", report.getCreatedAt());
            row.put("post", post);
            row.put("reporterEmail", reporter != null ? reporter.getEmail() : null);
            result.add(row);
        }
        return Map.of("reports", result);
    }

    @PatchMapping("/reports/{id}/resolve")
    @Transactional
    public Map<String, Object> resolveReport(@PathVariable String id, @RequestBody Map<String, Object> body) {
        AuthenticatedUser admin = SecurityUtils.requireCurrentUser();
        PostReport report = postReportRepository.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Report not found."));
        String action = str(body.get("action"));
        report.setStatus("HIDE_POST".equalsIgnoreCase(action) ? "RESOLVED_HIDDEN" : "DISMISSED");
        postReportRepository.save(report);

        if ("HIDE_POST".equalsIgnoreCase(action)) {
            communityPostRepository.findById(report.getPostId()).ifPresent(post -> {
                post.setIsModerated(true);
                communityPostRepository.save(post);
            });
        }
        auditService.log(admin.getId(), "COMMUNITY_REPORT_RESOLVED", "Report " + id + " action=" + action);
        return Map.of("message", "Report resolved", "report", report);
    }

    @PatchMapping("/users/{id}/journey")
    @Transactional
    public Map<String, Object> updateUserJourney(@PathVariable String id, @RequestBody Map<String, Object> body) {
        AuthenticatedUser admin = SecurityUtils.requireCurrentUser();
        String newJourney = str(body.get("lifeSituation"));
        String reason = str(body.get("reason"));
        if (newJourney == null || !VALID_JOURNEY_STAGES.contains(newJourney.toUpperCase())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Valid lifeSituation is required.");
        }
        Profile profile = profileRepository.findByUserId(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Profile not found."));
        String prev = profile.getLifeSituation();
        profile.setLifeSituation(newJourney.toUpperCase());
        profileRepository.save(profile);

        JourneyAuditHistory hist = new JourneyAuditHistory();
        hist.setUserId(id);
        hist.setPreviousJourney(prev);
        hist.setNewJourney(profile.getLifeSituation());
        hist.setAdminId(admin.getId());
        hist.setAdminEmail(admin.getEmail());
        hist.setReason(reason != null ? reason : "Administrative lifecycle update.");
        journeyAuditHistoryRepository.save(hist);

        notificationService.notifyUser(
                id,
                "Journey Stage Updated by Admin",
                "Your lifecycle stage has been updated from " + prev + " to " + profile.getLifeSituation() + ".",
                "SYSTEM"
        );
        return Map.of("message", "Journey updated", "profile", ResponseMapper.profileMap(profile));
    }

    @GetMapping("/tickets")
    public Map<String, Object> listTickets(@RequestParam(required = false) String status) {
        List<SupportTicket> tickets = status != null && !status.isBlank() && !"ALL".equalsIgnoreCase(status)
                ? supportTicketRepository.findByStatusOrderByCreatedAtDesc(status)
                : supportTicketRepository.findAllByOrderByCreatedAtDesc();

        List<Map<String, Object>> result = new ArrayList<>();
        for (SupportTicket t : tickets) {
            User u = userRepository.findById(t.getUserId()).orElse(null);
            Profile p = profileRepository.findByUserId(t.getUserId()).orElse(null);
            Map<String, Object> item = new LinkedHashMap<>();
            item.put("id", t.getId());
            item.put("ticketNumber", t.getTicketNumber());
            item.put("userId", t.getUserId());
            item.put("category", t.getCategory());
            item.put("currentValue", t.getCurrentValue());
            item.put("requestedValue", t.getRequestedValue());
            item.put("reason", t.getReason());
            item.put("attachmentUrl", t.getAttachmentUrl());
            item.put("attachmentName", t.getAttachmentName());
            item.put("status", t.getStatus());
            item.put("adminNote", t.getAdminNote());
            item.put("adminResponse", t.getAdminResponse());
            item.put("reviewedByAdminId", t.getReviewedByAdminId());
            item.put("reviewedAt", t.getReviewedAt());
            item.put("createdAt", t.getCreatedAt());
            item.put("updatedAt", t.getUpdatedAt());
            if (u != null) {
                item.put("user", ResponseMapper.userWithProfile(u, p));
            }
            result.add(item);
        }
        return Map.of("tickets", result);
    }

    @GetMapping("/tickets/{id}")
    public Map<String, Object> getTicket(@PathVariable String id) {
        SupportTicket t = supportTicketRepository.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Ticket not found."));
        User u = userRepository.findById(t.getUserId()).orElse(null);
        Profile p = profileRepository.findByUserId(t.getUserId()).orElse(null);
        List<JourneyAuditHistory> history = journeyAuditHistoryRepository.findByUserIdOrderByCreatedAtDesc(t.getUserId());
        return Map.of(
                "ticket", t,
                "user", u != null ? ResponseMapper.userWithProfile(u, p) : Map.of(),
                "journeyHistory", history
        );
    }

    @PatchMapping("/tickets/{id}")
    @Transactional
    public Map<String, Object> reviewTicket(@PathVariable String id, @RequestBody Map<String, Object> body) {
        AuthenticatedUser admin = SecurityUtils.requireCurrentUser();
        SupportTicket ticket = supportTicketRepository.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Ticket not found."));
        String newStatus = str(body.get("status"));
        if (newStatus == null) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "status is required.");
        }
        String normalizedStatus = newStatus.toUpperCase();
        ticket.setStatus(normalizedStatus);
        if (body.containsKey("adminNote")) ticket.setAdminNote(str(body.get("adminNote")));
        if (body.containsKey("adminResponse")) ticket.setAdminResponse(str(body.get("adminResponse")));
        ticket.setReviewedByAdminId(admin.getId());
        ticket.setReviewedAt(Instant.now());
        supportTicketRepository.save(ticket);

        if ("APPROVED".equals(normalizedStatus)) {
            profileRepository.findByUserId(ticket.getUserId()).ifPresent(profile -> {
                String cat = ticket.getCategory();
                if ("CHANGE_JOURNEY_STAGE".equals(cat) && VALID_JOURNEY_STAGES.contains(ticket.getRequestedValue().toUpperCase())) {
                    String prev = profile.getLifeSituation();
                    profile.setLifeSituation(ticket.getRequestedValue().toUpperCase());
                    JourneyAuditHistory h = new JourneyAuditHistory();
                    h.setUserId(ticket.getUserId());
                    h.setPreviousJourney(prev);
                    h.setNewJourney(profile.getLifeSituation());
                    h.setAdminId(admin.getId());
                    h.setAdminEmail(admin.getEmail());
                    h.setReason("Approved Ticket " + ticket.getTicketNumber());
                    h.setTicketId(ticket.getId());
                    journeyAuditHistoryRepository.save(h);
                } else if ("CHANGE_BREAK_REASON".equals(cat)) {
                    profile.setBreakReason(ticket.getRequestedValue());
                } else if ("CHANGE_PREGNANCY_STAGE".equals(cat)) {
                    profile.setPregnancyStage(ticket.getRequestedValue());
                } else if ("JOB_JOINED".equals(cat) || "CONFIRM_PLACEMENT".equals(cat) || "EMPLOYMENT_DETAILS".equals(cat)) {
                    profile.setIsPlaced(true);
                    profile.setPlacementVerified(true);
                    profile.setPlacementStatus("VERIFIED");
                    if (profile.getPlacementDate() == null) profile.setPlacementDate(Instant.now());
                    if (profile.getPlacementJobTitle() == null) profile.setPlacementJobTitle(ticket.getRequestedValue());
                }
                profileRepository.save(profile);
            });
        }

        notificationService.notifyUser(
                ticket.getUserId(),
                "Ticket " + ticket.getTicketNumber() + " " + normalizedStatus,
                ticket.getAdminResponse() != null ? ticket.getAdminResponse()
                        : "Your support request (" + ticket.getCategory() + ") was marked " + normalizedStatus + ".",
                "TICKET"
        );
        auditService.log(admin.getId(), "SUPPORT_TICKET_REVIEWED",
                "Ticket " + ticket.getTicketNumber() + " reviewed -> " + normalizedStatus);

        return Map.of("message", "Ticket updated", "ticket", ticket);
    }

    @GetMapping("/referrals")
    public Map<String, Object> listReferrals() {
        List<JobReferral> all = jobReferralRepository.findAllByOrderByCreatedAtDesc();
        List<Map<String, Object>> result = new ArrayList<>();
        for (JobReferral r : all) {
            User u = userRepository.findById(r.getReferrerId()).orElse(null);
            Profile p = profileRepository.findByUserId(r.getReferrerId()).orElse(null);
            Map<String, Object> row = new LinkedHashMap<>();
            row.put("id", r.getId());
            row.put("referrerId", r.getReferrerId());
            row.put("candidateName", r.getCandidateName());
            row.put("candidateEmail", r.getCandidateEmail());
            row.put("candidatePhone", r.getCandidatePhone());
            row.put("companyName", r.getCompanyName());
            row.put("jobTitle", r.getJobTitle());
            row.put("jobLocation", r.getJobLocation());
            row.put("jobDescription", r.getJobDescription());
            row.put("referralLink", r.getReferralLink());
            row.put("additionalNotes", r.getAdditionalNotes());
            row.put("status", r.getStatus());
            row.put("adminRemarks", r.getAdminRemarks());
            row.put("reviewedAt", r.getReviewedAt());
            row.put("createdAt", r.getCreatedAt());
            row.put("referrer", u != null ? ResponseMapper.userWithProfile(u, p) : null);
            result.add(row);
        }
        return Map.of("referrals", result);
    }

    @PatchMapping("/referrals/{id}")
    @Transactional
    public Map<String, Object> reviewReferral(@PathVariable String id, @RequestBody Map<String, Object> body) {
        AuthenticatedUser admin = SecurityUtils.requireCurrentUser();
        JobReferral referral = jobReferralRepository.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Referral not found."));
        String status = str(body.get("status"));
        if (status == null) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "status is required.");
        }
        referral.setStatus(status.toUpperCase());
        if (body.containsKey("adminRemarks")) referral.setAdminRemarks(str(body.get("adminRemarks")));
        referral.setReviewedByAdminId(admin.getId());
        referral.setReviewedAt(Instant.now());
        jobReferralRepository.save(referral);

        notificationService.notifyUser(
                referral.getReferrerId(),
                "Job Referral Update",
                "Referral for " + referral.getCandidateName() + " at " + referral.getCompanyName() + " marked " + referral.getStatus() + ".",
                "REFERRAL"
        );
        return Map.of("message", "Referral updated", "referral", referral);
    }

    @GetMapping("/facilities")
    public Map<String, Object> listFacilities() {
        return Map.of("facilities", facilityRepository.findAllByOrderByCreatedAtDesc());
    }

    @PostMapping("/facilities")
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    public Map<String, Object> createFacility(@RequestBody Map<String, Object> body) {
        String name = str(body.get("name"));
        String location = str(body.get("location"));
        String specialties = str(body.get("specialties"));
        String phone = str(body.get("phone"));
        if (name == null || location == null || specialties == null || phone == null) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "name, location, specialties, and phone are required.");
        }
        HealthcareFacility f = new HealthcareFacility();
        f.setName(name);
        f.setFacilityType(str(body.get("facilityType")) != null ? str(body.get("facilityType")) : "HOSPITAL");
        f.setLocation(location);
        f.setCity(str(body.get("city")) != null ? str(body.get("city")) : "Bengaluru");
        f.setSpecialties(specialties);
        f.setPhone(phone);
        f.setEmergencyPhone(str(body.get("emergencyPhone")));
        f.setWebsiteUrl(str(body.get("websiteUrl")));
        f.setAppointmentUrl(str(body.get("appointmentUrl")));
        f.setDistanceEstimate(str(body.get("distanceEstimate")));
        if (body.get("rating") instanceof Number n) f.setRating(n.doubleValue());
        f.setIsVerified(body.get("isVerified") == null || Boolean.TRUE.equals(body.get("isVerified")));
        f.setIsActive(body.get("isActive") == null || Boolean.TRUE.equals(body.get("isActive")));
        facilityRepository.save(f);
        return Map.of("message", "Facility created", "facility", f);
    }

    @PutMapping("/facilities/{id}")
    @Transactional
    public Map<String, Object> updateFacility(@PathVariable String id, @RequestBody Map<String, Object> body) {
        HealthcareFacility f = facilityRepository.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Facility not found."));
        if (str(body.get("name")) != null) f.setName(str(body.get("name")));
        if (str(body.get("location")) != null) f.setLocation(str(body.get("location")));
        if (str(body.get("city")) != null) f.setCity(str(body.get("city")));
        if (str(body.get("specialties")) != null) f.setSpecialties(str(body.get("specialties")));
        if (str(body.get("phone")) != null) f.setPhone(str(body.get("phone")));
        if (body.containsKey("isActive")) f.setIsActive(Boolean.TRUE.equals(body.get("isActive")));
        if (body.containsKey("isVerified")) f.setIsVerified(Boolean.TRUE.equals(body.get("isVerified")));
        facilityRepository.save(f);
        return Map.of("message", "Facility updated", "facility", f);
    }

    @DeleteMapping("/facilities/{id}")
    @Transactional
    public Map<String, Object> deleteFacility(@PathVariable String id) {
        if (!facilityRepository.existsById(id)) {
            throw new ApiException(HttpStatus.NOT_FOUND, "Facility not found.");
        }
        facilityRepository.deleteById(id);
        return Map.of("message", "Facility deleted");
    }

    @GetMapping("/audit-logs")
    public Map<String, Object> auditLogs(@RequestParam(defaultValue = "100") int limit) {
        int safeLimit = Math.max(1, Math.min(250, limit));
        return Map.of("logs", auditLogRepository.findAllByOrderByTimestampDesc(PageRequest.of(0, safeLimit)));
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
