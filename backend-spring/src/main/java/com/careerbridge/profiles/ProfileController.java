package com.careerbridge.profiles;

import com.careerbridge.admin.AuditService;
import com.careerbridge.common.ResponseMapper;
import com.careerbridge.config.ApiException;
import com.careerbridge.dashboard.DashboardConfigurationService;
import com.careerbridge.healthcare.MaternalPatient;
import com.careerbridge.healthcare.MaternalPatientRepository;
import com.careerbridge.security.AuthenticatedUser;
import com.careerbridge.security.SecurityUtils;
import com.careerbridge.tickets.SupportTicket;
import com.careerbridge.tickets.SupportTicketRepository;
import org.springframework.http.HttpStatus;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.time.Instant;
import java.util.Map;
import java.util.concurrent.ThreadLocalRandom;

@RestController
@RequestMapping("/api/profile")
public class ProfileController {

    private final ProfileRepository profileRepository;
    private final PassportRepository passportRepository;
    private final SupportTicketRepository supportTicketRepository;
    private final UserSupportRequirementRepository supportRequirementRepository;
    private final MaternalPatientRepository maternalPatientRepository;
    private final AuditService auditService;

    public ProfileController(
            ProfileRepository profileRepository,
            PassportRepository passportRepository,
            SupportTicketRepository supportTicketRepository,
            UserSupportRequirementRepository supportRequirementRepository,
            MaternalPatientRepository maternalPatientRepository,
            AuditService auditService
    ) {
        this.profileRepository = profileRepository;
        this.passportRepository = passportRepository;
        this.supportTicketRepository = supportTicketRepository;
        this.supportRequirementRepository = supportRequirementRepository;
        this.maternalPatientRepository = maternalPatientRepository;
        this.auditService = auditService;
    }

    @GetMapping
    @Transactional
    public Map<String, Object> getProfile() {
        AuthenticatedUser user = SecurityUtils.requireCurrentUser();
        Profile profile = profileRepository.findByUserId(user.getId())
                .orElseGet(() -> createDefaultProfile(user));
        return Map.of("profile", ResponseMapper.profileMap(profile));
    }

    @PutMapping
    @Transactional
    public Map<String, Object> updateProfile(@RequestBody Map<String, Object> body) {
        AuthenticatedUser user = SecurityUtils.requireCurrentUser();
        Profile existing = profileRepository.findByUserId(user.getId())
                .orElseGet(() -> createDefaultProfile(user));

        Object requestedSituation = body.get("lifeSituation");
        boolean isOnboarding = Boolean.TRUE.equals(body.get("isOnboarding"));
        if (requestedSituation != null
                && !requestedSituation.toString().isBlank()
                && !requestedSituation.toString().equals(existing.getLifeSituation())
                && !"ADMIN".equalsIgnoreCase(user.getRole())
                && !isOnboarding) {
            throw new ApiException(HttpStatus.FORBIDDEN,
                    "Lifecycle Journey Stage is locked and cannot be edited directly. Please submit a Support & Change Request Ticket to the Platform Admin for review.");
        }

        if (body.containsKey("fullName") && body.get("fullName") != null && !body.get("fullName").toString().isBlank()) {
            existing.setFullName(body.get("fullName").toString().trim());
        }
        if (body.containsKey("phone")) existing.setPhone(asNullableStr(body.get("phone")));
        if (body.containsKey("headline")) existing.setHeadline(asNullableStr(body.get("headline")));
        if (body.containsKey("bio")) existing.setBio(asNullableStr(body.get("bio")));
        if (("ADMIN".equalsIgnoreCase(user.getRole()) || isOnboarding) && requestedSituation != null && !requestedSituation.toString().isBlank()) {
            existing.setLifeSituation(requestedSituation.toString().trim());
        }
        if (body.containsKey("pregnancyStage")) existing.setPregnancyStage(asNullableStr(body.get("pregnancyStage")));
        if (body.containsKey("expectedDeliveryDate")) existing.setExpectedDeliveryDate(asNullableStr(body.get("expectedDeliveryDate")));
        if (body.containsKey("healthcareSupportPreferences")) existing.setHealthcareSupportPreferences(asNullableStr(body.get("healthcareSupportPreferences")));
        if (body.containsKey("postpartumSupportPreferences")) existing.setPostpartumSupportPreferences(asNullableStr(body.get("postpartumSupportPreferences")));
        if (body.containsKey("additionalSupportRequirements")) {
            String rawReqs = asNullableStr(body.get("additionalSupportRequirements"));
            existing.setAdditionalSupportRequirements(rawReqs);
            if (rawReqs != null) {
                java.util.List<String> parsed = DashboardConfigurationService.parseSupportRequirements(rawReqs);
                supportRequirementRepository.deleteByUserId(user.getId());
                supportRequirementRepository.flush();
                for (String code : parsed) {
                    UserSupportRequirement req = new UserSupportRequirement();
                    req.setUserId(user.getId());
                    req.setRequirementCode(code);
                    supportRequirementRepository.save(req);
                }
            }
        }
        if (isOnboarding) {
            existing.setOnboardingStatus("COMPLETED");
            existing.setOnboardingCompleted(true);
            existing.setPrivacyAccepted(true);
            existing.setTermsAccepted(true);
        }
        if (body.containsKey("leaveStartDate")) existing.setLeaveStartDate(asNullableStr(body.get("leaveStartDate")));
        if (body.containsKey("expectedReturnDate")) existing.setExpectedReturnDate(asNullableStr(body.get("expectedReturnDate")));
        if (body.containsKey("childcarePreference")) existing.setChildcarePreference(asNullableStr(body.get("childcarePreference")));
        if (body.containsKey("preferredHospitalId")) {
            String requestedHospId = asNullableStr(body.get("preferredHospitalId"));
            MaternalPatient mat = maternalPatientRepository.findByUserId(user.getId()).orElse(null);
            boolean hasActiveApprovedHospital = mat != null
                    && mat.getAssignedHospitalId() != null
                    && !mat.getAssignedHospitalId().isBlank()
                    && "APPROVED".equalsIgnoreCase(mat.getHospitalRegistrationStatus());
            if (hasActiveApprovedHospital && (requestedHospId == null || !mat.getAssignedHospitalId().equals(requestedHospId))) {
                throw new ApiException(HttpStatus.CONFLICT,
                        "Changing your active registered hospital requires submitting a hospital transfer request for approval.");
            }
            existing.setPreferredHospitalId(requestedHospId);
        }
        if (body.containsKey("preferredHospitalName")) {
            MaternalPatient mat = maternalPatientRepository.findByUserId(user.getId()).orElse(null);
            boolean hasActiveApprovedHospital = mat != null
                    && mat.getAssignedHospitalId() != null
                    && !mat.getAssignedHospitalId().isBlank()
                    && "APPROVED".equalsIgnoreCase(mat.getHospitalRegistrationStatus());
            if (!hasActiveApprovedHospital) {
                existing.setPreferredHospitalName(asNullableStr(body.get("preferredHospitalName")));
            }
        }
        if (body.containsKey("previousRole")) existing.setPreviousRole(asNullableStr(body.get("previousRole")));
        if (body.containsKey("previousCompany")) existing.setPreviousCompany(asNullableStr(body.get("previousCompany")));
        if (body.containsKey("previousCTC")) existing.setPreviousCTC(asNullableStr(body.get("previousCTC")));
        if (body.containsKey("previousIndustry")) existing.setPreviousIndustry(asNullableStr(body.get("previousIndustry")));
        if (body.containsKey("previousEmploymentDetails")) existing.setPreviousEmploymentDetails(asNullableStr(body.get("previousEmploymentDetails")));
        if (body.containsKey("yearsExperience") && body.get("yearsExperience") instanceof Number n) {
            existing.setYearsExperience(Math.max(0, n.intValue()));
        }
        if (body.containsKey("breakStartDate")) existing.setBreakStartDate(asNullableStr(body.get("breakStartDate")));
        if (body.containsKey("breakDuration")) existing.setBreakDuration(asNullableStr(body.get("breakDuration")));
        if (body.containsKey("breakReason")) existing.setBreakReason(asNullableStr(body.get("breakReason")));
        if (body.containsKey("breakReasonOther")) existing.setBreakReasonOther(asNullableStr(body.get("breakReasonOther")));
        if (body.containsKey("skills")) existing.setSkills(asNullableStr(body.get("skills")));
        if (body.containsKey("careerGoals")) existing.setCareerGoals(asNullableStr(body.get("careerGoals")));
        if (body.containsKey("targetRole")) existing.setTargetRole(asNullableStr(body.get("targetRole")));
        if (body.containsKey("preferredLocation")) existing.setPreferredLocation(asNullableStr(body.get("preferredLocation")));
        if (body.containsKey("workPreference")) existing.setWorkPreference(asNullableStr(body.get("workPreference")));
        if (body.containsKey("availability")) existing.setAvailability(asNullableStr(body.get("availability")));
        if (body.containsKey("preferredLearning")) existing.setPreferredLearning(asNullableStr(body.get("preferredLearning")));
        if (body.containsKey("profileVisibility") && body.get("profileVisibility") != null) {
            existing.setProfileVisibility(body.get("profileVisibility").toString());
        }

        long entryCount = passportRepository.countByUserId(user.getId());
        existing.setReadinessScore(ResponseMapper.computeReadinessScore(existing, entryCount));
        profileRepository.save(existing);

        return Map.of(
                "message", "Profile updated",
                "profile", ResponseMapper.profileMap(existing)
        );
    }

    @PostMapping("/placement-request")
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    public Map<String, Object> submitPlacementRequest(@RequestBody Map<String, Object> body) {
        AuthenticatedUser user = SecurityUtils.requireCurrentUser();
        String jobTitle = asNullableStr(body.get("jobTitle"));
        String companyName = asNullableStr(body.get("companyName"));
        String placementDateStr = asNullableStr(body.get("placementDate"));
        String additionalNotes = asNullableStr(body.get("additionalNotes"));

        if (jobTitle == null || companyName == null) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Job title and company name are required.");
        }

        Profile profile = profileRepository.findByUserId(user.getId()).orElse(null);

        String ticketNumber = "TK-" + Long.toString(System.currentTimeMillis(), 36).toUpperCase()
                + "-" + ThreadLocalRandom.current().nextInt(100, 999);

        SupportTicket ticket = new SupportTicket();
        ticket.setTicketNumber(ticketNumber);
        ticket.setUserId(user.getId());
        ticket.setCategory("CONFIRM_PLACEMENT");
        ticket.setCurrentValue(profile != null && Boolean.TRUE.equals(profile.getIsPlaced())
                ? "Placed at " + profile.getPlacementEmployer()
                : "Actively Seeking Returnship");
        ticket.setRequestedValue(jobTitle + " at " + companyName + (placementDateStr != null ? " (Joined: " + placementDateStr + ")" : ""));
        ticket.setReason(additionalNotes != null ? additionalNotes : "Submitted placement verification request for returnship completion.");
        ticket.setStatus("PENDING");
        supportTicketRepository.save(ticket);

        if (profile != null) {
            profile.setPlacementEmployer(companyName);
            profile.setPlacementJobTitle(jobTitle);
            profile.setPlacementDate(parseInstantOrNow(placementDateStr));
            profile.setPlacementStatus("PENDING_VERIFICATION");
            profile.setPlacementVerified(false);
            profileRepository.save(profile);
        }

        auditService.log(user.getId(), "PLACEMENT_VERIFICATION_REQUESTED",
                "Submitted placement confirmation ticket " + ticketNumber + " for " + jobTitle + " at " + companyName);

        return Map.of(
                "message", "Placement request submitted to Admin for verification.",
                "ticket", ticket
        );
    }

    private Instant parseInstantOrNow(String raw) {
        if (raw == null || raw.isBlank()) return Instant.now();
        try {
            return Instant.parse(raw);
        } catch (Exception e) {
            try {
                return Instant.parse(raw + "T00:00:00Z");
            } catch (Exception ignored) {
                return Instant.now();
            }
        }
    }

    private Profile createDefaultProfile(AuthenticatedUser user) {
        Profile p = new Profile();
        p.setUserId(user.getId());
        String localPart = user.getEmail() != null && user.getEmail().contains("@")
                ? user.getEmail().substring(0, user.getEmail().indexOf('@')).replace('.', ' ')
                : "Career Bridge Member";
        p.setFullName(localPart);
        p.setLifeSituation("EMPLOYER".equalsIgnoreCase(user.getRole()) ? "EMPLOYER" : "CAREER_BREAK_RETURN");
        p.setReadinessScore(65);
        p.setProfileVisibility("EMPLOYERS_ONLY");
        p.setConsentAccepted(true);
        p.setConsentDate(Instant.now());
        return profileRepository.save(p);
    }

    private String asNullableStr(Object val) {
        if (val == null) return null;
        String s = val.toString().trim();
        return s.isEmpty() ? null : s;
    }
}

