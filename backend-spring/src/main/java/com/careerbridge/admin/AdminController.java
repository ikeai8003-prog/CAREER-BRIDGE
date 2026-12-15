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
import com.careerbridge.healthcare.HospitalStaff;
import com.careerbridge.healthcare.HospitalStaffRepository;
import com.careerbridge.healthcare.MaternalPatientRepository;
import org.springframework.security.crypto.password.PasswordEncoder;
import com.careerbridge.jobs.Job;
import com.careerbridge.jobs.JobContentAndDocumentService;
import com.careerbridge.jobs.JobRepository;
import com.careerbridge.jobs.SavedJobRepository;
import com.careerbridge.learning.LearningProgressRepository;
import com.careerbridge.learning.LearningResource;
import com.careerbridge.learning.LearningResourceRepository;
import com.careerbridge.learning.LearningUrlValidator;
import com.careerbridge.notifications.NotificationService;
import com.careerbridge.profiles.OrganizationProfileRevisionService;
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
import org.springframework.web.bind.annotation.RequestMethod;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.time.Instant;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;

@RestController
@RequestMapping("/api/admin")
public class AdminController {

    private static final Set<String> VALID_JOURNEY_STAGES = Set.of(
            "PREGNANT", "MATERNITY_LEAVE", "CAREER_BREAK_RETURN", "MATERNITY_RETURN", "CAREGIVER_BREAK", "EMPLOYER"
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
    private final HospitalStaffRepository staffRepository;
    private final PasswordEncoder passwordEncoder;
    private final OrganizationProfileRevisionService profileRevisionService;
    private final JobContentAndDocumentService jobContentAndDocumentService;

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
            JobMatchScoreRepository jobMatchScoreRepository,
            HospitalStaffRepository staffRepository,
            PasswordEncoder passwordEncoder,
            OrganizationProfileRevisionService profileRevisionService,
            JobContentAndDocumentService jobContentAndDocumentService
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
        this.staffRepository = staffRepository;
        this.passwordEncoder = passwordEncoder;
        this.profileRevisionService = profileRevisionService;
        this.jobContentAndDocumentService = jobContentAndDocumentService;
    }

    @GetMapping("/metrics")
    public Map<String, Object> getMetrics() {
        List<User> allUsers = userRepository.findAll();
        List<Profile> allProfiles = profileRepository.findAll();

        long totalUsers = allUsers.size();
        long activeUsers = allUsers.stream().filter(u -> "ACTIVE".equalsIgnoreCase(u.getStatus())).count();
        long employersCount = allUsers.stream().filter(u -> "EMPLOYER".equalsIgnoreCase(u.getRole())).count();
        long returnersCount = allUsers.stream().filter(u -> "RETURNER".equalsIgnoreCase(u.getRole())).count();
        long totalJobsCount = jobRepository.count();
        long activeJobsCount = jobRepository.countByStatus("ACTIVE");
        long pausedJobsCount = jobRepository.countByStatus("PAUSED");
        long pendingJobApprovals = jobRepository.countByStatus("PENDING_APPROVAL");
        long totalApplications = jobApplicationRepository.count();
        long offersCount = jobApplicationRepository.countByStatus("OFFER") + jobApplicationRepository.countByStatus("OFFERED");
        long pendingReports = postReportRepository.countByStatus("PENDING");
        long openTickets = supportTicketRepository.countByStatus("PENDING") + supportTicketRepository.countByStatus("IN_REVIEW");
        long totalReferrals = jobReferralRepository.count();
        long pendingReferrals = jobReferralRepository.countByStatus("PENDING");
        long totalLearningResources = learningResourceRepository.count();

        long pregnantCount = allProfiles.stream().filter(p -> "PREGNANT".equalsIgnoreCase(p.getLifeSituation()) && !Boolean.TRUE.equals(p.getIsPlaced())).count();
        long maternityLeaveCount = allProfiles.stream().filter(p -> "MATERNITY_LEAVE".equalsIgnoreCase(p.getLifeSituation()) && !Boolean.TRUE.equals(p.getIsPlaced())).count();
        long careerBreakCount = allProfiles.stream().filter(p -> !Boolean.TRUE.equals(p.getIsPlaced())
                && !"PREGNANT".equalsIgnoreCase(p.getLifeSituation())
                && !"MATERNITY_LEAVE".equalsIgnoreCase(p.getLifeSituation())).count();
        long placedCount = allProfiles.stream().filter(p -> Boolean.TRUE.equals(p.getIsPlaced())).count();
        long verifiedPlacedCount = allProfiles.stream().filter(p -> Boolean.TRUE.equals(p.getIsPlaced()) && Boolean.TRUE.equals(p.getPlacementVerified())).count();

        Map<String, Object> categoryCounts = new LinkedHashMap<>();
        categoryCounts.put("PREGNANT", pregnantCount);
        categoryCounts.put("MATERNITY_LEAVE", maternityLeaveCount);
        categoryCounts.put("CAREER_BREAK_RETURN", careerBreakCount);
        categoryCounts.put("EMPLOYER", employersCount);
        categoryCounts.put("PLACED", placedCount);
        categoryCounts.put("pregnantWomen", pregnantCount);
        categoryCounts.put("maternityLeaveWomen", maternityLeaveCount);
        categoryCounts.put("careerBreakWomen", careerBreakCount);
        categoryCounts.put("placedEmployees", placedCount);

        Map<String, Object> metrics = new LinkedHashMap<>();
        metrics.put("totalUsers", totalUsers);
        metrics.put("activeUsers", activeUsers);
        metrics.put("employersCount", employersCount);
        metrics.put("totalEmployers", employersCount);
        metrics.put("returnersCount", returnersCount);
        metrics.put("totalReturners", returnersCount);
        metrics.put("totalJobs", totalJobsCount);
        metrics.put("activeJobsCount", activeJobsCount);
        metrics.put("pausedJobsCount", pausedJobsCount);
        metrics.put("pendingJobApprovals", pendingJobApprovals);
        metrics.put("totalApplications", totalApplications);
        metrics.put("offersCount", offersCount);
        metrics.put("totalSuccessfulHires", offersCount);
        metrics.put("pendingReports", pendingReports);
        metrics.put("openTickets", openTickets);
        metrics.put("totalReferrals", totalReferrals);
        metrics.put("pendingReferrals", pendingReferrals);
        metrics.put("totalLearningResources", totalLearningResources);
        metrics.put("categoryCounts", categoryCounts);
        metrics.put("placedCount", placedCount);
        metrics.put("verifiedPlacedCount", verifiedPlacedCount);
        return Map.of("metrics", metrics);
    }

    @GetMapping("/users")
    public Map<String, Object> listUsers(
            @RequestParam(required = false) String role,
            @RequestParam(required = false) String category,
            @RequestParam(required = false) String status,
            @RequestParam(required = false) String placed,
            @RequestParam(required = false) String search,
            @RequestParam(required = false) String q,
            @RequestParam(defaultValue = "1") int page,
            @RequestParam(defaultValue = "50") int limit
    ) {
        List<User> users = userRepository.findAll();
        String effectiveQuery = search != null && !search.isBlank() ? search : q;
        String needle = effectiveQuery != null ? effectiveQuery.trim().toLowerCase() : "";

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
                if ("PLACED".equalsIgnoreCase(category)) {
                    if (p == null || !Boolean.TRUE.equals(p.getIsPlaced())) continue;
                } else if ("CAREER_BREAK".equalsIgnoreCase(category)) {
                    if (p == null || Boolean.TRUE.equals(p.getIsPlaced())
                            || "PREGNANT".equalsIgnoreCase(p.getLifeSituation())
                            || "MATERNITY_LEAVE".equalsIgnoreCase(p.getLifeSituation())) continue;
                } else {
                    if (p == null || !category.equalsIgnoreCase(p.getLifeSituation())) continue;
                }
            }
            if ("true".equalsIgnoreCase(placed) && (p == null || !Boolean.TRUE.equals(p.getIsPlaced()))) continue;
            if ("false".equalsIgnoreCase(placed) && p != null && Boolean.TRUE.equals(p.getIsPlaced())) continue;

            if (!needle.isEmpty()) {
                boolean match = contains(u.getEmail(), needle)
                        || (p != null && (contains(p.getFullName(), needle)
                        || contains(p.getPreviousRole(), needle)
                        || contains(p.getPreviousCompany(), needle)
                        || contains(p.getBreakReason(), needle)
                        || contains(p.getPlacementEmployer(), needle)
                        || contains(p.getPlacementJobTitle(), needle)));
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

    @RequestMapping(value = "/users/{id}/placement", method = {RequestMethod.PUT, RequestMethod.PATCH})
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

    @RequestMapping(value = "/users/{id}/role", method = {RequestMethod.PUT, RequestMethod.PATCH})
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

    @RequestMapping(value = "/users/{id}/status", method = {RequestMethod.PUT, RequestMethod.PATCH})
    @Transactional
    public Map<String, Object> updateUserStatus(@PathVariable String id, @RequestBody Map<String, Object> body) {
        AuthenticatedUser admin = SecurityUtils.requireCurrentUser();
        String newStatus = str(body.get("status"));
        if (newStatus == null || !Set.of("ACTIVE", "SUSPENDED", "DEACTIVATED", "DELETED").contains(newStatus.toUpperCase())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Invalid user status.");
        }
        User user = userRepository.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "User not found."));
        user.setStatus(newStatus.toUpperCase());
        userRepository.save(user);

        auditService.log(admin.getId(), "USER_STATUS_CHANGED",
                "Changed status for " + user.getEmail() + " to " + user.getStatus());

        return Map.of("message", "Account status updated to " + user.getStatus(), "user", Map.of(
                "id", user.getId(),
                "email", user.getEmail(),
                "role", user.getRole(),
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

    @RequestMapping(
            value = {"/recruiters/{id}/verify", "/users/{id}/verify-recruiter"},
            method = {RequestMethod.POST, RequestMethod.PUT, RequestMethod.PATCH}
    )
    @Transactional
    public Map<String, Object> verifyRecruiter(@PathVariable String id, @RequestBody Map<String, Object> body) {
        AuthenticatedUser admin = SecurityUtils.requireCurrentUser();
        User recruiter = userRepository.findById(id)
                .or(() -> userRepository.findByEmailIgnoreCase(id))
                .orElseGet(() -> profileRepository.findById(id)
                        .flatMap(pr -> userRepository.findById(pr.getUserId()))
                        .orElse(null));
        if (recruiter == null) {
            throw new ApiException(HttpStatus.NOT_FOUND, "Recruiter not found.");
        }

        String rawStatus = str(body.get("status"));
        String action = str(body.get("action"));
        String reason = str(body.get("reason")) != null ? str(body.get("reason")) : str(body.get("remarks"));

        String resolvedStatus;
        if (rawStatus != null && Set.of("VERIFIED", "APPROVED", "REJECTED", "SUSPENDED", "PENDING").contains(rawStatus.toUpperCase())) {
            resolvedStatus = "APPROVED".equalsIgnoreCase(rawStatus) ? "VERIFIED" : rawStatus.toUpperCase();
        } else if ("SUSPEND".equalsIgnoreCase(action) || "SUSPENDED".equalsIgnoreCase(action)) {
            resolvedStatus = "SUSPENDED";
        } else if ("REJECT".equalsIgnoreCase(action) || "REJECTED".equalsIgnoreCase(action)) {
            resolvedStatus = "REJECTED";
        } else if ("APPROVE".equalsIgnoreCase(action) || "APPROVED".equalsIgnoreCase(action)) {
            resolvedStatus = "VERIFIED";
        } else {
            resolvedStatus = "VERIFIED";
        }
        boolean verified = "VERIFIED".equals(resolvedStatus);

        String recruiterUserId = recruiter.getId();
        Company company = companyRepository.findByOwnerUserId(recruiterUserId).orElseGet(() -> {
            Company c = new Company();
            c.setOwnerUserId(recruiterUserId);
            c.setName(recruiter.getEmail());
            return c;
        });
        company.setVerificationStatus(resolvedStatus);
        company.setVerificationRemarks(reason);
        company.setVerifiedByAdminId(admin.getId());
        company.setVerifiedAt(Instant.now());
        companyRepository.save(company);

        // Synchronize Recruiter User account status
        if ("REJECTED".equals(resolvedStatus)) {
            recruiter.setStatus("REJECTED");
        } else if ("SUSPENDED".equals(resolvedStatus)) {
            recruiter.setStatus("SUSPENDED");
        } else if ("VERIFIED".equals(resolvedStatus)) {
            recruiter.setStatus("ACTIVE");
        } else if ("PENDING".equals(resolvedStatus)) {
            recruiter.setStatus("PENDING");
        }
        userRepository.save(recruiter);

        Profile profile = profileRepository.findByUserId(recruiterUserId).orElseGet(() -> {
            Profile np = new Profile();
            np.setUserId(recruiterUserId);
            np.setFullName("Partner Recruiter");
            return np;
        });
        String baseHeadline = (profile.getHeadline() == null ? "Hiring Partner" : profile.getHeadline())
                .replaceAll("(?i)\\s*\\[(Verified Recruiter|Unverified|Application Rejected|Suspended)[^\\]]*\\]", "")
                .trim();
        String badge = verified ? "[Verified Recruiter]"
                : ("REJECTED".equals(resolvedStatus)
                        ? "[Application Rejected: " + (reason != null ? reason : "Details unverified") + "]"
                        : "[Suspended]");
        String updatedHeadline = (baseHeadline + " " + badge).trim();
        profile.setHeadline(updatedHeadline);
        profileRepository.save(profile);

        String notifTitle = verified ? "Recruiter Verification Approved"
                : ("REJECTED".equals(resolvedStatus) ? "Recruiter Verification Declined" : "Account Notice: Recruiter Status Suspended");
        String notifBody = verified
                ? "Your recruiter account has been verified by Platform Administration."
                : "Your recruiter verification status is " + resolvedStatus + (reason != null ? ". Remarks: " + reason : ".");
        notificationService.createNotification(
                recruiterUserId,
                null,
                "Company Updates",
                notifTitle,
                notifBody,
                "VERIFICATION",
                recruiterUserId,
                admin.getId(),
                "CareerBridge Admin",
                "EMPLOYER"
        );
        auditService.log(admin.getId(), "RECRUITER_VERIFICATION_" + resolvedStatus,
                "Recruiter " + recruiter.getEmail() + " verification set to " + resolvedStatus);

        Map<String, Object> response = new LinkedHashMap<>();
        response.put("success", true);
        response.put("message", "Recruiter status successfully updated to " + resolvedStatus);
        response.put("status", resolvedStatus);
        response.put("recruiterId", recruiterUserId);
        response.put("headline", updatedHeadline);
        response.put("reason", reason);
        response.put("company", company);
        response.put("recruiter", ResponseMapper.userWithProfile(recruiter, profile));
        return response;
    }

    @GetMapping("/recruiters")
    public Map<String, Object> listRecruiters() {
        List<User> employers = userRepository.findByRoleOrderByCreatedAtDesc("EMPLOYER");
        List<Map<String, Object>> result = new ArrayList<>();
        for (User u : employers) {
            Profile p = profileRepository.findByUserId(u.getId()).orElse(null);
            Company company = companyRepository.findByOwnerUserId(u.getId()).orElse(null);
            List<Job> jobs = jobRepository.findByEmployerIdOrderByCreatedAtDesc(u.getId());
            List<Map<String, Object>> employerJobs = new ArrayList<>();
            for (Job j : jobs) {
                Map<String, Object> jm = new LinkedHashMap<>();
                jm.put("id", j.getId());
                jm.put("title", j.getTitle());
                jm.put("status", j.getStatus());
                jm.put("createdAt", j.getCreatedAt());
                jm.put("_count", Map.of("applications", jobApplicationRepository.countByJobId(j.getId())));
                employerJobs.add(jm);
            }

            Map<String, Object> item = new LinkedHashMap<>(ResponseMapper.userWithProfile(u, p));
            item.put("company", company);
            item.put("employerJobs", employerJobs);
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
            m.put("companyId", job.getCompanyId());
            m.put("jobRole", job.getJobRole());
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

    @RequestMapping(value = "/jobs/{id}/status", method = {RequestMethod.PUT, RequestMethod.PATCH})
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
        else if (body.containsKey("remarks")) job.setAdminRemarks(str(body.get("remarks")));
        jobRepository.save(job);

        auditService.log(admin.getId(), "ADMIN_JOB_MODERATION",
                "Job '" + job.getTitle() + "' set to " + job.getStatus());
        return Map.of("message", "Job status updated", "job", job);
    }

    @DeleteMapping("/jobs/{id}")
    @Transactional
    public Map<String, Object> deleteJob(@PathVariable String id) {
        AuthenticatedUser admin = SecurityUtils.requireCurrentUser();
        Job job = jobRepository.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Job not found."));
        jobMatchScoreRepository.deleteByJobId(id);
        savedJobRepository.deleteByJobId(id);
        jobApplicationRepository.deleteByJobId(id);
        jobContentAndDocumentService.deleteDocumentsForJob(id);
        jobRepository.delete(job);
        auditService.log(admin.getId(), "ADMIN_JOB_DELETED", "Deleted job '" + job.getTitle() + "' (" + id + ").");
        return Map.of("message", "Job listing deleted successfully");
    }

    @GetMapping({"/learning-resources", "/learning/resources"})
    public Map<String, Object> listLearningResources() {
        return Map.of("resources", learningResourceRepository.findAllByOrderByCreatedAtDesc());
    }

    @PostMapping({"/learning-resources", "/learning/resources"})
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    public Map<String, Object> createLearningResource(@RequestBody Map<String, Object> body) {
        String title = str(body.get("title"));
        String skill = str(body.get("skill"));
        String category = str(body.get("category")) != null ? str(body.get("category")) : "Technology";
        String platform = str(body.get("platform")) != null ? str(body.get("platform")) : "Web Resource";
        String description = str(body.get("description")) != null ? str(body.get("description")) : "";
        String resourceType = str(body.get("resource_type")) != null ? str(body.get("resource_type"))
                : (str(body.get("resourceType")) != null ? str(body.get("resourceType")) : "course");
        String difficulty = str(body.get("difficulty")) != null ? str(body.get("difficulty")) : "Beginner";
        String resourceUrl = str(body.get("resource_url")) != null ? str(body.get("resource_url")) : str(body.get("resourceUrl"));

        if (title == null || skill == null || resourceUrl == null) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Title, skill, and resource_url are required.");
        }
        String validatedUrl = LearningUrlValidator.validateRequiredHttpUrl(resourceUrl, "Resource URL");

        LearningResource lr = new LearningResource();
        lr.setTitle(title);
        lr.setSkill(skill);
        lr.setCategory(category);
        lr.setPlatform(platform);
        lr.setDescription(description);
        lr.setResourceType(resourceType.toLowerCase());
        lr.setDifficulty(difficulty);
        lr.setResourceUrl(validatedUrl);
        lr.setIsFree(body.get("is_free") != null ? Boolean.TRUE.equals(body.get("is_free"))
                : (body.get("isFree") == null || Boolean.TRUE.equals(body.get("isFree"))));
        learningResourceRepository.save(lr);

        return Map.of("message", "Learning resource created", "resource", lr);
    }

    @PutMapping({"/learning-resources/{id}", "/learning/resources/{id}"})
    @Transactional
    public Map<String, Object> updateLearningResource(@PathVariable Integer id, @RequestBody Map<String, Object> body) {
        LearningResource lr = learningResourceRepository.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Learning resource not found."));
        if (str(body.get("title")) != null) lr.setTitle(str(body.get("title")));
        if (str(body.get("skill")) != null) lr.setSkill(str(body.get("skill")));
        if (str(body.get("category")) != null) lr.setCategory(str(body.get("category")));
        if (str(body.get("platform")) != null) lr.setPlatform(str(body.get("platform")));
        if (str(body.get("description")) != null) lr.setDescription(str(body.get("description")));
        String rt = str(body.get("resource_type")) != null ? str(body.get("resource_type")) : str(body.get("resourceType"));
        if (rt != null) lr.setResourceType(rt);
        if (str(body.get("difficulty")) != null) lr.setDifficulty(str(body.get("difficulty")));
        String ru = str(body.get("resource_url")) != null ? str(body.get("resource_url")) : str(body.get("resourceUrl"));
        if (ru != null) lr.setResourceUrl(LearningUrlValidator.validateRequiredHttpUrl(ru, "Resource URL"));
        if (body.containsKey("is_free")) lr.setIsFree(Boolean.TRUE.equals(body.get("is_free")));
        else if (body.containsKey("isFree")) lr.setIsFree(Boolean.TRUE.equals(body.get("isFree")));
        learningResourceRepository.save(lr);
        return Map.of("message", "Learning resource updated", "resource", lr);
    }

    @DeleteMapping({"/learning-resources/{id}", "/learning/resources/{id}"})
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

    @RequestMapping(value = "/reports/{id}/resolve", method = {RequestMethod.PUT, RequestMethod.PATCH})
    @Transactional
    public Map<String, Object> resolveReport(@PathVariable String id, @RequestBody Map<String, Object> body) {
        AuthenticatedUser admin = SecurityUtils.requireCurrentUser();
        PostReport report = postReportRepository.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Report not found."));
        String action = str(body.get("action"));
        if ("DELETE_POST".equalsIgnoreCase(action)) {
            String postId = report.getPostId();
            report.setStatus("RESOLVED");
            postReportRepository.save(report);
            postCommentRepository.deleteByPostId(postId);
            postReportRepository.deleteByPostId(postId);
            communityPostRepository.deleteById(postId);
        } else if ("HIDE_POST".equalsIgnoreCase(action)) {
            report.setStatus("RESOLVED_HIDDEN");
            postReportRepository.save(report);
            communityPostRepository.findById(report.getPostId()).ifPresent(post -> {
                post.setIsModerated(true);
                communityPostRepository.save(post);
            });
        } else {
            report.setStatus("DISMISSED");
            postReportRepository.save(report);
            communityPostRepository.findById(report.getPostId()).ifPresent(post -> {
                post.setIsModerated(false);
                communityPostRepository.save(post);
            });
        }
        auditService.log(admin.getId(), "COMMUNITY_REPORT_RESOLVED", "Report " + id + " action=" + action);
        return Map.of("message", "Report resolved", "report", report);
    }

    @RequestMapping(value = "/users/{id}/journey", method = {RequestMethod.PUT, RequestMethod.PATCH, RequestMethod.POST})
    @Transactional
    public Map<String, Object> updateUserJourney(@PathVariable String id, @RequestBody Map<String, Object> body) {
        AuthenticatedUser admin = SecurityUtils.requireCurrentUser();
        String newJourney = str(body.get("newJourney")) != null ? str(body.get("newJourney")) : str(body.get("lifeSituation"));
        if ("CAREER_BREAK".equalsIgnoreCase(newJourney)) {
            newJourney = "CAREER_BREAK_RETURN";
        }
        String reason = str(body.get("reason"));
        String ticketId = str(body.get("ticketId"));
        if (newJourney == null || !VALID_JOURNEY_STAGES.contains(newJourney.toUpperCase())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Valid newJourney or lifeSituation is required.");
        }
        Profile profile = profileRepository.findByUserId(id).orElseGet(() -> {
            userRepository.findById(id).orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "User not found."));
            Profile np = new Profile();
            np.setUserId(id);
            np.setFullName("Member");
            np.setLifeSituation("CAREER_BREAK_RETURN");
            return np;
        });
        String prev = profile.getLifeSituation() != null ? profile.getLifeSituation() : "CAREER_BREAK_RETURN";
        profile.setLifeSituation(newJourney.toUpperCase());
        profileRepository.save(profile);

        JourneyAuditHistory hist = new JourneyAuditHistory();
        hist.setUserId(id);
        hist.setPreviousJourney(prev);
        hist.setNewJourney(profile.getLifeSituation());
        hist.setAdminId(admin.getId());
        hist.setAdminEmail(admin.getEmail());
        hist.setReason(reason != null ? reason : "Administrative lifecycle update.");
        hist.setTicketId(ticketId);
        journeyAuditHistoryRepository.save(hist);

        notificationService.notifyUser(
                id,
                "Journey Stage Updated by Admin",
                "Your lifecycle stage has been updated from " + prev + " to " + profile.getLifeSituation() + ".",
                "SYSTEM"
        );
        Map<String, Object> resp = new LinkedHashMap<>();
        resp.put("success", true);
        resp.put("message", "Journey updated from " + prev + " to " + profile.getLifeSituation());
        resp.put("previousJourney", prev);
        resp.put("newJourney", profile.getLifeSituation());
        resp.put("profile", ResponseMapper.profileMap(profile));
        resp.put("audit", hist);
        return resp;
    }

    @GetMapping("/journey-audit")
    public Map<String, Object> listJourneyAudit(@RequestParam(required = false) String userId) {
        List<JourneyAuditHistory> rows = (userId != null && !userId.isBlank())
                ? journeyAuditHistoryRepository.findByUserIdOrderByCreatedAtDesc(userId)
                : journeyAuditHistoryRepository.findAllByOrderByCreatedAtDesc();

        List<Map<String, Object>> history = new ArrayList<>();
        for (JourneyAuditHistory h : rows) {
            User u = userRepository.findById(h.getUserId()).orElse(null);
            Profile p = profileRepository.findByUserId(h.getUserId()).orElse(null);
            Map<String, Object> item = new LinkedHashMap<>();
            item.put("id", h.getId());
            item.put("userId", h.getUserId());
            item.put("previousJourney", h.getPreviousJourney());
            item.put("newJourney", h.getNewJourney());
            item.put("adminId", h.getAdminId());
            item.put("adminEmail", h.getAdminEmail());
            item.put("reason", h.getReason());
            item.put("ticketId", h.getTicketId());
            item.put("createdAt", h.getCreatedAt());
            if (u != null) {
                item.put("user", ResponseMapper.userWithProfile(u, p));
            }
            history.add(item);
        }
        return Map.of("history", history);
    }

    @GetMapping("/tickets")
    public Map<String, Object> listTickets(
            @RequestParam(required = false) String status,
            @RequestParam(required = false) String category,
            @RequestParam(required = false) String q
    ) {
        List<SupportTicket> tickets = status != null && !status.isBlank() && !"ALL".equalsIgnoreCase(status)
                ? supportTicketRepository.findByStatusOrderByCreatedAtDesc(status)
                : supportTicketRepository.findAllByOrderByCreatedAtDesc();
        String needle = q != null ? q.trim().toLowerCase() : "";

        List<Map<String, Object>> result = new ArrayList<>();
        for (SupportTicket t : tickets) {
            if (category != null && !category.isBlank() && !"ALL".equalsIgnoreCase(category)
                    && !category.equalsIgnoreCase(t.getCategory())) {
                continue;
            }
            User u = userRepository.findById(t.getUserId()).orElse(null);
            Profile p = profileRepository.findByUserId(t.getUserId()).orElse(null);
            if (!needle.isEmpty()) {
                boolean match = contains(t.getTicketNumber(), needle)
                        || contains(t.getReason(), needle)
                        || contains(t.getRequestedValue(), needle)
                        || (u != null && contains(u.getEmail(), needle))
                        || (p != null && contains(p.getFullName(), needle));
                if (!match) continue;
            }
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

    @RequestMapping(value = {"/tickets/{id}/status", "/tickets/{id}"}, method = {RequestMethod.PUT, RequestMethod.PATCH})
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
                if ("CHANGE_JOURNEY_STAGE".equals(cat) || "CHANGE_TO_MATERNITY".equals(cat)
                        || "CHANGE_TO_TRYING_JOB".equals(cat) || "CHANGE_JOURNEY".equals(cat)
                        || "PREGNANT_TO_MATERNITY".equals(cat) || "MATERNITY_TO_RETURN".equals(cat)) {
                    String target = ticket.getRequestedValue() != null ? ticket.getRequestedValue().toUpperCase() : "CAREER_BREAK_RETURN";
                    if ("CHANGE_TO_MATERNITY".equals(cat) || "PREGNANT_TO_MATERNITY".equals(cat)) target = "MATERNITY_LEAVE";
                    else if ("CHANGE_TO_TRYING_JOB".equals(cat)) target = "CAREER_BREAK_RETURN";
                    else if ("MATERNITY_TO_RETURN".equals(cat)) target = "MATERNITY_RETURN";
                    if (VALID_JOURNEY_STAGES.contains(target)) {
                        String prev = profile.getLifeSituation();
                        profile.setLifeSituation(target);
                        JourneyAuditHistory h = new JourneyAuditHistory();
                        h.setUserId(ticket.getUserId());
                        h.setPreviousJourney(prev);
                        h.setNewJourney(target);
                        h.setAdminId(admin.getId());
                        h.setAdminEmail(admin.getEmail());
                        h.setReason("Approved Ticket " + ticket.getTicketNumber());
                        h.setTicketId(ticket.getId());
                        journeyAuditHistoryRepository.save(h);
                    }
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
    public Map<String, Object> listReferrals(
            @RequestParam(required = false) String status,
            @RequestParam(required = false) String q
    ) {
        List<JobReferral> all = jobReferralRepository.findAllByOrderByCreatedAtDesc();
        String needle = q != null ? q.trim().toLowerCase() : "";
        List<Map<String, Object>> result = new ArrayList<>();
        for (JobReferral r : all) {
            if (status != null && !status.isBlank() && !"ALL".equalsIgnoreCase(status)
                    && !status.equalsIgnoreCase(r.getStatus())) {
                continue;
            }
            User u = userRepository.findById(r.getReferrerId()).orElse(null);
            Profile p = profileRepository.findByUserId(r.getReferrerId()).orElse(null);
            if (!needle.isEmpty()) {
                boolean match = contains(r.getCandidateName(), needle)
                        || contains(r.getCandidateEmail(), needle)
                        || contains(r.getCompanyName(), needle)
                        || contains(r.getJobTitle(), needle)
                        || (u != null && contains(u.getEmail(), needle))
                        || (p != null && contains(p.getFullName(), needle));
                if (!match) continue;
            }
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

    @RequestMapping(value = {"/referrals/{id}/verify", "/referrals/{id}"}, method = {RequestMethod.PUT, RequestMethod.PATCH})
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

    @GetMapping({"/facilities", "/healthcare/facilities"})
    public Map<String, Object> listFacilities() {
        List<HealthcareFacility> facilities = facilityRepository.findAllByOrderByCreatedAtDesc();
        List<Map<String, Object>> enriched = facilities.stream()
                .map(this::enrichFacility)
                .toList();
        return Map.of("facilities", enriched);
    }

    @PostMapping({"/facilities", "/healthcare/facilities"})
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    public Map<String, Object> createFacility(@RequestBody Map<String, Object> body) {
        String name = str(body.get("name"));
        String location = str(body.get("location"));
        String specialties = str(body.get("specialties")) != null ? str(body.get("specialties")) : "Maternity & Obstetrics Care";
        String phone = str(body.get("phone"));
        if (name == null || location == null || phone == null) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Hospital name, location, and phone are required.");
        }

        String username = str(body.get("username"));
        if (username == null) username = str(body.get("adminUsername"));
        if (username == null) username = str(body.get("email"));

        String rawPassword = str(body.get("password"));
        if (rawPassword == null) rawPassword = str(body.get("temporaryPassword"));

        String adminName = str(body.get("adminName"));
        if (adminName == null) adminName = name + " Administrator";

        boolean isActive = body.get("isActive") == null || Boolean.TRUE.equals(body.get("isActive"));

        if (username != null && !username.trim().isEmpty()) {
            username = username.trim().toLowerCase();
            if (userRepository.findByEmailIgnoreCase(username).isPresent()) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "Username / email '" + username + "' is already in use.");
            }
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
        f.setIsActive(isActive);
        f.setVerificationStatus(Boolean.TRUE.equals(f.getIsVerified()) ? "VERIFIED" : "PENDING");
        facilityRepository.save(f);

        Map<String, Object> credentials = null;
        if (username != null && !username.trim().isEmpty()) {
            if (rawPassword == null || rawPassword.trim().isEmpty()) {
                rawPassword = "HospPass@" + ((int)(Math.random() * 900000) + 100000);
            }

            User u = new User();
            u.setEmail(username);
            u.setPassword(passwordEncoder.encode(rawPassword));
            u.setRole("HOSPITAL_ADMIN");
            u.setStatus(isActive ? "ACTIVE" : "SUSPENDED");
            userRepository.save(u);

            Profile p = new Profile();
            p.setUserId(u.getId());
            p.setFullName(adminName);
            p.setLifeSituation("HOSPITAL");
            p.setAdditionalSupportRequirements("MUST_CHANGE_PASSWORD");
            profileRepository.save(p);

            f.setOwnerUserId(u.getId());
            f.setEmail(username);
            facilityRepository.save(f);

            HospitalStaff staff = new HospitalStaff();
            staff.setHospitalId(f.getId());
            staff.setUserId(u.getId());
            staff.setStaffRole("HOSPITAL_ADMIN");
            staff.setFullName(adminName);
            staff.setDepartment("Administration");
            staff.setSpecialization(specialties);
            staff.setPhone(phone);
            staff.setIsActive(isActive);
            staffRepository.save(staff);

            credentials = new LinkedHashMap<>();
            credentials.put("hospitalName", f.getName());
            credentials.put("hospitalId", f.getId());
            credentials.put("username", username);
            credentials.put("temporaryPassword", rawPassword);
            credentials.put("adminName", adminName);
            credentials.put("mustChangePassword", true);
        }

        AuthenticatedUser admin = SecurityUtils.requireCurrentUser();
        auditService.log(
                admin.getId(),
                "HOSPITAL_PROVISIONED",
                "Admin provisioned hospital account: " + f.getName() + (username != null ? " with admin: " + username : "")
        );

        Map<String, Object> resp = new LinkedHashMap<>();
        resp.put("message", "Hospital successfully provisioned");
        resp.put("facility", enrichFacility(f));
        if (credentials != null) {
            resp.put("credentials", credentials);
        }
        return resp;
    }

    @PutMapping({"/facilities/{id}", "/healthcare/facilities/{id}"})
    @Transactional
    public Map<String, Object> updateFacility(@PathVariable String id, @RequestBody Map<String, Object> body) {
        HealthcareFacility f = facilityRepository.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Facility not found."));
        if (str(body.get("name")) != null) f.setName(str(body.get("name")));
        if (str(body.get("location")) != null) f.setLocation(str(body.get("location")));
        if (str(body.get("city")) != null) f.setCity(str(body.get("city")));
        if (str(body.get("specialties")) != null) f.setSpecialties(str(body.get("specialties")));
        if (str(body.get("phone")) != null) f.setPhone(str(body.get("phone")));
        if (str(body.get("emergencyPhone")) != null) f.setEmergencyPhone(str(body.get("emergencyPhone")));
        if (str(body.get("websiteUrl")) != null) f.setWebsiteUrl(str(body.get("websiteUrl")));
        if (str(body.get("facilityType")) != null) f.setFacilityType(str(body.get("facilityType")));

        if (body.containsKey("isActive")) {
            boolean active = Boolean.TRUE.equals(body.get("isActive"));
            f.setIsActive(active);
            if (f.getOwnerUserId() != null) {
                userRepository.findById(f.getOwnerUserId()).ifPresent(u -> {
                    u.setStatus(active ? "ACTIVE" : "SUSPENDED");
                    userRepository.save(u);
                });
                staffRepository.findFirstByUserId(f.getOwnerUserId()).ifPresent(s -> {
                    s.setIsActive(active);
                    staffRepository.save(s);
                });
            }
        }
        if (body.containsKey("isVerified")) {
            boolean verified = Boolean.TRUE.equals(body.get("isVerified"));
            f.setIsVerified(verified);
            f.setVerificationStatus(verified ? "VERIFIED" : "PENDING");
        }

        String adminName = str(body.get("adminName"));
        if (adminName != null && f.getOwnerUserId() != null) {
            profileRepository.findByUserId(f.getOwnerUserId()).ifPresent(p -> {
                p.setFullName(adminName);
                profileRepository.save(p);
            });
            staffRepository.findFirstByUserId(f.getOwnerUserId()).ifPresent(s -> {
                s.setFullName(adminName);
                staffRepository.save(s);
            });
        }

        facilityRepository.save(f);
        return Map.of("message", "Facility updated", "facility", enrichFacility(f));
    }

    @PostMapping({"/facilities/{id}/reset-credentials", "/healthcare/facilities/{id}/reset-credentials"})
    @Transactional
    public Map<String, Object> resetHospitalCredentials(@PathVariable String id, @RequestBody(required = false) Map<String, Object> body) {
        HealthcareFacility f = facilityRepository.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Hospital not found."));

        String newPassword = body != null && str(body.get("temporaryPassword")) != null
                ? str(body.get("temporaryPassword")).trim()
                : ("HospPass@" + ((int)(Math.random() * 900000) + 100000));

        if (newPassword.length() < 6) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Password must be at least 6 characters.");
        }

        User adminUser = null;
        if (f.getOwnerUserId() != null) {
            adminUser = userRepository.findById(f.getOwnerUserId()).orElse(null);
        }
        if (adminUser == null) {
            Optional<HospitalStaff> staff = staffRepository.findFirstByHospitalIdAndStaffRole(f.getId(), "HOSPITAL_ADMIN");
            if (staff.isPresent() && staff.get().getUserId() != null) {
                adminUser = userRepository.findById(staff.get().getUserId()).orElse(null);
                if (adminUser != null) {
                    f.setOwnerUserId(adminUser.getId());
                    facilityRepository.save(f);
                }
            }
        }

        if (adminUser == null) {
            String username = (f.getName().toLowerCase().replaceAll("[^a-z0-9]", "") + ".admin");
            if (userRepository.findByEmailIgnoreCase(username).isPresent()) {
                username = username + ((int)(Math.random() * 900) + 100);
            }
            adminUser = new User();
            adminUser.setEmail(username);
            adminUser.setRole("HOSPITAL_ADMIN");
            adminUser.setStatus("ACTIVE");
            adminUser.setPassword(passwordEncoder.encode(newPassword));
            userRepository.save(adminUser);

            Profile p = new Profile();
            p.setUserId(adminUser.getId());
            p.setFullName(f.getName() + " Administrator");
            p.setLifeSituation("HOSPITAL");
            p.setAdditionalSupportRequirements("MUST_CHANGE_PASSWORD");
            profileRepository.save(p);

            f.setOwnerUserId(adminUser.getId());
            f.setEmail(username);
            facilityRepository.save(f);

            HospitalStaff staff = new HospitalStaff();
            staff.setHospitalId(f.getId());
            staff.setUserId(adminUser.getId());
            staff.setStaffRole("HOSPITAL_ADMIN");
            staff.setFullName(p.getFullName());
            staff.setDepartment("Administration");
            staff.setPhone(f.getPhone());
            staff.setIsActive(true);
            staffRepository.save(staff);
        } else {
            adminUser.setPassword(passwordEncoder.encode(newPassword));
            adminUser.setStatus("ACTIVE");
            userRepository.save(adminUser);

            final String adminId = adminUser.getId();
            Profile p = profileRepository.findByUserId(adminId).orElseGet(() -> {
                Profile newP = new Profile();
                newP.setUserId(adminId);
                newP.setFullName(f.getName() + " Administrator");
                newP.setLifeSituation("HOSPITAL");
                return newP;
            });
            p.setAdditionalSupportRequirements("MUST_CHANGE_PASSWORD");
            profileRepository.save(p);
        }

        AuthenticatedUser currentAdmin = SecurityUtils.requireCurrentUser();
        auditService.log(
                currentAdmin.getId(),
                "HOSPITAL_CREDENTIALS_RESET",
                "Admin reset temporary credentials for hospital: " + f.getName() + " (username: " + adminUser.getEmail() + ")"
        );

        Map<String, Object> credentials = new LinkedHashMap<>();
        credentials.put("hospitalName", f.getName());
        credentials.put("hospitalId", f.getId());
        credentials.put("username", adminUser.getEmail());
        credentials.put("temporaryPassword", newPassword);
        credentials.put("mustChangePassword", true);

        return Map.of(
                "message", "Temporary credentials successfully generated for " + f.getName(),
                "credentials", credentials,
                "facility", enrichFacility(f)
        );
    }

    @GetMapping({"/hospital-registrations", "/healthcare/registrations"})
    public Map<String, Object> listHospitalRegistrations(
            @RequestParam(required = false, defaultValue = "ALL") String status,
            @RequestParam(required = false) String search
    ) {
        AuthenticatedUser admin = SecurityUtils.requireCurrentUser();
        if (!"ADMIN".equalsIgnoreCase(admin.getRole())) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Only platform administrators can inspect hospital registration requests.");
        }
        List<HealthcareFacility> all = facilityRepository.findAllByOrderByCreatedAtDesc();
        long pendingCount = all.stream().filter(f -> isPendingStatus(f.getVerificationStatus())).count();
        long approvedCount = all.stream().filter(HealthcareFacility::isVerificationApproved).count();
        long rejectedCount = all.stream().filter(f -> "REJECTED".equalsIgnoreCase(f.getVerificationStatus())).count();

        String statusFilter = status != null ? status.trim().toUpperCase() : "ALL";
        String q = search != null ? search.trim().toLowerCase() : "";

        List<Map<String, Object>> registrations = all.stream()
                .filter(f -> {
                    if ("ALL".equals(statusFilter)) return true;
                    if ("PENDING".equals(statusFilter) || "PENDING_APPROVAL".equals(statusFilter)) {
                        return isPendingStatus(f.getVerificationStatus());
                    }
                    if ("APPROVED".equals(statusFilter) || "VERIFIED".equals(statusFilter)) {
                        return f.isVerificationApproved();
                    }
                    return statusFilter.equalsIgnoreCase(f.getVerificationStatus());
                })
                .filter(f -> {
                    if (q.isEmpty()) return true;
                    return contains(f.getName(), q)
                            || contains(f.getRegistrationNumber(), q)
                            || contains(f.getContactPersonName(), q)
                            || contains(f.getEmail(), q)
                            || contains(f.getCity(), q);
                })
                .map(this::enrichFacility)
                .toList();

        return Map.of(
                "registrations", registrations,
                "summary", Map.of(
                        "total", all.size(),
                        "pending", pendingCount,
                        "approved", approvedCount,
                        "rejected", rejectedCount
                )
        );
    }

    private boolean isPendingStatus(String s) {
        return s == null || s.isBlank() || "PENDING".equalsIgnoreCase(s) || "PENDING_APPROVAL".equalsIgnoreCase(s);
    }

    @RequestMapping(
            value = {"/facilities/{id}/verify", "/healthcare/facilities/{id}/verify", "/hospital-registrations/{id}/decision"},
            method = {RequestMethod.PUT, RequestMethod.POST}
    )
    @Transactional
    public Map<String, Object> verifyFacility(@PathVariable String id, @RequestBody(required = false) Map<String, Object> body) {
        AuthenticatedUser admin = SecurityUtils.requireCurrentUser();
        if (!"ADMIN".equalsIgnoreCase(admin.getRole())) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Only platform administrators can approve or reject hospital registrations.");
        }
        HealthcareFacility f = facilityRepository.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Facility not found."));
        String status = body != null
                ? (str(body.get("verificationStatus")) != null ? str(body.get("verificationStatus")) : str(body.get("decision")))
                : null;
        boolean verified = body != null && body.containsKey("isVerified")
                ? Boolean.TRUE.equals(body.get("isVerified"))
                : (status == null || (!"REJECTED".equalsIgnoreCase(status) && !"REJECT".equalsIgnoreCase(status)));

        boolean isApprove = verified || "APPROVED".equalsIgnoreCase(status) || "APPROVE".equalsIgnoreCase(status) || "VERIFIED".equalsIgnoreCase(status);
        String finalStatus = isApprove ? "APPROVED" : "REJECTED";
        f.setIsVerified(isApprove);
        f.setVerificationStatus(finalStatus);
        if (!isApprove) {
            f.setIsActive(false);
            String reason = body != null
                    ? (str(body.get("rejectionReason")) != null ? str(body.get("rejectionReason")) : str(body.get("reason")))
                    : null;
            f.setRejectionReason(reason != null ? reason : "Verification requirements not met.");
        } else {
            f.setIsActive(true);
            f.setRejectionReason(null);
            if (f.getOwnerUserId() != null) {
                userRepository.findById(f.getOwnerUserId()).ifPresent(u -> {
                    if (!"ACTIVE".equalsIgnoreCase(u.getStatus())) {
                        u.setStatus("ACTIVE");
                        userRepository.save(u);
                    }
                });
                staffRepository.findFirstByUserId(f.getOwnerUserId()).ifPresent(s -> {
                    s.setIsActive(true);
                    staffRepository.save(s);
                });
            }
        }
        facilityRepository.save(f);

        auditService.log(
                admin.getId(),
                isApprove ? "HOSPITAL_REGISTRATION_APPROVED" : "HOSPITAL_REGISTRATION_REJECTED",
                (isApprove ? "Approved hospital registration: " : "Rejected hospital registration: ") + f.getName()
                        + (!isApprove && f.getRejectionReason() != null ? " — Reason: " + f.getRejectionReason() : "")
        );

        if (f.getOwnerUserId() != null) {
            notificationService.createNotification(
                    f.getOwnerUserId(),
                    "HOSPITAL",
                    "Profile Updates",
                    isApprove ? "Hospital Registration Approved" : "Hospital Registration Rejected",
                    isApprove
                            ? "Congratulations! Your hospital registration for " + f.getName() + " has been approved by the platform administrator. Full operational access and patient hospital association are now enabled."
                            : "Your hospital registration for " + f.getName() + " was reviewed and rejected. Reason: " + (f.getRejectionReason() != null ? f.getRejectionReason() : "Please contact support."),
                    isApprove ? "HOSPITAL_REGISTRATION_APPROVED" : "HOSPITAL_REGISTRATION_REJECTED",
                    f.getId(),
                    admin.getId(),
                    "Platform Administrator"
            );
        }

        return Map.of("message", "Hospital registration " + finalStatus.toLowerCase(), "facility", enrichFacility(f));
    }

    @DeleteMapping({"/facilities/{id}", "/healthcare/facilities/{id}"})
    @Transactional
    public Map<String, Object> deleteFacility(@PathVariable String id) {
        if (!facilityRepository.existsById(id)) {
            throw new ApiException(HttpStatus.NOT_FOUND, "Facility not found.");
        }
        facilityRepository.deleteById(id);
        return Map.of("message", "Facility deleted");
    }

    @PostMapping({"/facilities/account", "/healthcare/facilities/account", "/hospitals/account"})
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    public Map<String, Object> createHospitalAccount(@RequestBody Map<String, Object> body) {
        AuthenticatedUser admin = SecurityUtils.requireCurrentUser();
        if (!"ADMIN".equalsIgnoreCase(admin.getRole())) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Only platform administrators can create hospital portal accounts.");
        }

        String hospitalId = str(body.get("hospitalId"));
        String username = str(body.get("username"));
        String temporaryPassword = str(body.get("temporaryPassword"));
        String confirmPassword = str(body.get("confirmPassword"));

        if (hospitalId == null) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Hospital selection is required.");
        }
        if (username == null || username.isBlank()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Username / Email is required.");
        }
        if (temporaryPassword == null || temporaryPassword.length() < 6) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Temporary password must be at least 6 characters.");
        }
        if (!temporaryPassword.equals(confirmPassword)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Temporary password and confirmation do not match.");
        }

        HealthcareFacility facility = facilityRepository.findById(hospitalId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Selected hospital was not found."));

        // Single account rule: One hospital has one Hospital Portal login account.
        if (facility.getOwnerUserId() != null && !facility.getOwnerUserId().isBlank()) {
            User existingOwner = userRepository.findById(facility.getOwnerUserId()).orElse(null);
            if (existingOwner != null && "HOSPITAL_ADMIN".equalsIgnoreCase(existingOwner.getRole())) {
                throw new ApiException(HttpStatus.CONFLICT, "This hospital already has a Hospital Portal account (" + existingOwner.getEmail() + "). Only one account is permitted per hospital.");
            }
        }

        if (staffRepository != null) {
            List<HospitalStaff> admins = staffRepository.findByHospitalIdAndStaffRoleAndIsActiveTrueOrderByFullNameAsc(hospitalId, "HOSPITAL_ADMIN");
            if (!admins.isEmpty()) {
                throw new ApiException(HttpStatus.CONFLICT, "This hospital already has an active Hospital Administrator account. Only one account is permitted per hospital.");
            }
        }

        String normalizedEmail = username.trim().toLowerCase();
        if (userRepository.findByEmailIgnoreCase(normalizedEmail).isPresent()) {
            throw new ApiException(HttpStatus.CONFLICT, "A user account with this username/email already exists.");
        }

        User user = new User();
        user.setEmail(normalizedEmail);
        user.setPassword(passwordEncoder != null ? passwordEncoder.encode(temporaryPassword) : temporaryPassword);
        user.setRole("HOSPITAL_ADMIN");
        user.setStatus("ACTIVE");
        user.setMustChangePassword(true);
        user = userRepository.save(user);

        facility.setOwnerUserId(user.getId());
        facilityRepository.save(facility);

        Profile profile = new Profile();
        profile.setUserId(user.getId());
        profile.setFullName(facility.getName() + " Admin");
        profile.setHeadline("Hospital Administrator @ " + facility.getName());
        profile.setPhone(facility.getPhone());
        profile.setPreferredHospitalId(facility.getId());
        profile.setPreferredHospitalName(facility.getName());
        profileRepository.save(profile);

        HospitalStaff staff = new HospitalStaff();
        staff.setHospitalId(facility.getId());
        staff.setUserId(user.getId());
        staff.setStaffRole("HOSPITAL_ADMIN");
        staff.setFullName(facility.getName() + " Admin");
        staff.setDepartment("Hospital Administration");
        staff.setLicenseNumber(facility.getRegistrationNumber());
        staff.setIsActive(true);
        staff = staffRepository.save(staff);

        auditService.log(admin.getId(), "HOSPITAL_ACCOUNT_CREATED", "Created Hospital Portal account for " + facility.getName() + " (" + normalizedEmail + ")");

        Map<String, Object> response = new LinkedHashMap<>();
        response.put("message", "Hospital portal account created successfully.");
        response.put("hospitalId", facility.getId());
        response.put("hospitalName", facility.getName());
        response.put("username", user.getEmail());
        response.put("mustChangePassword", user.getMustChangePassword());
        response.put("userId", user.getId());
        if (staff != null) {
            response.put("staffId", staff.getId());
        }
        return response;
    }

    private Map<String, Object> enrichFacility(HealthcareFacility f) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", f.getId());
        m.put("name", f.getName());
        m.put("facilityType", f.getFacilityType());
        m.put("location", f.getLocation());
        m.put("city", f.getCity());
        m.put("phone", f.getPhone());
        m.put("emergencyPhone", f.getEmergencyPhone());
        m.put("specialties", f.getSpecialties());
        m.put("websiteUrl", f.getWebsiteUrl());
        m.put("appointmentUrl", f.getAppointmentUrl());
        m.put("distanceEstimate", f.getDistanceEstimate());
        m.put("rating", f.getRating());
        m.put("isVerified", f.getIsVerified());
        m.put("isActive", f.getIsActive());
        m.put("verificationStatus", f.getVerificationStatus());
        m.put("isVerificationApproved", f.isVerificationApproved());
        m.put("profileApprovalStatus", f.getProfileApprovalStatus());
        m.put("registrationNumber", f.getRegistrationNumber());
        m.put("contactPersonName", f.getContactPersonName());
        m.put("state", f.getState());
        m.put("registrationCertificateUrl", f.getRegistrationCertificateUrl());
        m.put("verificationDocumentsUrl", f.getVerificationDocumentsUrl());
        m.put("rejectionReason", f.getRejectionReason());
        m.put("timezone", f.getTimezone());
        m.put("ownerUserId", f.getOwnerUserId());
        m.put("email", f.getEmail());
        m.put("createdAt", f.getCreatedAt());
        m.put("updatedAt", f.getUpdatedAt());

        User adminUser = null;
        if (f.getOwnerUserId() != null) {
            adminUser = userRepository.findById(f.getOwnerUserId()).orElse(null);
        }
        if (adminUser == null) {
            Optional<HospitalStaff> staff = staffRepository.findFirstByHospitalIdAndStaffRole(f.getId(), "HOSPITAL_ADMIN");
            if (staff.isPresent() && staff.get().getUserId() != null) {
                adminUser = userRepository.findById(staff.get().getUserId()).orElse(null);
            }
        }

        if (adminUser != null) {
            m.put("adminUserId", adminUser.getId());
            m.put("adminUsername", adminUser.getEmail());
            m.put("adminStatus", adminUser.getStatus());
            Profile p = profileRepository.findByUserId(adminUser.getId()).orElse(null);
            m.put("adminName", p != null && p.getFullName() != null ? p.getFullName() : f.getName() + " Administrator");
            boolean mustChange = p != null && "MUST_CHANGE_PASSWORD".equalsIgnoreCase(p.getAdditionalSupportRequirements());
            m.put("mustChangePassword", mustChange);
            m.put("credentialStatus", mustChange ? "TEMPORARY" : "ACTIVE");
        } else {
            m.put("adminUserId", null);
            m.put("adminUsername", f.getEmail());
            m.put("adminStatus", Boolean.TRUE.equals(f.getIsActive()) ? "ACTIVE" : "SUSPENDED");
            m.put("adminName", "Hospital Administrator");
            m.put("mustChangePassword", false);
            m.put("credentialStatus", "UNLINKED");
        }
        return m;
    }

    @GetMapping("/profile-revisions")
    public Map<String, Object> listProfileRevisions(
            @RequestParam(required = false, defaultValue = "ALL") String type,
            @RequestParam(required = false) String organizationType,
            @RequestParam(required = false, defaultValue = "ALL") String status,
            @RequestParam(required = false) String search
    ) {
        SecurityUtils.requireCurrentUser();
        String effectiveType = (!"ALL".equalsIgnoreCase(type))
                ? type
                : (organizationType != null && !organizationType.isBlank() ? organizationType : "ALL");
        return profileRevisionService.listRevisionsForAdmin(effectiveType, status, search);
    }

    @GetMapping("/profile-revisions/{id}")
    public Map<String, Object> getProfileRevision(@PathVariable String id) {
        SecurityUtils.requireCurrentUser();
        return profileRevisionService.getRevisionDetails(id);
    }

    @RequestMapping(value = "/profile-revisions/{id}/approve", method = {RequestMethod.POST, RequestMethod.PUT})
    public Map<String, Object> approveProfileRevision(
            @PathVariable String id,
            @RequestBody(required = false) Map<String, Object> body
    ) {
        AuthenticatedUser admin = SecurityUtils.requireCurrentUser();
        String notes = body != null ? str(body.get("adminNotes")) : null;
        return profileRevisionService.approveRevision(id, admin, notes);
    }

    @RequestMapping(value = "/profile-revisions/{id}/reject", method = {RequestMethod.POST, RequestMethod.PUT})
    public Map<String, Object> rejectProfileRevision(
            @PathVariable String id,
            @RequestBody(required = false) Map<String, Object> body
    ) {
        AuthenticatedUser admin = SecurityUtils.requireCurrentUser();
        String reason = body != null
                ? (str(body.get("rejectionReason")) != null ? str(body.get("rejectionReason")) : str(body.get("reason")))
                : null;
        return profileRevisionService.rejectRevision(id, admin, reason);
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
