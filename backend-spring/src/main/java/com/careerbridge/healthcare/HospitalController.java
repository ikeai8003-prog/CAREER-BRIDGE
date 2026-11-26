package com.careerbridge.healthcare;

import com.careerbridge.admin.AuditService;
import com.careerbridge.common.JsonUtils;
import com.careerbridge.common.ResponseMapper;
import com.careerbridge.config.ApiException;
import com.careerbridge.notifications.NotificationDismissal;
import com.careerbridge.notifications.NotificationDismissalRepository;
import com.careerbridge.notifications.NotificationService;
import com.careerbridge.profiles.Profile;
import com.careerbridge.profiles.ProfileRepository;
import com.careerbridge.security.AuthenticatedUser;
import com.careerbridge.security.JwtService;
import com.careerbridge.security.SecurityUtils;
import com.careerbridge.users.User;
import com.careerbridge.users.UserRepository;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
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
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

@RestController
@RequestMapping("/api/hospital")
public class HospitalController {

    private final HealthcareFacilityRepository facilityRepository;
    private final HospitalStaffRepository staffRepository;
    private final HospitalPatientAccessRepository patientAccessRepository;
    private final HospitalAppointmentRepository appointmentRepository;
    private final HospitalMedicationPlanRepository medicationPlanRepository;
    private final HospitalDietPlanRepository dietPlanRepository;
    private final HospitalPatientMessageRepository messageRepository;
    private final HospitalMessageAcknowledgementRepository acknowledgementRepository;
    private final HospitalClinicalNoteRepository clinicalNoteRepository;
    private final HealthNotificationRepository healthNotificationRepository;
    private final MaternalPatientRepository maternalPatientRepository;
    private final ClinicalScanReportRepository scanReportRepository;
    private final UserRepository userRepository;
    private final ProfileRepository profileRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;
    private final AuditService auditService;
    private final JsonUtils jsonUtils;
    private final HospitalAppointmentService hospitalAppointmentService;
    private final NotificationDismissalRepository dismissalRepository;
    private final NotificationService notificationService;

    public HospitalController(
            HealthcareFacilityRepository facilityRepository,
            HospitalStaffRepository staffRepository,
            HospitalPatientAccessRepository patientAccessRepository,
            HospitalAppointmentRepository appointmentRepository,
            HospitalMedicationPlanRepository medicationPlanRepository,
            HospitalDietPlanRepository dietPlanRepository,
            HospitalPatientMessageRepository messageRepository,
            HospitalMessageAcknowledgementRepository acknowledgementRepository,
            HospitalClinicalNoteRepository clinicalNoteRepository,
            HealthNotificationRepository healthNotificationRepository,
            MaternalPatientRepository maternalPatientRepository,
            ClinicalScanReportRepository scanReportRepository,
            UserRepository userRepository,
            ProfileRepository profileRepository,
            PasswordEncoder passwordEncoder,
            JwtService jwtService,
            AuditService auditService,
            JsonUtils jsonUtils,
            HospitalAppointmentService hospitalAppointmentService,
            NotificationDismissalRepository dismissalRepository,
            NotificationService notificationService
    ) {
        this.facilityRepository = facilityRepository;
        this.staffRepository = staffRepository;
        this.patientAccessRepository = patientAccessRepository;
        this.appointmentRepository = appointmentRepository;
        this.medicationPlanRepository = medicationPlanRepository;
        this.dietPlanRepository = dietPlanRepository;
        this.messageRepository = messageRepository;
        this.acknowledgementRepository = acknowledgementRepository;
        this.clinicalNoteRepository = clinicalNoteRepository;
        this.healthNotificationRepository = healthNotificationRepository;
        this.maternalPatientRepository = maternalPatientRepository;
        this.scanReportRepository = scanReportRepository;
        this.userRepository = userRepository;
        this.profileRepository = profileRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
        this.auditService = auditService;
        this.jsonUtils = jsonUtils;
        this.hospitalAppointmentService = hospitalAppointmentService;
        this.dismissalRepository = dismissalRepository;
        this.notificationService = notificationService;
    }

    @PostMapping("/register")
    @ResponseStatus(HttpStatus.FORBIDDEN)
    public Map<String, Object> registerHospital(@RequestBody(required = false) Map<String, Object> body) {
        throw new ApiException(HttpStatus.FORBIDDEN,
                "Public hospital self-registration is disabled. Hospital accounts can only be provisioned by CareerBridge Platform Administrators.");
    }

    @PostMapping("/login")
    public Map<String, Object> hospitalLogin(@RequestBody Map<String, Object> body) {
        String input = str(body.get("username"));
        if (input == null || input.isBlank()) {
            input = str(body.get("email"));
        }
        String password = str(body.get("password"));

        if (input == null || input.isBlank() || password == null || password.isBlank()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Username and password are required.");
        }

        String normalized = input.trim().toLowerCase();
        User user = userRepository.findByEmailIgnoreCase(normalized)
                .orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED, "Invalid hospital credentials. Please verify your username and password."));

        if (!passwordEncoder.matches(password, user.getPassword())) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "Invalid hospital credentials. Please verify your username and password.");
        }

        String role = user.getRole();
        if (!List.of("HOSPITAL_ADMIN", "DOCTOR", "RECEPTIONIST", "NURSE", "NUTRITIONIST").contains(role) && !"ADMIN".equalsIgnoreCase(role)) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Access Denied: This portal is exclusively for authorized Hospital Personnel.");
        }

        if (!"ACTIVE".equalsIgnoreCase(user.getStatus())) {
            throw new ApiException(HttpStatus.FORBIDDEN, "This hospital account has been deactivated. Please contact CareerBridge platform administration.");
        }

        HospitalStaff staff = staffRepository.findFirstByUserId(user.getId()).orElse(null);
        HealthcareFacility facility = null;
        if (staff != null) {
            facility = facilityRepository.findById(staff.getHospitalId()).orElse(null);
        }
        if (facility == null) {
            facility = facilityRepository.findByOwnerUserId(user.getId()).orElse(null);
        }
        if (facility == null) {
            facility = facilityRepository.findByEmailIgnoreCase(user.getEmail()).orElse(null);
        }

        if (facility == null && !"ADMIN".equalsIgnoreCase(user.getRole())) {
            throw new ApiException(HttpStatus.NOT_FOUND, "No hospital facility assignment found for this account. Please contact Administration.");
        }

        if (facility != null && !Boolean.TRUE.equals(facility.getIsActive())) {
            throw new ApiException(HttpStatus.FORBIDDEN, "This hospital facility is currently deactivated. Please contact CareerBridge platform administration.");
        }

        Profile profile = profileRepository.findByUserId(user.getId()).orElse(null);
        boolean mustChangePassword = profile != null && profile.getAdditionalSupportRequirements() != null
                && profile.getAdditionalSupportRequirements().contains("MUST_CHANGE_PASSWORD");

        String token = jwtService.generateToken(user.getId(), user.getEmail(), user.getRole(), user.getStatus());
        auditService.log(user.getId(), "HOSPITAL_STAFF_LOGIN", "Hospital login successful: " + user.getEmail() + " (" + (facility != null ? facility.getName() : "Admin") + ")");

        Map<String, Object> res = new LinkedHashMap<>();
        res.put("message", "Hospital authentication successful.");
        res.put("token", token);
        res.put("user", ResponseMapper.userWithProfile(user, profile));
        res.put("hospital", facility);
        res.put("staff", staff != null ? staff : Map.of("staffRole", user.getRole(), "fullName", profile != null ? profile.getFullName() : "Hospital Staff"));
        res.put("mustChangePassword", mustChangePassword);
        return res;
    }

    @PostMapping("/change-password")
    @Transactional
    public Map<String, Object> changeHospitalPassword(@RequestBody Map<String, Object> body) {
        AuthenticatedUser current = SecurityUtils.requireCurrentUser();
        String currentPassword = str(body.get("currentPassword"));
        String newPassword = str(body.get("newPassword"));

        if (newPassword == null || newPassword.length() < 6) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "New password must be at least 6 characters.");
        }

        User user = userRepository.findById(current.getId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "User account not found."));

        if (currentPassword != null && !currentPassword.isBlank()) {
            if (!passwordEncoder.matches(currentPassword, user.getPassword())) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "Current password does not match.");
            }
        }

        user.setPassword(passwordEncoder.encode(newPassword));
        userRepository.save(user);

        profileRepository.findByUserId(user.getId()).ifPresent(p -> {
            if (p.getAdditionalSupportRequirements() != null && p.getAdditionalSupportRequirements().contains("MUST_CHANGE_PASSWORD")) {
                String reqs = p.getAdditionalSupportRequirements().replace("MUST_CHANGE_PASSWORD", "").trim();
                p.setAdditionalSupportRequirements(reqs.isEmpty() ? null : reqs);
                profileRepository.save(p);
            }
        });

        auditService.log(user.getId(), "HOSPITAL_PASSWORD_CHANGED", "Hospital password changed successfully for " + user.getEmail());
        return Map.of("message", "Hospital password updated successfully.", "mustChangePassword", false);
    }

    @GetMapping("/profile")
    public Map<String, Object> getHospitalProfile() {
        HospitalContext ctx = requireHospitalContext();
        return Map.of(
                "hospital", ctx.facility(),
                "staff", ctx.staff()
        );
    }

    @PutMapping("/profile")
    @Transactional
    public Map<String, Object> updateHospitalProfile(@RequestBody Map<String, Object> body) {
        HospitalContext ctx = requireHospitalContext();
        String role = ctx.staff() != null ? ctx.staff().getStaffRole() : ctx.user().getRole();
        if (!"HOSPITAL_ADMIN".equalsIgnoreCase(role) && !"ADMIN".equalsIgnoreCase(ctx.user().getRole())) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Only Hospital Administrators can update hospital profile settings.");
        }

        HealthcareFacility facility = ctx.facility();
        if (str(body.get("name")) != null) facility.setName(str(body.get("name")));
        if (str(body.get("facilityType")) != null) facility.setFacilityType(str(body.get("facilityType")));
        if (str(body.get("location")) != null) facility.setLocation(str(body.get("location")));
        if (str(body.get("city")) != null) facility.setCity(str(body.get("city")));
        if (str(body.get("specialties")) != null) facility.setSpecialties(str(body.get("specialties")));
        if (str(body.get("phone")) != null) facility.setPhone(str(body.get("phone")));
        if (body.containsKey("emergencyPhone")) facility.setEmergencyPhone(str(body.get("emergencyPhone")));
        if (body.containsKey("email")) facility.setEmail(str(body.get("email")));
        if (body.containsKey("registrationNumber")) facility.setRegistrationNumber(str(body.get("registrationNumber")));
        if (body.containsKey("websiteUrl")) facility.setWebsiteUrl(str(body.get("websiteUrl")));
        if (body.containsKey("maternityServicesJson")) facility.setMaternityServicesJson(str(body.get("maternityServicesJson")));
        if (body.containsKey("workingHoursJson")) facility.setWorkingHoursJson(str(body.get("workingHoursJson")));

        facility = facilityRepository.save(facility);
        auditService.log(ctx.user().getId(), "HOSPITAL_PROFILE_UPDATED", "Updated hospital profile for " + facility.getName());

        return Map.of(
                "message", "Hospital profile updated successfully.",
                "hospital", facility
        );
    }

    @GetMapping("/dashboard")
    public Map<String, Object> getDashboard() {
        HospitalContext ctx = requireHospitalContext();
        long staffCount = staffRepository.countByHospitalIdAndIsActiveTrue(ctx.facility().getId());
        long authorizedPatients = maternalPatientRepository.countByAssignedHospitalIdAndHospitalRegistrationStatus(ctx.facility().getId(), "APPROVED");
        long pendingRegistrations = maternalPatientRepository.countByAssignedHospitalIdAndHospitalRegistrationStatus(ctx.facility().getId(), "PENDING_APPROVAL");
        String today = java.time.LocalDate.now().toString();
        long todaysAppointments = appointmentRepository.countByHospitalIdAndAppointmentDate(ctx.facility().getId(), today);
        long pendingAppointments = appointmentRepository.countByHospitalIdAndStatus(ctx.facility().getId(), "REQUESTED")
                + appointmentRepository.countByHospitalIdAndStatus(ctx.facility().getId(), "PENDING");
        long confirmedAppointments = appointmentRepository.countByHospitalIdAndStatus(ctx.facility().getId(), "CONFIRMED");
        long activeMedicationPlans = medicationPlanRepository.countByHospitalIdAndStatus(ctx.facility().getId(), "ACTIVE");
        long activeDietPlans = dietPlanRepository.countByHospitalIdAndStatus(ctx.facility().getId(), "ACTIVE");
        long unreadMessages = messageRepository.countByHospitalIdAndIsReadByHospitalFalse(ctx.facility().getId());

        Map<String, Object> stats = new LinkedHashMap<>();
        stats.put("authorizedPatients", authorizedPatients);
        stats.put("pendingRegistrations", pendingRegistrations);
        stats.put("todaysAppointments", todaysAppointments);
        stats.put("pendingAppointments", pendingAppointments);
        stats.put("confirmedAppointments", confirmedAppointments);
        stats.put("activeMedicationPlans", activeMedicationPlans);
        stats.put("activeDietPlans", activeDietPlans);
        stats.put("unreadMessages", unreadMessages);
        stats.put("staffCount", staffCount);

        return Map.of(
                "hospital", ctx.facility(),
                "staff", ctx.staff() != null ? ctx.staff() : Map.of("staffRole", ctx.user().getRole()),
                "stats", stats
        );
    }

    private MaternalPatient requireAssignedPatient(HospitalContext ctx, String patientUserId) {
        MaternalPatient maternal = maternalPatientRepository.findByUserId(patientUserId)
                .or(() -> userRepository.findById(patientUserId).flatMap(u -> maternalPatientRepository.findByUserEmail(u.getEmail())))
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Patient maternal record not found."));
        if (maternal.getAssignedHospitalId() == null || !ctx.facility().getId().equals(maternal.getAssignedHospitalId())) {
            throw new ApiException(HttpStatus.FORBIDDEN,
                    "Patient is not assigned to this hospital facility (" + ctx.facility().getName() + "). Access is restricted to assigned maternity patients only.");
        }
        if (!"APPROVED".equalsIgnoreCase(maternal.getHospitalRegistrationStatus())) {
            throw new ApiException(HttpStatus.FORBIDDEN,
                    "Patient registration request is currently " + maternal.getHospitalRegistrationStatus() + " and not approved by " + ctx.facility().getName() + ".");
        }
        return maternal;
    }

    @GetMapping("/patients")
    public Map<String, Object> listAuthorizedPatients(
            @RequestParam(required = false) String search,
            @RequestParam(required = false) String trimester
    ) {
        HospitalContext ctx = requireHospitalContext();
        List<MaternalPatient> assignedPatients = maternalPatientRepository
                .findByAssignedHospitalIdAndHospitalRegistrationStatus(ctx.facility().getId(), "APPROVED");

        String q = search != null ? search.trim().toLowerCase() : null;
        String triFilter = trimester != null && !trimester.isBlank() ? trimester.trim().toLowerCase() : null;

        List<Map<String, Object>> patients = new ArrayList<>();
        for (MaternalPatient maternal : assignedPatients) {
            User patientUser = userRepository.findById(maternal.getUserId())
                    .or(() -> userRepository.findByEmailIgnoreCase(maternal.getUserEmail()))
                    .orElse(null);
            if (patientUser == null) continue;
            Profile profile = profileRepository.findByUserId(patientUser.getId()).orElse(null);

            HospitalPatientAccess grant = patientAccessRepository
                    .findByHospitalIdAndPatientUserId(ctx.facility().getId(), patientUser.getId())
                    .orElse(null);
            if (grant != null && "REVOKED".equalsIgnoreCase(grant.getConsentStatus())) {
                continue;
            }

            String fullName = maternal.getPatientName() != null
                    ? maternal.getPatientName()
                    : (profile != null && profile.getFullName() != null ? profile.getFullName() : patientUser.getEmail());
            String phone = profile != null ? profile.getPhone() : null;
            String patientTrimester = maternal.getTrimester();

            if (triFilter != null && !"all".equals(triFilter)) {
                if (patientTrimester == null || !patientTrimester.toLowerCase().contains(triFilter)) {
                    continue;
                }
            }

            if (q != null && !q.isEmpty()) {
                String haystack = (fullName + " " + patientUser.getEmail() + " " + (phone != null ? phone : "")
                        + " " + (maternal.getBloodGroup() != null ? maternal.getBloodGroup() : ""))
                        .toLowerCase();
                if (!haystack.contains(q)) {
                    continue;
                }
            }

            Map<String, Object> row = new LinkedHashMap<>();
            row.put("patientUserId", patientUser.getId());
            row.put("patientRecordId", maternal.getId());
            row.put("fullName", fullName);
            row.put("email", patientUser.getEmail());
            row.put("phone", phone);
            row.put("hospitalUhid", maternal.getHospitalUhid());
            row.put("assignedDoctorName", maternal.getAssignedDoctorName());
            row.put("assignedHospitalId", maternal.getAssignedHospitalId());
            row.put("assignedHospitalName", maternal.getAssignedHospitalName());
            row.put("hospitalAssignedAt", maternal.getHospitalAssignedAt());
            row.put("accessSource", grant != null ? grant.getAccessSource() : "ASSIGNED_HOSPITAL");
            row.put("consentStatus", grant != null ? grant.getConsentStatus() : "GRANTED");
            row.put("shareMedicalRecords", grant == null || !Boolean.FALSE.equals(grant.getShareMedicalRecords()));
            row.put("sharePregnancyTimeline", grant == null || !Boolean.FALSE.equals(grant.getSharePregnancyTimeline()));
            row.put("grantedAt", grant != null ? grant.getGrantedAt() : maternal.getHospitalAssignedAt());
            row.put("gestationalWeeks", maternal.getGestationalWeeks());
            row.put("trimester", patientTrimester);
            row.put("expectedDueDate", maternal.getExpectedDueDate());
            row.put("bloodGroup", maternal.getBloodGroup());
            row.put("adherenceScore", maternal.getAdherenceScore());
            row.put("scanReportsCount", scanReportRepository.findByPatientIdOrderByGestationalWeekAsc(maternal.getId()).size());
            patients.add(row);
        }

        return Map.of(
                "hospitalId", ctx.facility().getId(),
                "totalAuthorized", patients.size(),
                "patients", patients
        );
    }

    @GetMapping("/patients/{patientUserId}")
    public Map<String, Object> getAuthorizedPatientDetail(@PathVariable String patientUserId) {
        HospitalContext ctx = requireHospitalContext();
        MaternalPatient maternal = requireAssignedPatient(ctx, patientUserId);

        HospitalPatientAccess grant = patientAccessRepository
                .findByHospitalIdAndPatientUserId(ctx.facility().getId(), patientUserId)
                .filter(g -> !"REVOKED".equalsIgnoreCase(g.getConsentStatus()))
                .orElse(null);

        User patientUser = userRepository.findById(patientUserId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Patient user not found."));
        Profile profile = profileRepository.findByUserId(patientUserId).orElse(null);

        Map<String, Object> patientDto = new LinkedHashMap<>();
        patientDto.put("patientUserId", patientUser.getId());
        patientDto.put("patientRecordId", maternal != null ? maternal.getId() : null);
        patientDto.put("fullName", maternal != null && maternal.getPatientName() != null
                ? maternal.getPatientName()
                : (profile != null && profile.getFullName() != null ? profile.getFullName() : patientUser.getEmail()));
        patientDto.put("email", patientUser.getEmail());
        patientDto.put("phone", profile != null ? profile.getPhone() : null);
        patientDto.put("bloodGroup", maternal != null ? maternal.getBloodGroup() : null);
        patientDto.put("allergies", maternal != null ? maternal.getAllergies() : null);
        patientDto.put("medicalHistory", maternal != null ? maternal.getMedicalHistory() : null);
        patientDto.put("emergencyContact", maternal != null ? jsonUtils.parseMap(maternal.getEmergencyContactJson()) : Map.of());

        boolean canShareTimeline = grant == null || !Boolean.FALSE.equals(grant.getSharePregnancyTimeline());
        if (canShareTimeline && maternal != null) {
            patientDto.put("isEnrolled", maternal.getIsEnrolled());
            patientDto.put("gestationalWeeks", maternal.getGestationalWeeks());
            patientDto.put("trimester", maternal.getTrimester());
            patientDto.put("expectedDueDate", maternal.getExpectedDueDate());
            patientDto.put("adherenceScore", maternal.getAdherenceScore());
            patientDto.put("clinicalVitals", jsonUtils.parseMap(maternal.getClinicalVitalsJson()));
        }

        List<Map<String, Object>> appointmentHistory = new ArrayList<>();
        List<HospitalAppointment> dbAppointments = appointmentRepository
                .findByHospitalIdAndPatientUserIdOrderByAppointmentDateDescAppointmentTimeDesc(ctx.facility().getId(), patientUserId);
        for (HospitalAppointment a : dbAppointments) {
            Map<String, Object> entry = new LinkedHashMap<>();
            entry.put("id", a.getId());
            entry.put("hospitalName", ctx.facility().getName());
            entry.put("assignedDoctor", a.getDoctorName());
            entry.put("status", a.getStatus());
            entry.put("visitType", a.getVisitType());
            entry.put("nextAppointment", Map.of(
                    "date", a.getAppointmentDate(),
                    "time", a.getAppointmentTime(),
                    "purpose", a.getPurpose() != null ? a.getPurpose() : "Antenatal Visit"
            ));
            appointmentHistory.add(entry);
        }
        if (appointmentHistory.isEmpty() && maternal != null && maternal.getHospitalRegistrationJson() != null) {
            Map<String, Object> reg = jsonUtils.parseMap(maternal.getHospitalRegistrationJson());
            if (!reg.isEmpty()) {
                appointmentHistory.add(reg);
            }
        }

        boolean canShareRecords = grant == null || !Boolean.FALSE.equals(grant.getShareMedicalRecords());
        List<ClinicalScanReport> documents = canShareRecords && maternal != null
                ? scanReportRepository.findByPatientIdOrderByGestationalWeekAsc(maternal.getId())
                : List.of();

        auditService.log(ctx.user().getId(), "HOSPITAL_PATIENT_VIEWED",
                "Hospital " + ctx.facility().getName() + " viewed authorized patient " + patientUserId);

        Map<String, Object> result = new LinkedHashMap<>();
        result.put("access", grant != null ? grant : Map.of("consentStatus", "GRANTED", "accessSource", "ASSIGNED_HOSPITAL"));
        result.put("patient", patientDto);
        result.put("appointmentHistory", appointmentHistory);
        result.put("medicalDocuments", documents);
        result.put("documentsRestricted", !canShareRecords);
        return result;
    }

    @GetMapping("/registration-requests")
    public Map<String, Object> listRegistrationRequests(
            @RequestParam(required = false) String search
    ) {
        HospitalContext ctx = requireHospitalContext();
        List<MaternalPatient> pendingPatients = maternalPatientRepository
                .findByAssignedHospitalIdAndHospitalRegistrationStatus(ctx.facility().getId(), "PENDING_APPROVAL");

        String q = search != null ? search.trim().toLowerCase() : null;
        List<Map<String, Object>> requests = new ArrayList<>();

        for (MaternalPatient p : pendingPatients) {
            User u = userRepository.findById(p.getUserId())
                    .or(() -> userRepository.findByEmailIgnoreCase(p.getUserEmail()))
                    .orElse(null);
            Profile prof = u != null ? profileRepository.findByUserId(u.getId()).orElse(null) : null;

            String name = p.getPatientName() != null ? p.getPatientName()
                    : (prof != null && prof.getFullName() != null ? prof.getFullName() : (u != null ? u.getEmail() : p.getUserEmail()));
            String email = u != null ? u.getEmail() : p.getUserEmail();
            String phone = prof != null ? prof.getPhone() : null;

            if (q != null && !q.isBlank()) {
                String haystack = (name + " " + email + " " + (phone != null ? phone : "")).toLowerCase();
                if (!haystack.contains(q)) continue;
            }

            Map<String, Object> req = new LinkedHashMap<>();
            req.put("patientUserId", u != null ? u.getId() : p.getUserId());
            req.put("patientRecordId", p.getId());
            req.put("fullName", name);
            req.put("email", email);
            req.put("phone", phone);
            req.put("gestationalWeeks", p.getGestationalWeeks());
            req.put("trimester", p.getTrimester());
            req.put("expectedDueDate", p.getExpectedDueDate());
            req.put("bloodGroup", p.getBloodGroup());
            req.put("allergies", p.getAllergies());
            req.put("medicalHistory", p.getMedicalHistory());
            req.put("emergencyContact", jsonUtils.parseMap(p.getEmergencyContactJson()));
            req.put("registrationNotes", p.getHospitalRegistrationNotes());
            req.put("hospitalRegistrationStatus", p.getHospitalRegistrationStatus());
            req.put("requestedAt", p.getHospitalAssignedAt());
            requests.add(req);
        }

        return Map.of(
                "hospitalId", ctx.facility().getId(),
                "hospitalName", ctx.facility().getName(),
                "totalRequests", requests.size(),
                "requests", requests
        );
    }

    @PostMapping("/registration-requests/{patientUserId}/approve")
    @Transactional
    public Map<String, Object> approveRegistrationRequest(
            @PathVariable String patientUserId,
            @RequestBody(required = false) Map<String, Object> body
    ) {
        HospitalContext ctx = requireHospitalContext();
        MaternalPatient patient = maternalPatientRepository.findByUserId(patientUserId)
                .or(() -> userRepository.findById(patientUserId).flatMap(u -> maternalPatientRepository.findByUserEmail(u.getEmail())))
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Patient maternal record not found."));

        if (!ctx.facility().getId().equals(patient.getAssignedHospitalId())) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Patient did not submit registration request to this facility.");
        }

        Instant now = Instant.now();
        String doctorStaffId = body != null ? str(body.get("doctorStaffId")) : null;
        String doctorName = body != null ? str(body.get("doctorName")) : null;
        if (doctorStaffId != null) {
            var staff = staffRepository.findByIdAndHospitalId(doctorStaffId, ctx.facility().getId()).orElse(null);
            if (staff != null) {
                doctorName = staff.getFullName();
            }
        }
        if (doctorName == null || doctorName.isBlank()) {
            var docs = staffRepository.findByHospitalIdAndStaffRoleAndIsActiveTrueOrderByFullNameAsc(ctx.facility().getId(), "DOCTOR");
            doctorName = !docs.isEmpty() ? docs.get(0).getFullName() : "Senior Obstetric Consultant";
        }

        String hospitalCode = ctx.facility().getId().replaceAll("[^A-Za-z0-9]", "").toUpperCase();
        if (hospitalCode.length() > 4) hospitalCode = hospitalCode.substring(0, 4);
        String uhid = "CB-" + hospitalCode + "-" + (1000 + Math.abs((patient.getId() + ctx.facility().getId()).hashCode() % 9000));

        patient.setHospitalRegistrationStatus("APPROVED");
        patient.setHospitalApprovedAt(now);
        patient.setHospitalApprovedByStaffId(ctx.staff() != null ? ctx.staff().getId() : ctx.user().getId());
        patient.setHospitalApprovedByName(ctx.staff() != null ? ctx.staff().getFullName() : ctx.user().getEmail());
        patient.setHospitalUhid(uhid);
        patient.setAssignedDoctorName(doctorName);
        patient.setHospitalAssignedAt(now);
        patient.setHospitalRejectionReason(null);

        Map<String, Object> reg = new LinkedHashMap<>();
        reg.put("isRegistered", true);
        reg.put("status", "APPROVED");
        reg.put("hospitalId", ctx.facility().getId());
        reg.put("hospitalName", ctx.facility().getName());
        reg.put("hospitalUHID", uhid);
        reg.put("assignedDoctor", doctorName);
        reg.put("approvedAt", now.toString());
        reg.put("approvedByName", patient.getHospitalApprovedByName());
        patient.setHospitalRegistrationJson(jsonUtils.toJson(reg));
        maternalPatientRepository.save(patient);

        // Update hospital patient access
        HospitalPatientAccess access = patientAccessRepository
                .findByHospitalIdAndPatientUserId(ctx.facility().getId(), patientUserId)
                .orElseGet(HospitalPatientAccess::new);
        access.setHospitalId(ctx.facility().getId());
        access.setPatientUserId(patientUserId);
        access.setAccessSource("HOSPITAL_REGISTRATION");
        access.setConsentStatus("GRANTED");
        access.setShareMedicalRecords(true);
        access.setSharePregnancyTimeline(true);
        access.setGrantedAt(now);
        access.setRevokedAt(null);
        patientAccessRepository.save(access);

        // Notify patient
        HealthNotification notif = new HealthNotification();
        notif.setUserId(patientUserId);
        notif.setUserEmail(patient.getUserEmail());
        notif.setType("HOSPITAL_REGISTRATION");
        notif.setTitle("Registration Approved: " + ctx.facility().getName());
        notif.setMessage("Your hospital registration has been approved. Your official UHID is " + uhid + " under " + doctorName + ". You can now book appointments, communicate with your care team, and access your hospital care plan.");
        notif.setScheduledTime("Approved");
        healthNotificationRepository.save(notif);

        // Universal cross-platform notification dispatch
        notificationService.createNotification(
                patientUserId,
                "Registration Approved: " + ctx.facility().getName(),
                "Your hospital registration has been approved. Your official UHID is " + uhid + " under " + doctorName + ".",
                "HOSPITAL_REGISTRATION",
                "Hospital Messages",
                "PREGNANT",
                ctx.user().getId(),
                ctx.facility().getName(),
                "RETURNER"
        );

        auditService.log(ctx.user().getId(), "HOSPITAL_REGISTRATION_APPROVED",
                "Approved patient " + patient.getPatientName() + " (" + patientUserId + ") with UHID " + uhid);

        return Map.of(
                "message", "Hospital registration approved successfully.",
                "status", "APPROVED",
                "hospitalUhid", uhid,
                "assignedDoctorName", doctorName,
                "patientUserId", patientUserId
        );
    }

    @PostMapping("/registration-requests/{patientUserId}/reject")
    @Transactional
    public Map<String, Object> rejectRegistrationRequest(
            @PathVariable String patientUserId,
            @RequestBody(required = false) Map<String, Object> body
    ) {
        HospitalContext ctx = requireHospitalContext();
        MaternalPatient patient = maternalPatientRepository.findByUserId(patientUserId)
                .or(() -> userRepository.findById(patientUserId).flatMap(u -> maternalPatientRepository.findByUserEmail(u.getEmail())))
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Patient maternal record not found."));

        if (!ctx.facility().getId().equals(patient.getAssignedHospitalId())) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Patient did not submit registration request to this facility.");
        }

        String reason = body != null && body.containsKey("reason") && str(body.get("reason")) != null
                ? str(body.get("reason")) : "Verification requirements not met.";

        patient.setHospitalRegistrationStatus("REJECTED");
        patient.setHospitalRejectionReason(reason);
        maternalPatientRepository.save(patient);

        patientAccessRepository.findByHospitalIdAndPatientUserId(ctx.facility().getId(), patientUserId).ifPresent(acc -> {
            acc.setConsentStatus("REJECTED");
            patientAccessRepository.save(acc);
        });

        HealthNotification notif = new HealthNotification();
        notif.setUserId(patientUserId);
        notif.setUserEmail(patient.getUserEmail());
        notif.setType("HOSPITAL_REGISTRATION");
        notif.setTitle("Registration Update: " + ctx.facility().getName());
        notif.setMessage("Your hospital registration request was not approved. Reason: " + reason);
        notif.setScheduledTime("Rejected");
        healthNotificationRepository.save(notif);

        auditService.log(ctx.user().getId(), "HOSPITAL_REGISTRATION_REJECTED",
                "Rejected patient " + patient.getPatientName() + " registration. Reason: " + reason);

        return Map.of(
                "message", "Hospital registration request rejected.",
                "status", "REJECTED",
                "reason", reason,
                "patientUserId", patientUserId
        );
    }

    @GetMapping("/appointments")
    public Map<String, Object> listAppointments(
            @RequestParam(required = false) String status,
            @RequestParam(required = false) String date,
            @RequestParam(required = false) String search
    ) {
        HospitalContext ctx = requireHospitalContext();
        var items = hospitalAppointmentService.listHospitalAppointments(ctx.facility(), status, date, search);
        return Map.of("appointments", items, "total", items.size());
    }

    @GetMapping("/appointments/pending")
    public Map<String, Object> listPendingAppointments() {
        HospitalContext ctx = requireHospitalContext();
        var items = hospitalAppointmentService.listHospitalPendingAppointments(ctx.facility());
        return Map.of("appointments", items, "total", items.size());
    }

    @GetMapping("/appointments/today")
    public Map<String, Object> listTodayAppointments() {
        HospitalContext ctx = requireHospitalContext();
        var items = hospitalAppointmentService.listHospitalTodayAppointments(ctx.facility());
        return Map.of("appointments", items, "total", items.size());
    }

    @PostMapping("/appointments")
    @ResponseStatus(HttpStatus.CREATED)
    public Map<String, Object> createAppointment(@RequestBody Map<String, Object> body) {
        HospitalContext ctx = requireHospitalContext();
        var req = new AppointmentDtos.HospitalCreateAppointmentRequest(
                str(body.get("patientUserId")),
                str(body.get("doctorStaffId")),
                str(body.get("doctorName")),
                str(body.get("appointmentDate")),
                str(body.get("appointmentTime")),
                str(body.get("visitType")),
                str(body.get("purpose")),
                str(body.get("status")),
                str(body.get("roomNumber")),
                str(body.get("notes"))
        );
        var saved = hospitalAppointmentService.createAsHospital(ctx.user(), ctx.facility(), req);
        return Map.of("message", "Appointment scheduled.", "appointment", saved);
    }

    @RequestMapping(value = "/appointments/{id}/status", method = {RequestMethod.PUT, RequestMethod.PATCH})
    public Map<String, Object> updateAppointmentStatus(
            @PathVariable String id,
            @RequestBody Map<String, Object> body
    ) {
        HospitalContext ctx = requireHospitalContext();
        var req = new AppointmentDtos.UpdateAppointmentStatusRequest(
                str(body.get("status")),
                str(body.get("appointmentDate")),
                str(body.get("appointmentTime")),
                body.containsKey("doctorStaffId") ? str(body.get("doctorStaffId")) : null,
                body.containsKey("doctorName") ? str(body.get("doctorName")) : null,
                body.containsKey("roomNumber") ? str(body.get("roomNumber")) : null,
                body.containsKey("notes") ? str(body.get("notes")) : null
        );
        var updated = hospitalAppointmentService.updateStatusAsHospital(ctx.user(), ctx.facility(), id, req);
        return Map.of("message", "Appointment updated to " + updated.status() + ".", "appointment", updated);
    }

    @PatchMapping("/appointments/{id}/reschedule")
    public Map<String, Object> rescheduleAppointment(
            @PathVariable String id,
            @RequestBody AppointmentDtos.RescheduleAppointmentRequest req
    ) {
        HospitalContext ctx = requireHospitalContext();
        var updated = hospitalAppointmentService.rescheduleAsHospital(ctx.user(), ctx.facility(), id, req);
        return Map.of("message", "Appointment rescheduled to " + updated.appointmentDate() + " at " + updated.appointmentTime() + ".", "appointment", updated);
    }

    @GetMapping("/staff")
    public Map<String, Object> listStaff(@RequestParam(required = false) String role) {
        HospitalContext ctx = requireHospitalContext();
        List<HospitalStaff> all = staffRepository.findByHospitalIdOrderByCreatedAtDesc(ctx.facility().getId());
        String roleFilter = role != null && !role.isBlank() && !"ALL".equalsIgnoreCase(role)
                ? role.trim().toUpperCase()
                : null;

        List<Map<String, Object>> staffList = new ArrayList<>();
        for (HospitalStaff s : all) {
            if (roleFilter != null && !roleFilter.equalsIgnoreCase(s.getStaffRole())) {
                continue;
            }
            User u = userRepository.findById(s.getUserId()).orElse(null);
            Map<String, Object> row = new LinkedHashMap<>();
            row.put("id", s.getId());
            row.put("hospitalId", s.getHospitalId());
            row.put("userId", s.getUserId());
            row.put("email", u != null ? u.getEmail() : null);
            row.put("staffRole", s.getStaffRole());
            row.put("fullName", s.getFullName());
            row.put("department", s.getDepartment());
            row.put("licenseNumber", s.getLicenseNumber());
            row.put("specialization", s.getSpecialization());
            row.put("qualifications", s.getQualifications());
            row.put("experienceYears", s.getExperienceYears());
            row.put("phone", s.getPhone());
            row.put("availability", s.getAvailability());
            row.put("consultationDays", s.getConsultationDays());
            row.put("consultationTimings", s.getConsultationTimings());
            row.put("consultationFee", s.getConsultationFee());
            row.put("languages", s.getLanguages());
            row.put("photoUrl", s.getPhotoUrl());
            row.put("isActive", s.getIsActive());
            row.put("createdAt", s.getCreatedAt());
            staffList.add(row);
        }
        return Map.of("staff", staffList, "total", staffList.size());
    }

    @PostMapping("/staff")
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    public Map<String, Object> createStaff(@RequestBody Map<String, Object> body) {
        HospitalContext ctx = requireHospitalContext();
        requireHospitalAdmin(ctx);

        String email = str(body.get("email"));
        String fullName = str(body.get("fullName"));
        String staffRole = strOrDefault(body.get("staffRole"), "DOCTOR").toUpperCase();
        String password = strOrDefault(body.get("password"), "Password123!");

        if (email == null || !email.contains("@")) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Valid staff email is required.");
        }
        if (fullName == null || fullName.length() < 2) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Staff full name is required.");
        }
        if (password.length() < 6) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Password must be at least 6 characters.");
        }
        if (!List.of("HOSPITAL_ADMIN", "DOCTOR", "NURSE", "NUTRITIONIST", "RECEPTIONIST").contains(staffRole)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Invalid hospital staff role.");
        }

        String normalizedEmail = email.toLowerCase();
        if (userRepository.findByEmailIgnoreCase(normalizedEmail).isPresent()) {
            throw new ApiException(HttpStatus.CONFLICT, "An account with this email already exists.");
        }

        User user = new User();
        user.setEmail(normalizedEmail);
        user.setPassword(passwordEncoder.encode(password));
        user.setRole(staffRole);
        user.setStatus("ACTIVE");
        user = userRepository.save(user);

        Profile profile = new Profile();
        profile.setUserId(user.getId());
        profile.setFullName(fullName);
        profile.setPhone(str(body.get("phone")));
        profile.setLifeSituation("HOSPITAL");
        profile.setHeadline(staffRole + " @ " + ctx.facility().getName());
        profile.setSkills(strOrDefault(body.get("specialization"), "Maternal & Perinatal Care"));
        profile.setConsentAccepted(true);
        profile.setConsentDate(Instant.now());
        profile.setReadinessScore(100);
        profileRepository.save(profile);

        HospitalStaff staff = new HospitalStaff();
        staff.setHospitalId(ctx.facility().getId());
        staff.setUserId(user.getId());
        staff.setStaffRole(staffRole);
        staff.setFullName(fullName);
        staff.setDepartment(strOrDefault(body.get("department"), "Obstetrics & Gynecology"));
        staff.setLicenseNumber(str(body.get("licenseNumber")));
        staff.setSpecialization(str(body.get("specialization")));
        staff.setQualifications(str(body.get("qualifications")));
        if (body.get("experienceYears") instanceof Number n) {
            staff.setExperienceYears(n.intValue());
        }
        staff.setPhone(str(body.get("phone")));
        staff.setAvailability(strOrDefault(body.get("availability"), "Mon-Sat, 09:00 AM - 05:00 PM"));
        staff.setConsultationDays(str(body.get("consultationDays")));
        staff.setConsultationTimings(str(body.get("consultationTimings")));
        staff.setConsultationFee(str(body.get("consultationFee")));
        staff.setLanguages(str(body.get("languages")));
        staff.setPhotoUrl(str(body.get("photoUrl")));
        staff.setIsActive(true);
        staff = staffRepository.save(staff);

        auditService.log(ctx.user().getId(), "HOSPITAL_STAFF_CREATED",
                "Added " + staffRole + " " + fullName + " to " + ctx.facility().getName());

        Map<String, Object> staffDto = new LinkedHashMap<>();
        staffDto.put("id", staff.getId());
        staffDto.put("hospitalId", staff.getHospitalId());
        staffDto.put("userId", staff.getUserId());
        staffDto.put("email", user.getEmail());
        staffDto.put("staffRole", staff.getStaffRole());
        staffDto.put("fullName", staff.getFullName());
        staffDto.put("department", staff.getDepartment());
        staffDto.put("licenseNumber", staff.getLicenseNumber());
        staffDto.put("specialization", staff.getSpecialization());
        staffDto.put("qualifications", staff.getQualifications());
        staffDto.put("experienceYears", staff.getExperienceYears());
        staffDto.put("phone", staff.getPhone());
        staffDto.put("availability", staff.getAvailability());
        staffDto.put("consultationDays", staff.getConsultationDays());
        staffDto.put("consultationTimings", staff.getConsultationTimings());
        staffDto.put("consultationFee", staff.getConsultationFee());
        staffDto.put("languages", staff.getLanguages());
        staffDto.put("photoUrl", staff.getPhotoUrl());
        staffDto.put("isActive", staff.getIsActive());

        return Map.of("message", "Staff member onboarded successfully.", "staff", staffDto);
    }

    @PutMapping("/staff/{id}")
    @Transactional
    public Map<String, Object> updateStaff(
            @PathVariable String id,
            @RequestBody Map<String, Object> body
    ) {
        HospitalContext ctx = requireHospitalContext();
        requireHospitalAdmin(ctx);

        HospitalStaff staff = staffRepository.findByIdAndHospitalId(id, ctx.facility().getId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Staff member not found."));

        if (str(body.get("fullName")) != null) staff.setFullName(str(body.get("fullName")));
        if (str(body.get("staffRole")) != null) {
            String nextRole = str(body.get("staffRole")).toUpperCase();
            if (!List.of("HOSPITAL_ADMIN", "DOCTOR", "NURSE", "NUTRITIONIST", "RECEPTIONIST").contains(nextRole)) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "Invalid hospital staff role.");
            }
            staff.setStaffRole(nextRole);
        }
        if (body.containsKey("department")) staff.setDepartment(str(body.get("department")));
        if (body.containsKey("licenseNumber")) staff.setLicenseNumber(str(body.get("licenseNumber")));
        if (body.containsKey("specialization")) staff.setSpecialization(str(body.get("specialization")));
        if (body.containsKey("qualifications")) staff.setQualifications(str(body.get("qualifications")));
        if (body.containsKey("experienceYears")) {
            staff.setExperienceYears(body.get("experienceYears") instanceof Number n ? n.intValue() : null);
        }
        if (body.containsKey("phone")) staff.setPhone(str(body.get("phone")));
        if (body.containsKey("availability")) staff.setAvailability(str(body.get("availability")));
        if (body.containsKey("consultationDays")) staff.setConsultationDays(str(body.get("consultationDays")));
        if (body.containsKey("consultationTimings")) staff.setConsultationTimings(str(body.get("consultationTimings")));
        if (body.containsKey("consultationFee")) staff.setConsultationFee(str(body.get("consultationFee")));
        if (body.containsKey("languages")) staff.setLanguages(str(body.get("languages")));
        if (body.containsKey("photoUrl")) staff.setPhotoUrl(str(body.get("photoUrl")));
        if (body.get("isActive") instanceof Boolean active) {
            staff.setIsActive(active);
        }
        staff = staffRepository.save(staff);

        final HospitalStaff savedStaff = staff;
        userRepository.findById(staff.getUserId()).ifPresent(u -> {
            u.setRole(savedStaff.getStaffRole());
            u.setStatus(Boolean.TRUE.equals(savedStaff.getIsActive()) ? "ACTIVE" : "SUSPENDED");
            userRepository.save(u);
        });

        auditService.log(ctx.user().getId(), "HOSPITAL_STAFF_UPDATED",
                "Updated staff member " + staff.getFullName() + " (" + staff.getStaffRole() + ")");
        return Map.of("message", "Staff member updated.", "staff", staff);
    }

    private void requireHospitalAdmin(HospitalContext ctx) {
        String role = ctx.staff() != null ? ctx.staff().getStaffRole() : ctx.user().getRole();
        if (!"HOSPITAL_ADMIN".equalsIgnoreCase(role) && !"ADMIN".equalsIgnoreCase(ctx.user().getRole())) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Only Hospital Administrators can manage doctors and staff.");
        }
    }

    @GetMapping("/medications")
    public Map<String, Object> listMedicationPlans(
            @RequestParam(required = false) String patientUserId,
            @RequestParam(required = false) String status
    ) {
        HospitalContext ctx = requireHospitalContext();
        List<HospitalMedicationPlan> plans = (patientUserId != null && !patientUserId.isBlank())
                ? medicationPlanRepository.findByHospitalIdAndPatientUserIdOrderByCreatedAtDesc(ctx.facility().getId(), patientUserId)
                : medicationPlanRepository.findByHospitalIdOrderByCreatedAtDesc(ctx.facility().getId());

        String statusFilter = status != null && !status.isBlank() && !"ALL".equalsIgnoreCase(status)
                ? status.trim().toUpperCase()
                : null;

        List<Map<String, Object>> items = new ArrayList<>();
        for (HospitalMedicationPlan m : plans) {
            if (statusFilter != null && !statusFilter.equalsIgnoreCase(m.getStatus())) {
                continue;
            }
            User pu = userRepository.findById(m.getPatientUserId()).orElse(null);
            Profile prof = pu != null ? profileRepository.findByUserId(pu.getId()).orElse(null) : null;
            MaternalPatient mat = pu != null ? maternalPatientRepository.findByUserId(pu.getId()).orElse(null) : null;
            String patientName = mat != null && mat.getPatientName() != null
                    ? mat.getPatientName()
                    : (prof != null && prof.getFullName() != null ? prof.getFullName() : (pu != null ? pu.getEmail() : "Patient"));

            Map<String, Object> row = new LinkedHashMap<>();
            row.put("id", m.getId());
            row.put("hospitalId", m.getHospitalId());
            row.put("patientUserId", m.getPatientUserId());
            row.put("patientName", patientName);
            row.put("patientEmail", pu != null ? pu.getEmail() : null);
            row.put("prescribedByStaffId", m.getPrescribedByStaffId());
            row.put("prescribedByName", m.getPrescribedByName());
            row.put("medicationName", m.getMedicationName());
            row.put("dosage", m.getDosage());
            row.put("frequency", m.getFrequency());
            row.put("timingSlot", m.getTimingSlot());
            row.put("startDate", m.getStartDate());
            row.put("endDate", m.getEndDate());
            row.put("instructions", m.getInstructions());
            row.put("status", m.getStatus());
            row.put("createdAt", m.getCreatedAt());
            items.add(row);
        }
        return Map.of("medications", items, "total", items.size());
    }

    @PostMapping("/medications")
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    @SuppressWarnings("unchecked")
    public Map<String, Object> createMedicationPlan(@RequestBody Map<String, Object> body) {
        HospitalContext ctx = requireHospitalContext();
        String patientUserId = str(body.get("patientUserId"));
        String medicationName = str(body.get("medicationName"));
        String dosage = str(body.get("dosage"));
        String frequency = str(body.get("frequency"));
        String startDate = strOrDefault(body.get("startDate"), java.time.LocalDate.now().toString());

        if (patientUserId == null || medicationName == null || dosage == null || frequency == null) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "patientUserId, medicationName, dosage, and frequency are required.");
        }

        requireAssignedPatient(ctx, patientUserId);

        HospitalMedicationPlan plan = new HospitalMedicationPlan();
        plan.setHospitalId(ctx.facility().getId());
        plan.setPatientUserId(patientUserId);
        plan.setPrescribedByStaffId(ctx.staff() != null ? ctx.staff().getId() : null);
        plan.setPrescribedByName(ctx.staff() != null ? ctx.staff().getFullName() : "Hospital Clinician");
        plan.setMedicationName(medicationName);
        plan.setDosage(dosage);
        plan.setFrequency(frequency);
        plan.setTimingSlot(strOrDefault(body.get("timingSlot"), "MORNING").toUpperCase());
        plan.setStartDate(startDate);
        plan.setEndDate(str(body.get("endDate")));
        plan.setInstructions(str(body.get("instructions")));
        plan.setStatus("ACTIVE");
        final HospitalMedicationPlan savedPlan = medicationPlanRepository.save(plan);

        // Sync into MaternalPatient.medicationScheduleJson so Pregnant Women Portal sees it in daily reminders
        maternalPatientRepository.findByUserId(patientUserId).ifPresent(mat -> {
            List<Object> schedule = mat.getMedicationScheduleJson() != null
                    ? new ArrayList<>(jsonUtils.parseList(mat.getMedicationScheduleJson()))
                    : new ArrayList<>();
            Map<String, Object> medEntry = new LinkedHashMap<>();
            medEntry.put("id", savedPlan.getId());
            medEntry.put("name", savedPlan.getMedicationName());
            medEntry.put("dosage", savedPlan.getDosage());
            medEntry.put("frequency", savedPlan.getFrequency());
            medEntry.put("timing", savedPlan.getTimingSlot());
            medEntry.put("prescribedBy", savedPlan.getPrescribedByName());
            medEntry.put("takenToday", false);
            schedule.add(0, medEntry);
            mat.setMedicationScheduleJson(jsonUtils.toJson(schedule));
            maternalPatientRepository.save(mat);
        });

        userRepository.findById(patientUserId).ifPresent(pu -> {
            HealthNotification notif = new HealthNotification();
            notif.setUserId(pu.getId());
            notif.setUserEmail(pu.getEmail().toLowerCase());
            notif.setType("MEDICATION");
            notif.setTitle("New Prescription: " + savedPlan.getMedicationName());
            notif.setMessage(savedPlan.getDosage() + " • " + savedPlan.getFrequency()
                    + (savedPlan.getInstructions() != null ? " (" + savedPlan.getInstructions() + ")" : ""));
            notif.setScheduledTime(savedPlan.getTimingSlot());
            healthNotificationRepository.save(notif);

            notificationService.createNotification(
                    pu.getId(),
                    "New Prescription: " + savedPlan.getMedicationName(),
                    savedPlan.getDosage() + " • " + savedPlan.getFrequency() + (savedPlan.getInstructions() != null ? " (" + savedPlan.getInstructions() + ")" : ""),
                    "MEDICATION",
                    "Medications",
                    "PREGNANT",
                    ctx.user().getId(),
                    savedPlan.getPrescribedByName(),
                    "RETURNER"
            );
        });

        auditService.log(ctx.user().getId(), "HOSPITAL_MEDICATION_CREATED",
                "Prescribed " + medicationName + " for patient " + patientUserId);
        return Map.of("message", "Medication plan created and synced with patient reminders.", "medication", savedPlan);
    }

    @PutMapping("/medications/{id}")
    @Transactional
    public Map<String, Object> updateMedicationPlan(
            @PathVariable String id,
            @RequestBody Map<String, Object> body
    ) {
        HospitalContext ctx = requireHospitalContext();
        HospitalMedicationPlan plan = medicationPlanRepository.findByIdAndHospitalId(id, ctx.facility().getId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Medication plan not found."));

        if (str(body.get("dosage")) != null) plan.setDosage(str(body.get("dosage")));
        if (str(body.get("frequency")) != null) plan.setFrequency(str(body.get("frequency")));
        if (str(body.get("timingSlot")) != null) plan.setTimingSlot(str(body.get("timingSlot")).toUpperCase());
        if (body.containsKey("endDate")) plan.setEndDate(str(body.get("endDate")));
        if (body.containsKey("instructions")) plan.setInstructions(str(body.get("instructions")));
        if (str(body.get("status")) != null) plan.setStatus(str(body.get("status")).toUpperCase());
        plan = medicationPlanRepository.save(plan);

        auditService.log(ctx.user().getId(), "HOSPITAL_MEDICATION_UPDATED",
                "Updated medication plan " + plan.getId() + " (" + plan.getStatus() + ")");
        return Map.of("message", "Medication plan updated.", "medication", plan);
    }

    @GetMapping("/diet-plans")
    public Map<String, Object> listDietPlans(
            @RequestParam(required = false) String patientUserId,
            @RequestParam(required = false) String status
    ) {
        HospitalContext ctx = requireHospitalContext();
        List<HospitalDietPlan> plans = (patientUserId != null && !patientUserId.isBlank())
                ? dietPlanRepository.findByHospitalIdAndPatientUserIdOrderByCreatedAtDesc(ctx.facility().getId(), patientUserId)
                : dietPlanRepository.findByHospitalIdOrderByCreatedAtDesc(ctx.facility().getId());

        String statusFilter = status != null && !status.isBlank() && !"ALL".equalsIgnoreCase(status)
                ? status.trim().toUpperCase()
                : null;

        List<Map<String, Object>> items = new ArrayList<>();
        for (HospitalDietPlan d : plans) {
            if (statusFilter != null && !statusFilter.equalsIgnoreCase(d.getStatus())) {
                continue;
            }
            User pu = userRepository.findById(d.getPatientUserId()).orElse(null);
            Profile prof = pu != null ? profileRepository.findByUserId(pu.getId()).orElse(null) : null;
            MaternalPatient mat = pu != null ? maternalPatientRepository.findByUserId(pu.getId()).orElse(null) : null;
            String patientName = mat != null && mat.getPatientName() != null
                    ? mat.getPatientName()
                    : (prof != null && prof.getFullName() != null ? prof.getFullName() : (pu != null ? pu.getEmail() : "Patient"));

            Map<String, Object> row = new LinkedHashMap<>();
            row.put("id", d.getId());
            row.put("hospitalId", d.getHospitalId());
            row.put("patientUserId", d.getPatientUserId());
            row.put("patientName", patientName);
            row.put("patientEmail", pu != null ? pu.getEmail() : null);
            row.put("createdByStaffId", d.getCreatedByStaffId());
            row.put("createdByName", d.getCreatedByName());
            row.put("planTitle", d.getPlanTitle());
            row.put("trimesterFocus", d.getTrimesterFocus());
            row.put("dailyCaloriesTarget", d.getDailyCaloriesTarget());
            row.put("hydrationGoalMl", d.getHydrationGoalMl());
            row.put("restrictions", d.getRestrictions());
            row.put("recommendations", d.getRecommendations());
            row.put("effectiveDate", d.getEffectiveDate());
            row.put("meals", d.getMealsJson() != null ? jsonUtils.parseList(d.getMealsJson()) : List.of());
            row.put("notes", d.getNotes());
            row.put("status", d.getStatus());
            row.put("createdAt", d.getCreatedAt());
            row.put("updatedAt", d.getUpdatedAt());
            items.add(row);
        }
        return Map.of("dietPlans", items, "total", items.size());
    }

    @GetMapping("/diet-plans/{id}")
    public Map<String, Object> getDietPlan(@PathVariable String id) {
        HospitalContext ctx = requireHospitalContext();
        HospitalDietPlan plan = dietPlanRepository.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Diet plan not found."));
        if (!plan.getHospitalId().equals(ctx.facility().getId())) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Access denied: Diet plan belongs to another hospital facility.");
        }
        return Map.of("dietPlan", formatDietPlan(plan));
    }

    @PostMapping("/diet-plans")
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    public Map<String, Object> createDietPlan(@RequestBody Map<String, Object> body) {
        HospitalContext ctx = requireHospitalContext();
        String patientUserId = str(body.get("patientUserId"));
        String planTitle = str(body.get("planTitle"));
        if (patientUserId == null || planTitle == null) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "patientUserId and planTitle are required.");
        }

        requireAssignedPatient(ctx, patientUserId);

        // Archive prior active plans for this patient if a new active plan is created
        List<HospitalDietPlan> priorPlans = dietPlanRepository
                .findByHospitalIdAndPatientUserIdOrderByCreatedAtDesc(ctx.facility().getId(), patientUserId);
        for (HospitalDietPlan prior : priorPlans) {
            if ("ACTIVE".equalsIgnoreCase(prior.getStatus())) {
                prior.setStatus("ARCHIVED");
                dietPlanRepository.save(prior);
            }
        }

        HospitalDietPlan plan = new HospitalDietPlan();
        plan.setHospitalId(ctx.facility().getId());
        plan.setPatientUserId(patientUserId);
        plan.setCreatedByStaffId(ctx.staff() != null ? ctx.staff().getId() : null);
        plan.setCreatedByName(ctx.staff() != null ? ctx.staff().getFullName() : "Hospital Nutritionist");
        plan.setPlanTitle(planTitle);
        plan.setTrimesterFocus(strOrDefault(body.get("trimesterFocus"), "Second Trimester"));
        if (body.get("dailyCaloriesTarget") instanceof Number n) {
            plan.setDailyCaloriesTarget(n.intValue());
        }
        if (body.get("hydrationGoalMl") instanceof Number n2) {
            plan.setHydrationGoalMl(n2.intValue());
        }
        plan.setRestrictions(str(body.get("restrictions")));
        plan.setRecommendations(str(body.get("recommendations")));
        plan.setEffectiveDate(str(body.get("effectiveDate")));
        Object mealsObj = body.get("meals");
        if (mealsObj instanceof List<?> mealsList) {
            plan.setMealsJson(jsonUtils.toJson(mealsList));
        } else {
            plan.setMealsJson("[]");
        }
        plan.setNotes(str(body.get("notes")));
        plan.setStatus("ACTIVE");
        final HospitalDietPlan savedPlan = dietPlanRepository.save(plan);

        // Sync into MaternalPatient.dietPlanJson
        syncDietPlanToPatient(savedPlan, ctx.facility().getName());

        userRepository.findById(patientUserId).ifPresent(pu -> {
            HealthNotification notif = new HealthNotification();
            notif.setUserId(pu.getId());
            notif.setUserEmail(pu.getEmail().toLowerCase());
            notif.setType("DIET");
            notif.setTitle("New Nutrition Plan: " + savedPlan.getPlanTitle());
            notif.setMessage("Hydration goal: " + savedPlan.getHydrationGoalMl() + "ml/day"
                    + (savedPlan.getRestrictions() != null ? " • Avoid: " + savedPlan.getRestrictions() : ""));
            notif.setScheduledTime("Daily");
            healthNotificationRepository.save(notif);

            notificationService.createNotification(
                    pu.getId(),
                    "New Nutrition Plan: " + savedPlan.getPlanTitle(),
                    "Hydration: " + savedPlan.getHydrationGoalMl() + "ml/day (" + savedPlan.getTrimesterFocus() + ")"
                            + (savedPlan.getRestrictions() != null ? " • Avoid: " + savedPlan.getRestrictions() : ""),
                    "DIET_PLAN",
                    "Diet Plans",
                    "PREGNANT",
                    ctx.user().getId(),
                    savedPlan.getCreatedByName(),
                    "RETURNER"
            );
        });

        auditService.log(ctx.user().getId(), "HOSPITAL_DIET_PLAN_CREATED",
                "Created diet plan " + planTitle + " for patient " + patientUserId);
        return Map.of("message", "Patient diet plan created and synced.", "dietPlan", formatDietPlan(savedPlan));
    }

    @PutMapping("/diet-plans/{id}")
    @Transactional
    public Map<String, Object> updateDietPlan(
            @PathVariable String id,
            @RequestBody Map<String, Object> body
    ) {
        HospitalContext ctx = requireHospitalContext();
        HospitalDietPlan plan = dietPlanRepository.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Diet plan not found."));

        if (!plan.getHospitalId().equals(ctx.facility().getId())) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Access denied: Diet plan belongs to another hospital facility.");
        }

        if (str(body.get("planTitle")) != null) plan.setPlanTitle(str(body.get("planTitle")));
        if (str(body.get("trimesterFocus")) != null) plan.setTrimesterFocus(str(body.get("trimesterFocus")));
        if (body.get("dailyCaloriesTarget") instanceof Number n) plan.setDailyCaloriesTarget(n.intValue());
        if (body.get("hydrationGoalMl") instanceof Number n2) plan.setHydrationGoalMl(n2.intValue());
        if (body.containsKey("restrictions")) plan.setRestrictions(str(body.get("restrictions")));
        if (body.containsKey("recommendations")) plan.setRecommendations(str(body.get("recommendations")));
        if (body.containsKey("effectiveDate")) plan.setEffectiveDate(str(body.get("effectiveDate")));
        if (body.containsKey("notes")) plan.setNotes(str(body.get("notes")));
        if (body.get("meals") instanceof List<?> ml) plan.setMealsJson(jsonUtils.toJson(ml));
        if (str(body.get("status")) != null) plan.setStatus(str(body.get("status")).toUpperCase());
        plan = dietPlanRepository.save(plan);

        // Sync updated active plan to patient
        if ("ACTIVE".equalsIgnoreCase(plan.getStatus())) {
            syncDietPlanToPatient(plan, ctx.facility().getName());
        }

        auditService.log(ctx.user().getId(), "HOSPITAL_DIET_PLAN_UPDATED",
                "Updated diet plan " + plan.getId() + " (" + plan.getStatus() + ")");
        return Map.of("message", "Diet plan updated and synchronized.", "dietPlan", formatDietPlan(plan));
    }

    private void syncDietPlanToPatient(HospitalDietPlan plan, String hospitalName) {
        if (plan == null || plan.getPatientUserId() == null) return;
        maternalPatientRepository.findByUserId(plan.getPatientUserId()).ifPresent(mat -> {
            Map<String, Object> dietMap = mat.getDietPlanJson() != null
                    ? new LinkedHashMap<>(jsonUtils.parseMap(mat.getDietPlanJson()))
                    : new LinkedHashMap<>();
            dietMap.put("id", plan.getId());
            dietMap.put("hospitalPlanTitle", plan.getPlanTitle());
            dietMap.put("hospitalName", hospitalName != null ? hospitalName : "Maternity Hospital");
            dietMap.put("hospitalId", plan.getHospitalId());
            dietMap.put("hydrationTargetMl", plan.getHydrationGoalMl());
            dietMap.put("hydrationTarget", (plan.getHydrationGoalMl() != null ? (plan.getHydrationGoalMl() / 1000.0) : 2.5) + " Liters daily");
            dietMap.put("dailyCaloriesTarget", plan.getDailyCaloriesTarget());
            dietMap.put("caloricTarget", plan.getDailyCaloriesTarget() != null ? (plan.getDailyCaloriesTarget() + " kcal/day") : "2200 kcal/day");
            dietMap.put("trimesterFocus", plan.getTrimesterFocus());
            dietMap.put("trimesterTarget", plan.getTrimesterFocus());
            dietMap.put("restrictions", plan.getRestrictions());
            dietMap.put("restrictedFoods", plan.getRestrictions() != null && !plan.getRestrictions().isBlank()
                    ? List.of(plan.getRestrictions().split("[,;]\\s*")) : List.of());
            dietMap.put("recommendations", plan.getRecommendations());
            dietMap.put("effectiveDate", plan.getEffectiveDate());
            dietMap.put("prescribedBy", plan.getCreatedByName());
            dietMap.put("notes", plan.getNotes());
            dietMap.put("status", plan.getStatus());
            dietMap.put("createdAt", plan.getCreatedAt() != null ? plan.getCreatedAt().toString() : null);
            dietMap.put("updatedAt", plan.getUpdatedAt() != null ? plan.getUpdatedAt().toString() : null);
            if (plan.getMealsJson() != null && !plan.getMealsJson().isBlank()) {
                List<?> ml = jsonUtils.parseList(plan.getMealsJson());
                dietMap.put("hospitalMeals", ml);
                dietMap.put("meals", ml);
            }
            mat.setDietPlanJson(jsonUtils.toJson(dietMap));
            maternalPatientRepository.save(mat);
        });
    }

    private Map<String, Object> formatDietPlan(HospitalDietPlan d) {
        if (d == null) return Map.of();
        Map<String, Object> row = new LinkedHashMap<>();
        row.put("id", d.getId());
        row.put("hospitalId", d.getHospitalId());
        row.put("hospitalName", facilityRepository.findById(d.getHospitalId()).map(HealthcareFacility::getName).orElse("Maternity Hospital"));
        row.put("patientUserId", d.getPatientUserId());
        User pu = userRepository.findById(d.getPatientUserId()).orElse(null);
        Profile prof = pu != null ? profileRepository.findByUserId(pu.getId()).orElse(null) : null;
        MaternalPatient mat = pu != null ? maternalPatientRepository.findByUserId(pu.getId()).orElse(null) : null;
        String patientName = mat != null && mat.getPatientName() != null
                ? mat.getPatientName()
                : (prof != null && prof.getFullName() != null ? prof.getFullName() : (pu != null ? pu.getEmail() : "Patient"));
        row.put("patientName", patientName);
        row.put("patientEmail", pu != null ? pu.getEmail() : null);
        row.put("createdByStaffId", d.getCreatedByStaffId());
        row.put("createdByName", d.getCreatedByName());
        row.put("planTitle", d.getPlanTitle());
        row.put("trimesterFocus", d.getTrimesterFocus());
        row.put("dailyCaloriesTarget", d.getDailyCaloriesTarget());
        row.put("hydrationGoalMl", d.getHydrationGoalMl());
        row.put("restrictions", d.getRestrictions());
        row.put("recommendations", d.getRecommendations());
        row.put("effectiveDate", d.getEffectiveDate());
        row.put("meals", d.getMealsJson() != null ? jsonUtils.parseList(d.getMealsJson()) : List.of());
        row.put("notes", d.getNotes());
        row.put("status", d.getStatus());
        row.put("createdAt", d.getCreatedAt());
        row.put("updatedAt", d.getUpdatedAt());
        return row;
    }

    @GetMapping("/messages/threads")
    @Transactional
    public Map<String, Object> listMessageThreads() {
        HospitalContext ctx = requireHospitalContext();
        String hospitalId = ctx.facility().getId();

        List<MaternalPatient> assignedPatients = maternalPatientRepository.findByAssignedHospitalId(hospitalId);

        List<Map<String, Object>> threads = new ArrayList<>();
        for (MaternalPatient mat : assignedPatients) {
            User pu = userRepository.findById(mat.getUserId())
                    .or(() -> userRepository.findByEmailIgnoreCase(mat.getUserEmail()))
                    .orElse(null);
            if (pu == null) continue;

            Profile prof = profileRepository.findByUserId(pu.getId()).orElse(null);
            String patientName = mat.getPatientName() != null
                    ? mat.getPatientName()
                    : (prof != null && prof.getFullName() != null ? prof.getFullName() : pu.getEmail());

            List<HospitalPatientMessage> msgs = messageRepository
                    .findByHospitalIdAndPatientUserIdOrderByCreatedAtAsc(hospitalId, pu.getId());
            HospitalPatientMessage last = msgs.isEmpty() ? null : msgs.get(msgs.size() - 1);
            long unread = messageRepository.countByHospitalIdAndPatientUserIdAndIsReadByHospitalFalse(
                    hospitalId, pu.getId());

            long unacknowledgedInquiries = msgs.stream()
                    .filter(m -> "PATIENT".equalsIgnoreCase(m.getSenderType()) && !Boolean.TRUE.equals(m.getIsAcknowledged()))
                    .count();

            long awaitingPatientAck = msgs.stream()
                    .filter(m -> "HOSPITAL".equalsIgnoreCase(m.getSenderType()) && !Boolean.TRUE.equals(m.getIsAcknowledged()))
                    .count();

            Map<String, Object> thread = new LinkedHashMap<>();
            thread.put("patientUserId", pu.getId());
            thread.put("patientName", patientName);
            thread.put("patientEmail", pu.getEmail());
            thread.put("trimester", mat.getTrimester());
            thread.put("hospitalUhid", mat.getHospitalUhid());
            thread.put("unreadCount", unread);
            thread.put("unacknowledgedCount", unacknowledgedInquiries);
            thread.put("awaitingPatientAckCount", awaitingPatientAck);
            thread.put("totalMessages", msgs.size());
            thread.put("lastMessage", last != null ? last.getMessageText() : null);
            thread.put("lastMessageAt", last != null ? last.getCreatedAt() : null);
            thread.put("lastSenderType", last != null ? last.getSenderType() : null);
            thread.put("lastStatus", last != null ? last.getStatus() : null);
            threads.add(thread);
        }

        // Sort threads chronologically so the patient with the latest activity appears at the top
        threads.sort((a, b) -> {
            Instant tA = (Instant) a.get("lastMessageAt");
            Instant tB = (Instant) b.get("lastMessageAt");
            if (tA == null && tB == null) return 0;
            if (tA == null) return 1;
            if (tB == null) return -1;
            return tB.compareTo(tA);
        });

        return Map.of("threads", threads);
    }

    @GetMapping("/messages/{patientUserId}")
    @Transactional
    public Map<String, Object> getMessageThread(@PathVariable String patientUserId) {
        HospitalContext ctx = requireHospitalContext();
        String hospitalId = ctx.facility().getId();
        requireAssignedPatient(ctx, patientUserId);

        List<HospitalPatientMessage> messages = messageRepository
                .findByHospitalIdAndPatientUserIdOrderByCreatedAtAsc(hospitalId, patientUserId);

        // WhatsApp Delivery Receipt: Mark any incoming PATIENT messages as DELIVERED to hospital care desk
        Instant now = Instant.now();
        boolean changed = false;
        for (HospitalPatientMessage m : messages) {
            if ("PATIENT".equalsIgnoreCase(m.getSenderType()) && "SENT".equalsIgnoreCase(m.getStatus())) {
                m.setStatus("DELIVERED");
                if (m.getDeliveredAt() == null) {
                    m.setDeliveredAt(now);
                }
                changed = true;
            }
        }
        if (changed) {
            messageRepository.saveAll(messages);
        }

        List<HospitalMessageAcknowledgement> acks = acknowledgementRepository
                .findByHospitalIdAndPatientUserIdOrderByAcknowledgedAtDesc(hospitalId, patientUserId);
        return Map.of("messages", messages, "acknowledgements", acks);
    }

    @PatchMapping("/messages/{messageId}/read")
    @Transactional
    public Map<String, Object> markHospitalMessageAsRead(@PathVariable String messageId) {
        HospitalContext ctx = requireHospitalContext();
        HospitalPatientMessage msg = messageRepository.findById(messageId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Message not found."));

        if (!msg.getHospitalId().equals(ctx.facility().getId())) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Not authorized to access this message.");
        }

        // Security rule: Sender cannot mark their own outgoing message as read
        if (!"PATIENT".equalsIgnoreCase(msg.getSenderType())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Cannot mark your own outgoing message as read.");
        }

        Instant now = Instant.now();
        if (msg.getDeliveredAt() == null) {
            msg.setDeliveredAt(now);
        }
        msg.setIsReadByHospital(true);
        if (msg.getReadAt() == null) {
            msg.setReadAt(now);
        }
        msg.setStatus("READ");
        msg = messageRepository.save(msg);

        return Map.of("message", "Message marked as read by hospital.", "item", msg);
    }

    @PatchMapping("/messages/patient/{patientUserId}/read-all")
    @Transactional
    public Map<String, Object> markAllPatientMessagesAsRead(@PathVariable String patientUserId) {
        HospitalContext ctx = requireHospitalContext();
        String hospitalId = ctx.facility().getId();
        List<HospitalPatientMessage> messages = messageRepository
                .findByHospitalIdAndPatientUserIdOrderByCreatedAtAsc(hospitalId, patientUserId);
        Instant now = Instant.now();
        int markedCount = 0;
        for (HospitalPatientMessage m : messages) {
            if ("PATIENT".equalsIgnoreCase(m.getSenderType())) {
                if (m.getDeliveredAt() == null) {
                    m.setDeliveredAt(now);
                }
                if (!Boolean.TRUE.equals(m.getIsReadByHospital()) || !"READ".equalsIgnoreCase(m.getStatus())) {
                    m.setIsReadByHospital(true);
                    if (m.getReadAt() == null) {
                        m.setReadAt(now);
                    }
                    m.setStatus("READ");
                    markedCount++;
                }
            }
        }
        if (markedCount > 0) {
            messageRepository.saveAll(messages);
        }
        return Map.of("message", "All patient messages marked read.", "markedCount", markedCount);
    }

    @PostMapping("/messages/{patientUserId}")
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    public Map<String, Object> sendMessageToPatient(
            @PathVariable String patientUserId,
            @RequestBody Map<String, Object> body
    ) {
        HospitalContext ctx = requireHospitalContext();
        String text = str(body.get("messageText"));
        if (text == null || text.trim().isEmpty()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "messageText cannot be empty.");
        }
        requireAssignedPatient(ctx, patientUserId);

        String replyToId = str(body.get("replyToMessageId"));
        if (replyToId != null) {
            HospitalPatientMessage original = messageRepository.findById(replyToId)
                    .filter(orig -> orig.getHospitalId().equals(ctx.facility().getId()) && orig.getPatientUserId().equals(patientUserId))
                    .orElse(null);
            if (original != null) {
                original.setStatus("REPLIED");
                messageRepository.save(original);
            }
        }

        String senderName = ctx.staff() != null
                ? ctx.staff().getFullName() + " (" + ctx.staff().getStaffRole() + ")"
                : ctx.facility().getName();

        HospitalPatientMessage msg = new HospitalPatientMessage();
        msg.setHospitalId(ctx.facility().getId());
        msg.setPatientUserId(patientUserId);
        msg.setSenderUserId(ctx.user().getId());
        msg.setSenderType("HOSPITAL");
        msg.setSenderName(senderName);
        msg.setMessageText(text.trim());
        msg.setReplyToMessageId(replyToId);
        msg.setStatus("SENT");
        msg.setIsReadByHospital(true);
        msg.setIsReadByPatient(false);
        msg = messageRepository.save(msg);

        userRepository.findById(patientUserId).ifPresent(pu -> {
            HealthNotification notif = new HealthNotification();
            notif.setUserId(pu.getId());
            notif.setUserEmail(pu.getEmail().toLowerCase());
            notif.setType("MESSAGE");
            notif.setTitle("Message from " + ctx.facility().getName());
            notif.setMessage(text.length() > 140 ? text.substring(0, 140) + "..." : text);
            notif.setScheduledTime("Now");
            healthNotificationRepository.save(notif);

            notificationService.createNotification(
                    pu.getId(),
                    "Message from " + ctx.facility().getName(),
                    text.length() > 140 ? text.substring(0, 140) + "..." : text,
                    "HOSPITAL_MESSAGE",
                    "Hospital Messages",
                    "PREGNANT",
                    ctx.user().getId(),
                    senderName,
                    "RETURNER"
            );
        });

        auditService.log(ctx.user().getId(), "HOSPITAL_MESSAGE_SENT",
                "Sent clinical message to patient " + patientUserId);
        return Map.of("message", "Message sent.", "item", msg);
    }

    @PostMapping("/messages/{messageId}/acknowledge")
    @Transactional
    public Map<String, Object> acknowledgePatientMessage(
            @PathVariable String messageId,
            @RequestBody(required = false) Map<String, Object> body
    ) {
        HospitalContext ctx = requireHospitalContext();
        HospitalPatientMessage msg = messageRepository.findById(messageId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Message not found."));

        if (!msg.getHospitalId().equals(ctx.facility().getId())) {
            throw new ApiException(HttpStatus.FORBIDDEN, "You are not authorized to acknowledge this message.");
        }

        String note = body != null ? str(body.get("note")) : null;
        Instant now = Instant.now();

        HospitalMessageAcknowledgement ack = acknowledgementRepository
                .findByMessageIdAndPatientUserId(messageId, msg.getPatientUserId()).orElse(null);

        if (ack == null) {
            String staffName = ctx.staff() != null
                    ? ctx.staff().getFullName() + " (" + ctx.staff().getStaffRole() + ")"
                    : ctx.facility().getName();

            ack = new HospitalMessageAcknowledgement();
            ack.setMessageId(messageId);
            ack.setHospitalId(ctx.facility().getId());
            ack.setPatientUserId(msg.getPatientUserId());
            ack.setAcknowledgedByUserId(ctx.user().getId());
            ack.setAcknowledgedByName(staffName);
            ack.setAcknowledgedAt(now);
            ack.setNote(note != null ? note.trim() : "Acknowledged by hospital care desk");
            ack = acknowledgementRepository.save(ack);
        }

        msg.setIsAcknowledged(true);
        msg.setAcknowledgedAt(now);
        msg.setIsReadByHospital(true);
        if (msg.getDeliveredAt() == null) {
            msg.setDeliveredAt(now);
        }
        if (msg.getReadAt() == null) {
            msg.setReadAt(now);
        }
        msg.setStatus("ACKNOWLEDGED");
        msg = messageRepository.save(msg);

        auditService.log(ctx.user().getId(), "HOSPITAL_MESSAGE_ACKNOWLEDGED",
                "Acknowledged patient message " + messageId);

        return Map.of(
                "message", "Message acknowledged successfully.",
                "item", msg,
                "acknowledgement", ack
        );
    }

    @GetMapping("/messages/acknowledgements")
    public Map<String, Object> listHospitalAcknowledgements() {
        HospitalContext ctx = requireHospitalContext();
        List<HospitalMessageAcknowledgement> acks = acknowledgementRepository
                .findByHospitalIdOrderByAcknowledgedAtDesc(ctx.facility().getId());
        return Map.of("acknowledgements", acks, "total", acks.size());
    }

    @GetMapping("/records")
    public Map<String, Object> listMedicalRecords(
            @RequestParam(required = false) String patientUserId,
            @RequestParam(required = false) String recordType
    ) {
        HospitalContext ctx = requireHospitalContext();
        List<HospitalPatientAccess> grants = patientAccessRepository
                .findByHospitalIdAndConsentStatusOrderByGrantedAtDesc(ctx.facility().getId(), "GRANTED");

        Map<String, HospitalPatientAccess> accessByPatient = new LinkedHashMap<>();
        for (HospitalPatientAccess g : grants) {
            if (Boolean.TRUE.equals(g.getShareMedicalRecords())) {
                accessByPatient.put(g.getPatientUserId(), g);
            }
        }

        if (patientUserId != null && !patientUserId.isBlank() && !accessByPatient.containsKey(patientUserId)) {
            return Map.of(
                    "clinicalNotes", List.of(),
                    "scanReports", List.of(),
                    "restricted", true
            );
        }

        List<HospitalClinicalNote> notes = (patientUserId != null && !patientUserId.isBlank())
                ? clinicalNoteRepository.findByHospitalIdAndPatientUserIdOrderByCreatedAtDesc(ctx.facility().getId(), patientUserId)
                : clinicalNoteRepository.findByHospitalIdOrderByCreatedAtDesc(ctx.facility().getId());

        String typeFilter = recordType != null && !recordType.isBlank() && !"ALL".equalsIgnoreCase(recordType)
                ? recordType.trim().toUpperCase()
                : null;

        List<Map<String, Object>> noteItems = new ArrayList<>();
        for (HospitalClinicalNote n : notes) {
            if (!accessByPatient.containsKey(n.getPatientUserId())) continue;
            if (typeFilter != null && !typeFilter.equalsIgnoreCase(n.getRecordType())) continue;

            User pu = userRepository.findById(n.getPatientUserId()).orElse(null);
            Profile prof = pu != null ? profileRepository.findByUserId(pu.getId()).orElse(null) : null;
            MaternalPatient mat = pu != null ? maternalPatientRepository.findByUserId(pu.getId()).orElse(null) : null;
            String patientName = mat != null && mat.getPatientName() != null
                    ? mat.getPatientName()
                    : (prof != null && prof.getFullName() != null ? prof.getFullName() : (pu != null ? pu.getEmail() : "Patient"));

            Map<String, Object> row = new LinkedHashMap<>();
            row.put("id", n.getId());
            row.put("patientUserId", n.getPatientUserId());
            row.put("patientName", patientName);
            row.put("authorName", n.getAuthorName());
            row.put("recordType", n.getRecordType());
            row.put("title", n.getTitle());
            row.put("gestationalWeek", n.getGestationalWeek());
            row.put("summary", n.getSummary());
            row.put("observations", n.getObservations());
            row.put("recommendations", n.getRecommendations());
            row.put("recordedDate", n.getRecordedDate());
            noteItems.add(row);
        }

        List<Map<String, Object>> scanItems = new ArrayList<>();
        List<String> targetPatientIds = (patientUserId != null && !patientUserId.isBlank())
                ? List.of(patientUserId)
                : new ArrayList<>(accessByPatient.keySet());
        for (String pid : targetPatientIds) {
            MaternalPatient mat = maternalPatientRepository.findByUserId(pid).orElse(null);
            if (mat == null) continue;
            for (ClinicalScanReport r : scanReportRepository.findByPatientIdOrderByGestationalWeekAsc(mat.getId())) {
                Map<String, Object> row = new LinkedHashMap<>();
                row.put("id", r.getId());
                row.put("patientUserId", pid);
                row.put("patientName", mat.getPatientName() != null ? mat.getPatientName() : mat.getUserEmail());
                row.put("title", r.getTitle());
                row.put("scanType", r.getScanType());
                row.put("gestationalWeek", r.getGestationalWeek());
                row.put("scanDate", r.getScanDate());
                row.put("hospitalName", r.getHospitalName());
                row.put("impression", r.getImpression());
                scanItems.add(row);
            }
        }

        return Map.of(
                "clinicalNotes", noteItems,
                "scanReports", scanItems,
                "restricted", false
        );
    }

    @PostMapping("/records")
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    public Map<String, Object> createClinicalNote(@RequestBody Map<String, Object> body) {
        HospitalContext ctx = requireHospitalContext();
        String patientUserId = str(body.get("patientUserId"));
        String title = str(body.get("title"));
        String summary = str(body.get("summary"));
        if (patientUserId == null || title == null || summary == null) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "patientUserId, title, and summary are required.");
        }

        requireAssignedPatient(ctx, patientUserId);

        HospitalClinicalNote note = new HospitalClinicalNote();
        note.setHospitalId(ctx.facility().getId());
        note.setPatientUserId(patientUserId);
        note.setAuthorStaffId(ctx.staff() != null ? ctx.staff().getId() : null);
        note.setAuthorName(ctx.staff() != null ? ctx.staff().getFullName() : "Hospital Clinician");
        note.setRecordType(strOrDefault(body.get("recordType"), "VISIT_NOTE").toUpperCase());
        note.setTitle(title);
        if (body.get("gestationalWeek") instanceof Number n) {
            note.setGestationalWeek(n.intValue());
        }
        note.setSummary(summary);
        note.setObservations(str(body.get("observations")));
        note.setRecommendations(str(body.get("recommendations")));
        note.setRecordedDate(strOrDefault(body.get("recordedDate"), java.time.LocalDate.now().toString()));
        note = clinicalNoteRepository.save(note);

        final HospitalClinicalNote savedNote = note;
        userRepository.findById(patientUserId).ifPresent(pu -> {
            HealthNotification notif = new HealthNotification();
            notif.setUserId(pu.getId());
            notif.setUserEmail(pu.getEmail().toLowerCase());
            notif.setType("MEDICAL_RECORD");
            notif.setTitle("New Clinical Note: " + savedNote.getTitle());
            notif.setMessage("Recorded by " + savedNote.getAuthorName() + " at " + ctx.facility().getName() + ".");
            notif.setScheduledTime(savedNote.getRecordedDate());
            healthNotificationRepository.save(notif);
        });

        auditService.log(ctx.user().getId(), "HOSPITAL_CLINICAL_NOTE_CREATED",
                "Added clinical record " + title + " for patient " + patientUserId);
        return Map.of("message", "Clinical record saved.", "note", note);
    }

    @GetMapping("/services")
    public Map<String, Object> getMaternityServices() {
        HospitalContext ctx = requireHospitalContext();
        HealthcareFacility f = ctx.facility();
        List<Object> services = f.getMaternityServicesJson() != null
                ? jsonUtils.parseList(f.getMaternityServicesJson())
                : List.of(
                        Map.of("id", "svc-anc", "name", "Antenatal Care & Trimester Checkups", "category", "OPD", "feeRange", "₹800 - ₹1,500", "emergencyAvailable", true),
                        Map.of("id", "svc-ld", "name", "Normal & C-Section Delivery Suites", "category", "Maternity", "feeRange", "₹45,000 - ₹95,000", "emergencyAvailable", true),
                        Map.of("id", "svc-nicu", "name", "Level-III NICU & Neonatal Care", "category", "NICU", "feeRange", "24x7 Coverage", "emergencyAvailable", true)
                );
        boolean emergencySupport = f.getEmergencyPhone() != null && !f.getEmergencyPhone().isBlank();
        return Map.of(
                "hospitalName", f.getName(),
                "emergencySupport", emergencySupport,
                "ambulanceSupport", emergencySupport,
                "specialties", f.getSpecialties() != null ? f.getSpecialties() : "",
                "services", services
        );
    }

    @PutMapping("/services")
    @Transactional
    public Map<String, Object> updateMaternityServices(@RequestBody Map<String, Object> body) {
        HospitalContext ctx = requireHospitalContext();
        requireHospitalAdmin(ctx);
        HealthcareFacility f = ctx.facility();
        if (body.get("services") instanceof List<?> list) {
            f.setMaternityServicesJson(jsonUtils.toJson(list));
        }
        if (Boolean.TRUE.equals(body.get("emergencySupport")) && (f.getEmergencyPhone() == null || f.getEmergencyPhone().isBlank())) {
            f.setEmergencyPhone(f.getPhone());
        } else if (Boolean.FALSE.equals(body.get("emergencySupport"))) {
            f.setEmergencyPhone(null);
        }
        if (str(body.get("specialties")) != null) {
            f.setSpecialties(str(body.get("specialties")));
        }
        facilityRepository.save(f);
        auditService.log(ctx.user().getId(), "HOSPITAL_SERVICES_UPDATED", "Updated maternity services for " + f.getName());
        return Map.of("message", "Maternity services updated successfully.");
    }

    @GetMapping("/notifications")
    public Map<String, Object> getHospitalNotifications() {
        HospitalContext ctx = requireHospitalContext();
        String hospitalId = ctx.facility().getId();
        Set<String> dismissed = dismissalRepository.findByUserId(ctx.user().getId()).stream()
                .map(NotificationDismissal::getNotificationId)
                .collect(java.util.stream.Collectors.toSet());
        List<Map<String, Object>> alerts = new ArrayList<>();

        for (HospitalAppointment a : appointmentRepository.findByHospitalIdAndStatusInOrderByAppointmentDateAscAppointmentTimeAsc(
                hospitalId, List.of("REQUESTED", "PENDING", "RESCHEDULE_REQUESTED"))) {
            String alertId = "appt-" + a.getId();
            if (dismissed.contains(alertId)) continue;
            alerts.add(Map.of(
                    "id", alertId,
                    "type", "APPOINTMENT",
                    "title", "Pending Appointment Request",
                    "message", (a.getPurpose() != null ? a.getPurpose() : "Antenatal Visit") + " on " + a.getAppointmentDate() + " at " + a.getAppointmentTime(),
                    "timestamp", a.getCreatedAt(),
                    "targetTab", "hospital-appointments"
            ));
        }

        for (HospitalPatientMessage m : messageRepository.findByHospitalIdOrderByCreatedAtDesc(hospitalId)) {
            if (!Boolean.TRUE.equals(m.getIsReadByHospital()) && "PATIENT".equalsIgnoreCase(m.getSenderType())) {
                String alertId = "msg-" + m.getId();
                if (dismissed.contains(alertId)) continue;
                alerts.add(Map.of(
                        "id", alertId,
                        "type", "MESSAGE",
                        "title", "Unread Message from " + m.getSenderName(),
                        "message", m.getMessageText(),
                        "timestamp", m.getCreatedAt(),
                        "targetTab", "hospital-communication"
                ));
            }
        }

        for (HospitalPatientAccess g : patientAccessRepository.findByHospitalIdAndConsentStatusOrderByGrantedAtDesc(hospitalId, "GRANTED")) {
            String alertId = "access-" + g.getId();
            if (dismissed.contains(alertId)) continue;
            alerts.add(Map.of(
                    "id", alertId,
                    "type", "CONSENT",
                    "title", "Patient Access Authorized",
                    "message", "Patient granted access via " + g.getAccessSource().replace("_", " "),
                    "timestamp", g.getGrantedAt(),
                    "targetTab", "hospital-patients"
            ));
        }

        return Map.of("notifications", alerts, "total", alerts.size());
    }

    @DeleteMapping("/notifications/{id}")
    @Transactional
    public Map<String, Object> deleteHospitalNotification(@PathVariable String id) {
        HospitalContext ctx = requireHospitalContext();
        if (!dismissalRepository.existsByUserIdAndNotificationId(ctx.user().getId(), id)) {
            dismissalRepository.save(new NotificationDismissal(ctx.user().getId(), id));
        }
        return Map.of("message", "Hospital alert dismissed.", "success", true);
    }

    @DeleteMapping("/notifications/selected")
    @Transactional
    public Map<String, Object> deleteSelectedHospitalNotifications(@RequestBody(required = false) Map<String, Object> body) {
        HospitalContext ctx = requireHospitalContext();
        List<String> ids = extractIdsFromHospitalBody(body);
        List<NotificationDismissal> toSave = new ArrayList<>();
        for (String id : ids) {
            if (!dismissalRepository.existsByUserIdAndNotificationId(ctx.user().getId(), id)) {
                toSave.add(new NotificationDismissal(ctx.user().getId(), id));
            }
        }
        if (!toSave.isEmpty()) {
            dismissalRepository.saveAll(toSave);
        }
        return Map.of("message", ids.size() + " alert(s) dismissed.", "deletedCount", ids.size(), "success", true);
    }

    @PostMapping("/notifications/delete-selected")
    public Map<String, Object> deleteSelectedHospitalNotificationsPost(@RequestBody(required = false) Map<String, Object> body) {
        return deleteSelectedHospitalNotifications(body);
    }

    @DeleteMapping("/notifications/clear-all")
    @Transactional
    public Map<String, Object> clearAllHospitalNotifications() {
        HospitalContext ctx = requireHospitalContext();
        Map<String, Object> currentAlerts = getHospitalNotifications();
        @SuppressWarnings("unchecked")
        List<Map<String, Object>> notifs = (List<Map<String, Object>>) currentAlerts.get("notifications");
        List<NotificationDismissal> toSave = new ArrayList<>();
        if (notifs != null) {
            for (Map<String, Object> item : notifs) {
                String id = (String) item.get("id");
                if (id != null && !dismissalRepository.existsByUserIdAndNotificationId(ctx.user().getId(), id)) {
                    toSave.add(new NotificationDismissal(ctx.user().getId(), id));
                }
            }
        }
        if (!toSave.isEmpty()) {
            dismissalRepository.saveAll(toSave);
        }
        return Map.of("message", "All hospital alerts cleared.", "clearedCount", toSave.size(), "success", true);
    }

    @PostMapping("/notifications/clear-all")
    public Map<String, Object> clearAllHospitalNotificationsPost() {
        return clearAllHospitalNotifications();
    }

    @SuppressWarnings("unchecked")
    private List<String> extractIdsFromHospitalBody(Map<String, Object> body) {
        if (body == null) return java.util.Collections.emptyList();
        Object raw = body.get("notificationIds");
        if (raw == null) raw = body.get("ids");
        if (raw instanceof List<?>) {
            return ((List<?>) raw).stream().map(Object::toString).toList();
        }
        return java.util.Collections.emptyList();
    }

    @GetMapping("/analytics")
    public Map<String, Object> getHospitalAnalytics() {
        HospitalContext ctx = requireHospitalContext();
        String hospitalId = ctx.facility().getId();

        List<HospitalPatientAccess> grants = patientAccessRepository
                .findByHospitalIdAndConsentStatusOrderByGrantedAtDesc(hospitalId, "GRANTED");
        int firstTri = 0, secondTri = 0, thirdTri = 0, otherTri = 0;
        for (HospitalPatientAccess g : grants) {
            MaternalPatient mat = maternalPatientRepository.findByUserId(g.getPatientUserId()).orElse(null);
            String tri = mat != null && mat.getTrimester() != null ? mat.getTrimester().toLowerCase() : "";
            if (tri.contains("first")) firstTri++;
            else if (tri.contains("second")) secondTri++;
            else if (tri.contains("third")) thirdTri++;
            else otherTri++;
        }

        long pending = appointmentRepository.countByHospitalIdAndStatus(hospitalId, "REQUESTED")
                + appointmentRepository.countByHospitalIdAndStatus(hospitalId, "PENDING");
        long confirmed = appointmentRepository.countByHospitalIdAndStatus(hospitalId, "CONFIRMED");
        long rescheduled = appointmentRepository.countByHospitalIdAndStatus(hospitalId, "RESCHEDULE_REQUESTED")
                + appointmentRepository.countByHospitalIdAndStatus(hospitalId, "RESCHEDULED");
        long completed = appointmentRepository.countByHospitalIdAndStatus(hospitalId, "COMPLETED");
        long cancelled = appointmentRepository.countByHospitalIdAndStatus(hospitalId, "CANCELLED");

        long activeMeds = medicationPlanRepository.countByHospitalIdAndStatus(hospitalId, "ACTIVE");
        long activeDiets = dietPlanRepository.countByHospitalIdAndStatus(hospitalId, "ACTIVE");
        long clinicalNotes = clinicalNoteRepository.findByHospitalIdOrderByCreatedAtDesc(hospitalId).size();
        long activeStaff = staffRepository.countByHospitalIdAndIsActiveTrue(hospitalId);

        Map<String, Object> trimesterBreakdown = new LinkedHashMap<>();
        trimesterBreakdown.put("firstTrimester", firstTri);
        trimesterBreakdown.put("secondTrimester", secondTri);
        trimesterBreakdown.put("thirdTrimester", thirdTri);
        trimesterBreakdown.put("unspecified", otherTri);

        Map<String, Object> appointmentBreakdown = new LinkedHashMap<>();
        appointmentBreakdown.put("pending", pending);
        appointmentBreakdown.put("confirmed", confirmed);
        appointmentBreakdown.put("rescheduled", rescheduled);
        appointmentBreakdown.put("completed", completed);
        appointmentBreakdown.put("cancelled", cancelled);

        return Map.of(
                "authorizedPatients", grants.size(),
                "activeStaff", activeStaff,
                "activeMedicationPlans", activeMeds,
                "activeDietPlans", activeDiets,
                "clinicalNotesCount", clinicalNotes,
                "trimesterBreakdown", trimesterBreakdown,
                "appointmentBreakdown", appointmentBreakdown
        );
    }

    @GetMapping("/settings")
    public Map<String, Object> getHospitalSettings() {
        HospitalContext ctx = requireHospitalContext();
        Map<String, Object> settings = ctx.facility().getWorkingHoursJson() != null
                ? new LinkedHashMap<>(jsonUtils.parseMap(ctx.facility().getWorkingHoursJson()))
                : new LinkedHashMap<>();
        settings.putIfAbsent("workingHours", "Mon-Sat, 08:30 AM - 08:00 PM");
        settings.putIfAbsent("defaultConsultationDurationMins", 20);
        settings.putIfAbsent("autoConfirmBookings", false);
        settings.putIfAbsent("notifyOnNewBooking", true);
        settings.putIfAbsent("notifyOnPatientMessage", true);
        settings.putIfAbsent("requireConsentForRecords", true);
        return Map.of("settings", settings, "hospitalName", ctx.facility().getName());
    }

    @PutMapping("/settings")
    @Transactional
    public Map<String, Object> updateHospitalSettings(@RequestBody Map<String, Object> body) {
        HospitalContext ctx = requireHospitalContext();
        requireHospitalAdmin(ctx);
        HealthcareFacility f = ctx.facility();
        f.setWorkingHoursJson(jsonUtils.toJson(body));
        facilityRepository.save(f);
        auditService.log(ctx.user().getId(), "HOSPITAL_SETTINGS_UPDATED", "Updated portal settings for " + f.getName());
        return Map.of("message", "Hospital portal settings saved.", "settings", body);
    }

    private HospitalContext requireHospitalContext() {
        AuthenticatedUser current = SecurityUtils.requireCurrentUser();
        HospitalStaff staff = staffRepository.findFirstByUserIdAndIsActiveTrue(current.getId()).orElse(null);
        if (staff != null) {
            HealthcareFacility facility = facilityRepository.findById(staff.getHospitalId())
                    .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Assigned hospital facility not found."));
            return new HospitalContext(current, facility, staff);
        }
        HealthcareFacility owned = facilityRepository.findByOwnerUserId(current.getId()).orElse(null);
        if (owned != null) {
            return new HospitalContext(current, owned, null);
        }
        if ("ADMIN".equalsIgnoreCase(current.getRole())) {
            HealthcareFacility first = facilityRepository.findAll().stream().findFirst()
                    .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "No hospital facility available."));
            return new HospitalContext(current, first, null);
        }
        throw new ApiException(HttpStatus.FORBIDDEN, "No active hospital staff assignment found for this account.");
    }

    private record HospitalContext(AuthenticatedUser user, HealthcareFacility facility, HospitalStaff staff) {}

    private String str(Object val) {
        if (val == null) return null;
        String s = String.valueOf(val).trim();
        return s.isEmpty() ? null : s;
    }

    private String strOrDefault(Object val, String def) {
        String s = str(val);
        return s != null ? s : def;
    }
}

