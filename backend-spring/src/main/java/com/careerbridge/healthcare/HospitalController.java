package com.careerbridge.healthcare;

import com.careerbridge.admin.AuditService;
import com.careerbridge.common.JsonUtils;
import com.careerbridge.common.ResponseMapper;
import com.careerbridge.config.ApiException;
import com.careerbridge.notifications.Notification;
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
import java.util.List;
import java.util.Map;
import java.util.UUID;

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
    private final NotificationService notificationService;
    private final HospitalTransferRequestRepository transferRequestRepository;
    private final HospitalPatientTransferLogRepository transferLogRepository;

    public HospitalController(
            HealthcareFacilityRepository facilityRepository,
            HospitalStaffRepository staffRepository,
            HospitalPatientAccessRepository patientAccessRepository,
            HospitalAppointmentRepository appointmentRepository,
            HospitalMedicationPlanRepository medicationPlanRepository,
            HospitalDietPlanRepository dietPlanRepository,
            HospitalPatientMessageRepository messageRepository,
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
            NotificationService notificationService,
            HospitalTransferRequestRepository transferRequestRepository,
            HospitalPatientTransferLogRepository transferLogRepository
    ) {
        this.facilityRepository = facilityRepository;
        this.staffRepository = staffRepository;
        this.patientAccessRepository = patientAccessRepository;
        this.appointmentRepository = appointmentRepository;
        this.medicationPlanRepository = medicationPlanRepository;
        this.dietPlanRepository = dietPlanRepository;
        this.messageRepository = messageRepository;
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
        this.notificationService = notificationService;
        this.transferRequestRepository = transferRequestRepository;
        this.transferLogRepository = transferLogRepository;
    }

    @PostMapping("/register")
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    public Map<String, Object> registerHospital(@RequestBody Map<String, Object> body) {
        String hospitalName = str(body.get("hospitalName"));
        String registrationNumber = str(body.get("registrationNumber"));
        String contactPersonName = str(body.get("contactPersonName")) != null ? str(body.get("contactPersonName")) : str(body.get("fullName"));
        String email = str(body.get("email"));
        String phone = str(body.get("phone"));
        String location = str(body.get("location")) != null ? str(body.get("location")) : str(body.get("address"));
        String city = str(body.get("city"));
        String state = str(body.get("state"));
        String username = str(body.get("username"));
        String password = str(body.get("password"));
        String confirmPassword = str(body.get("confirmPassword"));
        String registrationCertificateUrl = str(body.get("registrationCertificateUrl")) != null ? str(body.get("registrationCertificateUrl")) : str(body.get("registrationCertificate"));
        String verificationDocumentsUrl = str(body.get("verificationDocumentsUrl")) != null ? str(body.get("verificationDocumentsUrl")) : str(body.get("verificationDocuments"));
        String specialties = str(body.get("specialties"));

        // Mandatory field validations
        if (hospitalName == null || hospitalName.length() < 2) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Hospital name is required.");
        }
        if (registrationNumber == null || registrationNumber.isBlank()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Hospital registration number is required.");
        }
        if (contactPersonName == null || contactPersonName.length() < 2) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Contact person name is required.");
        }
        if (email == null || !email.matches("^[\\w.-]+@[\\w.-]+\\.[a-zA-Z]{2,}$")) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Valid official hospital email address is required.");
        }
        String cleanPhone = phone != null ? phone.replaceAll("\\D", "") : "";
        if (cleanPhone.length() < 10) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Contact phone number must have at least 10 digits.");
        }
        if (location == null || location.isBlank()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Hospital address is required.");
        }
        if (city == null || city.isBlank()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "City is required.");
        }
        if (state == null || state.isBlank()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "State is required.");
        }
        String loginUsername = username != null && !username.isBlank() ? username.trim().toLowerCase() : email.trim().toLowerCase();
        if (loginUsername.length() < 3) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Username must be at least 3 characters.");
        }
        if (password == null || password.length() < 6) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Password must be at least 6 characters.");
        }
        if (confirmPassword != null && !password.equals(confirmPassword)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Password and confirm password do not match.");
        }
        if (registrationCertificateUrl == null || registrationCertificateUrl.isBlank()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Hospital registration certificate upload is required.");
        }

        // Check uniqueness of username and email
        if (userRepository.findByEmailIgnoreCase(loginUsername).isPresent()) {
            throw new ApiException(HttpStatus.CONFLICT, "An account with this username already exists.");
        }
        String normalizedEmail = email.trim().toLowerCase();
        if (!loginUsername.equals(normalizedEmail) && userRepository.findByEmailIgnoreCase(normalizedEmail).isPresent()) {
            throw new ApiException(HttpStatus.CONFLICT, "An account with this official email already exists.");
        }

        // Check single hospital account rule: registration number uniqueness
        boolean existsReg = facilityRepository.findAll().stream()
                .anyMatch(f -> registrationNumber.equalsIgnoreCase(f.getRegistrationNumber()));
        if (existsReg) {
            throw new ApiException(HttpStatus.CONFLICT, "A hospital with registration number '" + registrationNumber + "' is already registered.");
        }

        User user = new User();
        user.setEmail(loginUsername);
        user.setPassword(passwordEncoder.encode(password));
        user.setRole("HOSPITAL_ADMIN");
        user.setStatus("ACTIVE");
        user.setMustChangePassword(false);
        user = userRepository.save(user);

        Profile profile = new Profile();
        profile.setUserId(user.getId());
        profile.setFullName(contactPersonName);
        profile.setPhone(phone);
        profile.setLifeSituation("HOSPITAL");
        profile.setHeadline("Hospital Administrator @ " + hospitalName);
        profile.setSkills("Hospital Administration, Clinical Governance, Maternal Care");
        profile.setConsentAccepted(true);
        profile.setConsentDate(Instant.now());
        profile.setReadinessScore(100);
        profile = profileRepository.save(profile);

        HealthcareFacility facility = new HealthcareFacility();
        facility.setOwnerUserId(user.getId());
        facility.setName(hospitalName);
        facility.setFacilityType(strOrDefault(body.get("facilityType"), "HOSPITAL"));
        facility.setRegistrationNumber(registrationNumber);
        facility.setContactPersonName(contactPersonName);
        facility.setEmail(normalizedEmail);
        facility.setPhone(phone);
        facility.setEmergencyPhone(str(body.get("emergencyPhone")));
        facility.setLocation(location);
        facility.setCity(city);
        facility.setState(state);
        facility.setSpecialties(specialties != null ? specialties : "Obstetrics, Gynecology, Maternity & NICU");
        facility.setRegistrationCertificateUrl(registrationCertificateUrl);
        facility.setVerificationDocumentsUrl(verificationDocumentsUrl);
        facility.setVerificationStatus("PENDING");
        facility.setIsVerified(false);
        facility.setIsActive(true);
        facility = facilityRepository.save(facility);

        HospitalStaff staff = new HospitalStaff();
        staff.setHospitalId(facility.getId());
        staff.setUserId(user.getId());
        staff.setStaffRole("HOSPITAL_ADMIN");
        staff.setFullName(contactPersonName);
        staff.setDepartment("Administration");
        staff.setLicenseNumber(registrationNumber);
        staff.setIsActive(true);
        staff = staffRepository.save(staff);

        auditService.log(user.getId(), "HOSPITAL_SIGNUP_SUBMITTED", "Hospital registration submitted: " + hospitalName + " (" + registrationNumber + ") - PENDING Admin verification");

        String token = jwtService.generateToken(user.getId(), user.getEmail(), user.getRole(), user.getStatus());
        return Map.of(
                "message", "Your hospital registration has been submitted successfully. Your account is awaiting Admin verification.",
                "token", token,
                "user", ResponseMapper.userWithProfile(user, profile),
                "hospital", facility,
                "staff", staff
        );
    }

    @GetMapping({"/profile", "/verification-status"})
    public Map<String, Object> getHospitalProfile() {
        HospitalContext ctx = requireHospitalContext(false);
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
        long authorizedPatients = patientAccessRepository.countByHospitalIdAndConsentStatus(ctx.facility().getId(), "GRANTED");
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

    @GetMapping("/patients")
    public Map<String, Object> listAuthorizedPatients(
            @RequestParam(required = false) String search,
            @RequestParam(required = false) String trimester
    ) {
        HospitalContext ctx = requireHospitalContext();
        List<HospitalPatientAccess> grants = patientAccessRepository
                .findByHospitalIdAndConsentStatusOrderByGrantedAtDesc(ctx.facility().getId(), "GRANTED");

        String q = search != null ? search.trim().toLowerCase() : null;
        String triFilter = trimester != null && !trimester.isBlank() ? trimester.trim().toLowerCase() : null;

        List<Map<String, Object>> patients = new ArrayList<>();
        for (HospitalPatientAccess grant : grants) {
            User patientUser = userRepository.findById(grant.getPatientUserId()).orElse(null);
            if (patientUser == null) continue;
            Profile profile = profileRepository.findByUserId(patientUser.getId()).orElse(null);
            MaternalPatient maternal = maternalPatientRepository.findByUserId(patientUser.getId()).orElse(null);

            String fullName = maternal != null && maternal.getPatientName() != null
                    ? maternal.getPatientName()
                    : (profile != null && profile.getFullName() != null ? profile.getFullName() : patientUser.getEmail());
            String phone = profile != null ? profile.getPhone() : null;
            String patientTrimester = Boolean.TRUE.equals(grant.getSharePregnancyTimeline()) && maternal != null
                    ? maternal.getTrimester()
                    : null;

            if (triFilter != null && !"all".equals(triFilter)) {
                if (patientTrimester == null || !patientTrimester.toLowerCase().contains(triFilter)) {
                    continue;
                }
            }

            if (q != null && !q.isEmpty()) {
                String haystack = (fullName + " " + patientUser.getEmail() + " " + (phone != null ? phone : "")
                        + " " + (maternal != null && maternal.getBloodGroup() != null ? maternal.getBloodGroup() : ""))
                        .toLowerCase();
                if (!haystack.contains(q)) {
                    continue;
                }
            }

            Map<String, Object> row = new LinkedHashMap<>();
            row.put("patientUserId", patientUser.getId());
            row.put("patientRecordId", maternal != null ? maternal.getId() : null);
            row.put("fullName", fullName);
            row.put("email", patientUser.getEmail());
            row.put("phone", phone);
            row.put("accessSource", grant.getAccessSource());
            row.put("consentStatus", grant.getConsentStatus());
            row.put("shareMedicalRecords", grant.getShareMedicalRecords());
            row.put("sharePregnancyTimeline", grant.getSharePregnancyTimeline());
            row.put("grantedAt", grant.getGrantedAt());
            row.put("gestationalWeeks", Boolean.TRUE.equals(grant.getSharePregnancyTimeline()) && maternal != null ? maternal.getGestationalWeeks() : null);
            row.put("trimester", patientTrimester);
            row.put("expectedDueDate", Boolean.TRUE.equals(grant.getSharePregnancyTimeline()) && maternal != null ? maternal.getExpectedDueDate() : null);
            row.put("bloodGroup", maternal != null ? maternal.getBloodGroup() : null);
            row.put("adherenceScore", maternal != null ? maternal.getAdherenceScore() : null);
            row.put("scanReportsCount", Boolean.TRUE.equals(grant.getShareMedicalRecords()) && maternal != null
                    ? scanReportRepository.findByPatientIdOrderByGestationalWeekAsc(maternal.getId()).size()
                    : 0);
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
        HospitalPatientAccess grant = patientAccessRepository
                .findByHospitalIdAndPatientUserId(ctx.facility().getId(), patientUserId)
                .filter(g -> "GRANTED".equalsIgnoreCase(g.getConsentStatus()))
                .orElseThrow(() -> new ApiException(HttpStatus.FORBIDDEN, "Patient has not authorized this hospital to access their clinical profile."));

        User patientUser = userRepository.findById(patientUserId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Patient user not found."));
        Profile profile = profileRepository.findByUserId(patientUserId).orElse(null);
        MaternalPatient maternal = maternalPatientRepository.findByUserId(patientUserId).orElse(null);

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

        if (Boolean.TRUE.equals(grant.getSharePregnancyTimeline()) && maternal != null) {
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

        List<ClinicalScanReport> documents = Boolean.TRUE.equals(grant.getShareMedicalRecords()) && maternal != null
                ? scanReportRepository.findByPatientIdOrderByGestationalWeekAsc(maternal.getId())
                : List.of();

        auditService.log(ctx.user().getId(), "HOSPITAL_PATIENT_VIEWED",
                "Hospital " + ctx.facility().getName() + " viewed authorized patient " + patientUserId);

        Map<String, Object> result = new LinkedHashMap<>();
        result.put("access", grant);
        result.put("patient", patientDto);
        result.put("appointmentHistory", appointmentHistory);
        result.put("medicalDocuments", documents);
        result.put("documentsRestricted", !Boolean.TRUE.equals(grant.getShareMedicalRecords()));
        return result;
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
            row.put("phone", s.getPhone());
            row.put("availability", s.getAvailability());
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
        staff.setPhone(str(body.get("phone")));
        staff.setAvailability(strOrDefault(body.get("availability"), "Mon-Sat, 09:00 AM - 05:00 PM"));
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
        staffDto.put("phone", staff.getPhone());
        staffDto.put("availability", staff.getAvailability());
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
        if (body.containsKey("phone")) staff.setPhone(str(body.get("phone")));
        if (body.containsKey("availability")) staff.setAvailability(str(body.get("availability")));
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

    @GetMapping("/doctors/{doctorId}/schedule")
    public Map<String, Object> getDoctorSchedule(@PathVariable String doctorId) {
        HospitalContext ctx = requireHospitalContext();
        return hospitalAppointmentService.getDoctorSchedule(ctx.facility().getId(), doctorId);
    }

    @PutMapping("/doctors/{doctorId}/schedule")
    public Map<String, Object> updateDoctorSchedule(
            @PathVariable String doctorId,
            @RequestBody Map<String, Object> body
    ) {
        HospitalContext ctx = requireHospitalContext();
        requireHospitalAdmin(ctx);
        Map<String, Object> updated = hospitalAppointmentService.updateDoctorSchedule(ctx.facility().getId(), doctorId, body);
        return Map.of("message", "Doctor schedule updated successfully.", "schedule", updated);
    }

    @PostMapping("/doctors/{doctorId}/leave")
    public Map<String, Object> addDoctorLeave(
            @PathVariable String doctorId,
            @RequestBody Map<String, Object> body
    ) {
        HospitalContext ctx = requireHospitalContext();
        requireHospitalAdmin(ctx);
        String date = str(body.get("date"));
        if (date == null || date.isBlank()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Leave date is required.");
        }
        boolean isEmergency = Boolean.TRUE.equals(body.get("isEmergency"));
        String reason = str(body.get("reason"));
        Map<String, Object> updated = hospitalAppointmentService.addDoctorLeave(ctx.facility().getId(), doctorId, date, isEmergency, reason);
        return Map.of("message", "Doctor leave registered successfully.", "schedule", updated);
    }

    @PostMapping("/doctors/{doctorId}/block-slot")
    public Map<String, Object> blockDoctorSlot(
            @PathVariable String doctorId,
            @RequestBody Map<String, Object> body
    ) {
        HospitalContext ctx = requireHospitalContext();
        requireHospitalAdmin(ctx);
        String date = str(body.get("date"));
        String startTime = str(body.get("startTime"));
        String endTime = str(body.get("endTime"));
        String reason = str(body.get("reason"));
        if (date == null || startTime == null || endTime == null) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Date, start time, and end time are required.");
        }
        Map<String, Object> updated = hospitalAppointmentService.blockDoctorSlot(ctx.facility().getId(), doctorId, date, startTime, endTime, reason);
        return Map.of("message", "Doctor slot blocked successfully.", "schedule", updated);
    }

    @GetMapping("/appointments/{id}/audit")
    public Map<String, Object> getAppointmentAudit(@PathVariable String id) {
        HospitalContext ctx = requireHospitalContext();
        List<AppointmentApprovalAudit> audits = hospitalAppointmentService.getAppointmentAudits(ctx.facility().getId(), id);
        return Map.of("appointmentId", id, "audits", audits, "total", audits.size());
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

        patientAccessRepository.findByHospitalIdAndPatientUserId(ctx.facility().getId(), patientUserId)
                .filter(g -> "GRANTED".equalsIgnoreCase(g.getConsentStatus()))
                .orElseThrow(() -> new ApiException(HttpStatus.FORBIDDEN, "Patient has not authorized this hospital."));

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

        final String patientDisplayName = maternalPatientRepository.findByUserId(patientUserId)
                .map(MaternalPatient::getPatientName)
                .orElseGet(() -> profileRepository.findByUserId(patientUserId).map(Profile::getFullName).orElse("Patient"));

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

            notificationService.notifyPatient(
                    pu.getId(),
                    pu.getEmail(),
                    "Prescriptions",
                    "New Prescription: " + savedPlan.getMedicationName(),
                    "Prescribed by " + savedPlan.getPrescribedByName() + " at " + ctx.facility().getName() + ". "
                            + savedPlan.getDosage() + " • " + savedPlan.getFrequency() + " (" + savedPlan.getTimingSlot() + ").",
                    "PRESCRIPTION",
                    savedPlan.getId(),
                    ctx.facility().getId(),
                    ctx.facility().getName()
            );
        });

        notificationService.notifyHospitalCareTeam(
                ctx.facility().getId(),
                "ALL",
                null,
                "Prescriptions",
                "Prescription Issued: " + patientDisplayName,
                savedPlan.getMedicationName() + " (" + savedPlan.getDosage() + ") prescribed by " + savedPlan.getPrescribedByName() + ".",
                "PRESCRIPTION",
                savedPlan.getId(),
                ctx.user().getId(),
                savedPlan.getPrescribedByName()
        );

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

        if (str(body.get("medicationName")) != null) plan.setMedicationName(str(body.get("medicationName")));
        if (str(body.get("dosage")) != null) plan.setDosage(str(body.get("dosage")));
        if (str(body.get("frequency")) != null) plan.setFrequency(str(body.get("frequency")));
        if (str(body.get("timingSlot")) != null) plan.setTimingSlot(str(body.get("timingSlot")).toUpperCase());
        if (body.containsKey("startDate") && str(body.get("startDate")) != null) plan.setStartDate(str(body.get("startDate")));
        if (body.containsKey("endDate")) plan.setEndDate(str(body.get("endDate")));
        if (body.containsKey("instructions")) plan.setInstructions(str(body.get("instructions")));
        if (body.containsKey("prescriptionUrl")) plan.setPrescriptionUrl(str(body.get("prescriptionUrl")));
        if (str(body.get("status")) != null) plan.setStatus(str(body.get("status")).toUpperCase());
        plan = medicationPlanRepository.save(plan);

        String staffName = ctx.staff() != null ? ctx.staff().getFullName() : ctx.facility().getName();
        String notifTitle = "DISCONTINUED".equalsIgnoreCase(plan.getStatus())
                ? "Medication Discontinued: " + plan.getMedicationName()
                : "Medication Plan Updated: " + plan.getMedicationName();
        String notifMsg = "DISCONTINUED".equalsIgnoreCase(plan.getStatus())
                ? "Your doctor (" + staffName + ") has discontinued " + plan.getMedicationName() + "."
                : "Updated dosage: " + plan.getDosage() + " (" + plan.getFrequency() + "). Instructions: " + (plan.getInstructions() != null ? plan.getInstructions() : "Follow schedule");

        notificationService.notifyPatient(
                plan.getPatientUserId(),
                null,
                "Prescriptions",
                notifTitle,
                notifMsg,
                "MEDICATION",
                plan.getId(),
                ctx.facility().getId(),
                staffName
        );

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
            row.put("meals", d.getMealsJson() != null ? jsonUtils.parseList(d.getMealsJson()) : List.of());
            row.put("notes", d.getNotes());
            row.put("status", d.getStatus());
            row.put("createdAt", d.getCreatedAt());
            items.add(row);
        }
        return Map.of("dietPlans", items, "total", items.size());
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

        patientAccessRepository.findByHospitalIdAndPatientUserId(ctx.facility().getId(), patientUserId)
                .filter(g -> "GRANTED".equalsIgnoreCase(g.getConsentStatus()))
                .orElseThrow(() -> new ApiException(HttpStatus.FORBIDDEN, "Patient has not authorized this hospital."));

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
        Object mealsObj = body.get("meals");
        if (mealsObj instanceof List<?> mealsList) {
            plan.setMealsJson(jsonUtils.toJson(mealsList));
        } else {
            plan.setMealsJson("[]");
        }
        plan.setNotes(str(body.get("notes")));
        if (body.containsKey("recommendations")) {
            plan.setRecommendations(str(body.get("recommendations")));
        }
        if (body.containsKey("effectiveDate")) {
            plan.setEffectiveDate(str(body.get("effectiveDate")));
        }
        plan.setStatus("ACTIVE");
        final HospitalDietPlan savedPlan = dietPlanRepository.save(plan);

        // Sync into MaternalPatient.dietPlanJson if patient record exists
        maternalPatientRepository.findByUserId(patientUserId).ifPresent(mat -> {
            Map<String, Object> dietMap = mat.getDietPlanJson() != null
                    ? new LinkedHashMap<>(jsonUtils.parseMap(mat.getDietPlanJson()))
                    : new LinkedHashMap<>();
            dietMap.put("hospitalPlanTitle", savedPlan.getPlanTitle());
            dietMap.put("hydrationTargetMl", savedPlan.getHydrationGoalMl());
            dietMap.put("restrictions", savedPlan.getRestrictions());
            dietMap.put("prescribedBy", savedPlan.getCreatedByName());
            if (mealsObj instanceof List<?> ml && !ml.isEmpty()) {
                dietMap.put("hospitalMeals", ml);
            }
            mat.setDietPlanJson(jsonUtils.toJson(dietMap));
            maternalPatientRepository.save(mat);
        });

        final String dietPatientDisplayName = maternalPatientRepository.findByUserId(patientUserId)
                .map(MaternalPatient::getPatientName)
                .orElseGet(() -> profileRepository.findByUserId(patientUserId).map(Profile::getFullName).orElse("Patient"));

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

            notificationService.notifyPatient(
                    pu.getId(),
                    pu.getEmail(),
                    "Diet Plans",
                    "Diet Plan Updated: " + savedPlan.getPlanTitle(),
                    "Maternal nutrition plan updated by " + ctx.facility().getName() + ". Calorie target: "
                            + savedPlan.getDailyCaloriesTarget() + " kcal, Hydration: " + savedPlan.getHydrationGoalMl() + "ml/day.",
                    "DIET_PLAN",
                    savedPlan.getId(),
                    ctx.facility().getId(),
                    ctx.facility().getName()
            );
        });

        notificationService.notifyHospitalCareTeam(
                ctx.facility().getId(),
                "ALL",
                null,
                "Diet Plans",
                "Diet Plan Assigned: " + dietPatientDisplayName,
                savedPlan.getPlanTitle() + " (" + savedPlan.getTrimesterFocus() + ") assigned by " + savedPlan.getCreatedByName() + ".",
                "DIET_PLAN",
                savedPlan.getId(),
                ctx.user().getId(),
                savedPlan.getCreatedByName()
        );

        auditService.log(ctx.user().getId(), "HOSPITAL_DIET_PLAN_CREATED",
                "Created diet plan " + planTitle + " for patient " + patientUserId);
        return Map.of("message", "Patient diet plan created and synced.", "dietPlan", savedPlan);
    }

    @PutMapping("/diet-plans/{id}")
    @Transactional
    public Map<String, Object> updateDietPlan(
            @PathVariable String id,
            @RequestBody Map<String, Object> body
    ) {
        HospitalContext ctx = requireHospitalContext();
        HospitalDietPlan plan = dietPlanRepository.findByIdAndHospitalId(id, ctx.facility().getId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Diet plan not found."));

        if (str(body.get("planTitle")) != null) plan.setPlanTitle(str(body.get("planTitle")));
        if (str(body.get("trimesterFocus")) != null) plan.setTrimesterFocus(str(body.get("trimesterFocus")));
        if (body.get("hydrationGoalMl") instanceof Number n) plan.setHydrationGoalMl(n.intValue());
        if (body.get("dailyCaloriesTarget") instanceof Number n2) plan.setDailyCaloriesTarget(n2.intValue());
        if (body.containsKey("restrictions")) plan.setRestrictions(str(body.get("restrictions")));
        if (body.containsKey("notes")) plan.setNotes(str(body.get("notes")));
        if (body.containsKey("recommendations")) plan.setRecommendations(str(body.get("recommendations")));
        if (body.containsKey("effectiveDate")) plan.setEffectiveDate(str(body.get("effectiveDate")));
        if (body.get("meals") instanceof List<?> ml) plan.setMealsJson(jsonUtils.toJson(ml));
        if (str(body.get("status")) != null) plan.setStatus(str(body.get("status")).toUpperCase());
        plan = dietPlanRepository.save(plan);

        String staffName = ctx.staff() != null ? ctx.staff().getFullName() : ctx.facility().getName();
        notificationService.notifyPatient(
                plan.getPatientUserId(),
                null,
                "Diet Plans",
                "Diet Plan Updated: " + plan.getPlanTitle(),
                "Your nutrition and diet plan (" + plan.getPlanTitle() + ") has been updated by " + staffName + ".",
                "DIET",
                plan.getId(),
                ctx.facility().getId(),
                staffName
        );

        auditService.log(ctx.user().getId(), "HOSPITAL_DIET_PLAN_UPDATED",
                "Updated diet plan " + plan.getId() + " (" + plan.getStatus() + ")");
        return Map.of("message", "Diet plan updated.", "dietPlan", plan);
    }

    @GetMapping("/transfer-requests")
    public Map<String, Object> listHospitalTransferRequests(@RequestParam(required = false) String status) {
        HospitalContext ctx = requireHospitalContext();
        String hospitalId = ctx.facility().getId();
        List<HospitalTransferRequest> all = transferRequestRepository.findByFromHospitalIdOrToHospitalIdOrderByRequestedAtDesc(hospitalId, hospitalId);

        if (status != null && !status.isBlank() && !"ALL".equalsIgnoreCase(status)) {
            String filter = status.trim().toUpperCase();
            all = all.stream().filter(r -> filter.equalsIgnoreCase(r.getStatus())).toList();
        }

        List<Map<String, Object>> items = new ArrayList<>();
        for (HospitalTransferRequest r : all) {
            Map<String, Object> dto = new LinkedHashMap<>();
            dto.put("id", r.getId());
            dto.put("patientUserId", r.getPatientUserId());
            dto.put("patientName", r.getPatientName());
            dto.put("fromHospitalId", r.getFromHospitalId());
            dto.put("fromHospitalName", r.getFromHospitalName());
            dto.put("toHospitalId", r.getToHospitalId());
            dto.put("toHospitalName", r.getToHospitalName());
            dto.put("transferReason", r.getTransferReason());
            dto.put("medicalRecordConsent", r.getMedicalRecordConsent());
            dto.put("status", r.getStatus());
            dto.put("direction", hospitalId.equals(r.getToHospitalId()) ? "INCOMING" : "OUTGOING");
            dto.put("reviewedByUserId", r.getReviewedByUserId());
            dto.put("reviewedByName", r.getReviewedByName());
            dto.put("rejectionReason", r.getRejectionReason());
            dto.put("requestedAt", r.getRequestedAt());
            dto.put("reviewedAt", r.getReviewedAt());
            dto.put("completedAt", r.getCompletedAt());
            items.add(dto);
        }

        return Map.of("transferRequests", items, "total", items.size());
    }

    @PostMapping("/transfer-requests/{id}/approve")
    @Transactional
    public Map<String, Object> approveHospitalTransferRequest(@PathVariable String id) {
        HospitalContext ctx = requireHospitalContext();
        String currentHospitalId = ctx.facility().getId();

        HospitalTransferRequest req = transferRequestRepository.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Transfer request not found."));

        if (!currentHospitalId.equals(req.getFromHospitalId()) && !currentHospitalId.equals(req.getToHospitalId()) && !"ADMIN".equals(ctx.user().getRole())) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Your hospital is not authorized to review this transfer request.");
        }
        if (!"PENDING".equalsIgnoreCase(req.getStatus())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Only pending transfer requests can be approved. Current status: " + req.getStatus());
        }

        Instant now = Instant.now();
        String reviewerName = ctx.staff() != null ? ctx.staff().getFullName() : ctx.facility().getName();

        req.setStatus("APPROVED");
        req.setReviewedByUserId(ctx.user().getId());
        req.setReviewedByName(reviewerName);
        req.setReviewedAt(now);
        req.setCompletedAt(now);
        final HospitalTransferRequest finalReq = transferRequestRepository.save(req);

        // Update active hospital relationship in MaternalPatient
        maternalPatientRepository.findByUserId(finalReq.getPatientUserId()).ifPresent(mat -> {
            mat.setAssignedHospitalId(finalReq.getToHospitalId());
            mat.setAssignedHospitalName(finalReq.getToHospitalName());
            mat.setHospitalAssignedAt(now);
            mat.setHospitalRegistrationStatus("REGISTERED");
            mat.setHospitalApprovedAt(now);
            mat.setHospitalApprovedByStaffId(ctx.staff() != null ? ctx.staff().getId() : null);
            mat.setHospitalApprovedByName(reviewerName);

            // Update registration JSON
            Map<String, Object> reg = new LinkedHashMap<>();
            reg.put("isRegistered", true);
            reg.put("hospitalId", finalReq.getToHospitalId());
            reg.put("hospitalName", finalReq.getToHospitalName());
            reg.put("transferredAt", now.toString());
            reg.put("transferredFrom", finalReq.getFromHospitalName());
            reg.put("assignedDoctor", mat.getAssignedDoctorName() != null ? mat.getAssignedDoctorName() : "Obstetric Consultant");
            mat.setHospitalRegistrationJson(jsonUtils.toJson(reg));

            maternalPatientRepository.save(mat);
        });

        // Update active hospital relationship in Profile
        profileRepository.findByUserId(finalReq.getPatientUserId()).ifPresent(prof -> {
            prof.setPreferredHospitalId(finalReq.getToHospitalId());
            prof.setPreferredHospitalName(finalReq.getToHospitalName());
            profileRepository.save(prof);
        });

        // Grant access in HospitalPatientAccess for destination hospital
        HospitalPatientAccess access = patientAccessRepository
                .findByHospitalIdAndPatientUserId(finalReq.getToHospitalId(), finalReq.getPatientUserId())
                .orElseGet(HospitalPatientAccess::new);
        access.setHospitalId(finalReq.getToHospitalId());
        access.setPatientUserId(finalReq.getPatientUserId());
        access.setAccessSource("TRANSFER");
        access.setConsentStatus("GRANTED");
        access.setShareMedicalRecords(Boolean.TRUE.equals(finalReq.getMedicalRecordConsent()));
        access.setSharePregnancyTimeline(true);
        patientAccessRepository.save(access);

        // Log audit in hospital_patient_transfer_log
        HospitalPatientTransferLog log = new HospitalPatientTransferLog();
        log.setPatientUserId(finalReq.getPatientUserId());
        log.setPatientName(finalReq.getPatientName());
        log.setFromHospitalId(finalReq.getFromHospitalId());
        log.setFromHospitalName(finalReq.getFromHospitalName());
        log.setToHospitalId(finalReq.getToHospitalId());
        log.setToHospitalName(finalReq.getToHospitalName());
        log.setTransferReason(finalReq.getTransferReason());
        log.setTransferredByUserId(ctx.user().getId());
        transferLogRepository.save(log);

        // Notifications
        notificationService.notifyPatient(
                finalReq.getPatientUserId(),
                null,
                "Follow-ups",
                "Hospital Transfer Approved!",
                "Your care transition to " + finalReq.getToHospitalName() + " has been approved and completed. All medical records remain fully preserved.",
                "TRANSFER_APPROVED",
                finalReq.getId(),
                currentHospitalId,
                reviewerName
        );

        notificationService.notifyHospitalCareTeam(
                finalReq.getFromHospitalId(),
                "ALL",
                null,
                "Follow-ups",
                "Patient Transfer Completed: " + finalReq.getPatientName(),
                "Patient " + finalReq.getPatientName() + " has completed transfer to " + finalReq.getToHospitalName() + ".",
                "TRANSFER_COMPLETED",
                finalReq.getId(),
                ctx.user().getId(),
                reviewerName
        );

        notificationService.notifyHospitalCareTeam(
                finalReq.getToHospitalId(),
                "ALL",
                null,
                "Patient Registrations",
                "Patient Successfully Transferred: " + finalReq.getPatientName(),
                "Patient " + finalReq.getPatientName() + " transferred in from " + finalReq.getFromHospitalName() + " and is now under your facility's active care.",
                "TRANSFER_COMPLETED",
                finalReq.getId(),
                ctx.user().getId(),
                reviewerName
        );

        auditService.log(ctx.user().getId(), "HOSPITAL_TRANSFER_APPROVED",
                "Approved hospital transfer " + finalReq.getId() + " for patient " + finalReq.getPatientName());

        return Map.of("message", "Hospital transfer approved and completed successfully.", "transferRequest", finalReq);
    }

    @PostMapping("/transfer-requests/{id}/reject")
    @Transactional
    public Map<String, Object> rejectHospitalTransferRequest(
            @PathVariable String id,
            @RequestBody(required = false) Map<String, Object> body
    ) {
        HospitalContext ctx = requireHospitalContext();
        String currentHospitalId = ctx.facility().getId();

        HospitalTransferRequest req = transferRequestRepository.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Transfer request not found."));

        if (!currentHospitalId.equals(req.getFromHospitalId()) && !currentHospitalId.equals(req.getToHospitalId()) && !"ADMIN".equals(ctx.user().getRole())) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Your hospital is not authorized to review this transfer request.");
        }
        if (!"PENDING".equalsIgnoreCase(req.getStatus())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Only pending transfer requests can be rejected. Current status: " + req.getStatus());
        }

        String reason = body != null && str(body.get("rejectionReason")) != null
                ? str(body.get("rejectionReason")).trim()
                : "Transfer could not be accommodated at this time.";

        Instant now = Instant.now();
        String reviewerName = ctx.staff() != null ? ctx.staff().getFullName() : ctx.facility().getName();

        req.setStatus("REJECTED");
        req.setRejectionReason(reason);
        req.setReviewedByUserId(ctx.user().getId());
        req.setReviewedByName(reviewerName);
        req.setReviewedAt(now);
        req = transferRequestRepository.save(req);

        // Retain original hospital!
        notificationService.notifyPatient(
                req.getPatientUserId(),
                null,
                "Follow-ups",
                "Hospital Transfer Request Declined",
                "Your request to transfer to " + req.getToHospitalName() + " was declined. Reason: " + reason + ". Your active care remains with " + req.getFromHospitalName() + ".",
                "TRANSFER_REJECTED",
                req.getId(),
                currentHospitalId,
                reviewerName
        );

        auditService.log(ctx.user().getId(), "HOSPITAL_TRANSFER_REJECTED",
                "Rejected transfer request " + req.getId() + ": " + reason);

        return Map.of("message", "Transfer request rejected. Original hospital registration is retained.", "transferRequest", req);
    }

    @GetMapping("/messages/threads")
    public Map<String, Object> listMessageThreads() {
        HospitalContext ctx = requireHospitalContext();
        List<HospitalPatientAccess> grants = patientAccessRepository
                .findByHospitalIdAndConsentStatusOrderByGrantedAtDesc(ctx.facility().getId(), "GRANTED");

        List<Map<String, Object>> threads = new ArrayList<>();
        for (HospitalPatientAccess grant : grants) {
            User pu = userRepository.findById(grant.getPatientUserId()).orElse(null);
            if (pu == null) continue;
            Profile prof = profileRepository.findByUserId(pu.getId()).orElse(null);
            MaternalPatient mat = maternalPatientRepository.findByUserId(pu.getId()).orElse(null);
            String patientName = mat != null && mat.getPatientName() != null
                    ? mat.getPatientName()
                    : (prof != null && prof.getFullName() != null ? prof.getFullName() : pu.getEmail());

            List<HospitalPatientMessage> msgs = messageRepository
                    .findByHospitalIdAndPatientUserIdOrderByCreatedAtAsc(ctx.facility().getId(), pu.getId());
            HospitalPatientMessage last = msgs.isEmpty() ? null : msgs.get(msgs.size() - 1);
            long unread = messageRepository.countByHospitalIdAndPatientUserIdAndIsReadByHospitalFalse(
                    ctx.facility().getId(), pu.getId());

            Map<String, Object> thread = new LinkedHashMap<>();
            thread.put("patientUserId", pu.getId());
            thread.put("patientName", patientName);
            thread.put("patientEmail", pu.getEmail());
            thread.put("trimester", mat != null ? mat.getTrimester() : null);
            thread.put("unreadCount", unread);
            thread.put("lastMessage", last != null ? last.getMessageText() : null);
            thread.put("lastMessageAt", last != null ? last.getCreatedAt() : null);
            threads.add(thread);
        }
        return Map.of("threads", threads);
    }

    @GetMapping("/messages/{patientUserId}")
    @Transactional
    public Map<String, Object> getMessageThread(@PathVariable String patientUserId) {
        HospitalContext ctx = requireHospitalContext();
        patientAccessRepository.findByHospitalIdAndPatientUserId(ctx.facility().getId(), patientUserId)
                .filter(g -> "GRANTED".equalsIgnoreCase(g.getConsentStatus()))
                .orElseThrow(() -> new ApiException(HttpStatus.FORBIDDEN, "Patient has not authorized this hospital."));

        List<HospitalPatientMessage> messages = messageRepository
                .findByHospitalIdAndPatientUserIdOrderByCreatedAtAsc(ctx.facility().getId(), patientUserId);
        for (HospitalPatientMessage m : messages) {
            if (!Boolean.TRUE.equals(m.getIsReadByHospital())) {
                m.setIsReadByHospital(true);
                messageRepository.save(m);
            }
        }
        return Map.of("messages", messages);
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
        if (text == null) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "messageText is required.");
        }
        patientAccessRepository.findByHospitalIdAndPatientUserId(ctx.facility().getId(), patientUserId)
                .filter(g -> "GRANTED".equalsIgnoreCase(g.getConsentStatus()))
                .orElseThrow(() -> new ApiException(HttpStatus.FORBIDDEN, "Patient has not authorized this hospital."));

        String senderName = ctx.staff() != null
                ? ctx.staff().getFullName() + " (" + ctx.staff().getStaffRole() + ")"
                : ctx.facility().getName();

        HospitalPatientMessage msg = new HospitalPatientMessage();
        msg.setHospitalId(ctx.facility().getId());
        msg.setPatientUserId(patientUserId);
        msg.setSenderUserId(ctx.user().getId());
        msg.setSenderType("HOSPITAL");
        msg.setSenderName(senderName);
        msg.setMessageText(text);
        msg.setIsReadByHospital(true);
        msg.setIsReadByPatient(false);
        final HospitalPatientMessage savedMsg = messageRepository.save(msg);

        userRepository.findById(patientUserId).ifPresent(pu -> {
            HealthNotification notif = new HealthNotification();
            notif.setUserId(pu.getId());
            notif.setUserEmail(pu.getEmail().toLowerCase());
            notif.setType("MESSAGE");
            notif.setTitle("Message from " + ctx.facility().getName());
            notif.setMessage(text.length() > 140 ? text.substring(0, 140) + "..." : text);
            notif.setScheduledTime("Now");
            healthNotificationRepository.save(notif);

            notificationService.notifyPatient(
                    pu.getId(),
                    pu.getEmail(),
                    "Hospital Messages",
                    "New Message from " + ctx.facility().getName(),
                    (text.length() > 140 ? text.substring(0, 140) + "..." : text),
                    "MESSAGE",
                    savedMsg.getId(),
                    ctx.facility().getId(),
                    ctx.facility().getName()
            );
        });

        auditService.log(ctx.user().getId(), "HOSPITAL_MESSAGE_SENT",
                "Sent clinical message to patient " + patientUserId);
        return Map.of("message", "Message sent.", "item", savedMsg);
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

        patientAccessRepository.findByHospitalIdAndPatientUserId(ctx.facility().getId(), patientUserId)
                .filter(g -> "GRANTED".equalsIgnoreCase(g.getConsentStatus()) && Boolean.TRUE.equals(g.getShareMedicalRecords()))
                .orElseThrow(() -> new ApiException(HttpStatus.FORBIDDEN, "Patient has not authorized medical record access."));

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
        final String recordPatientDisplayName = maternalPatientRepository.findByUserId(patientUserId)
                .map(MaternalPatient::getPatientName)
                .orElseGet(() -> profileRepository.findByUserId(patientUserId).map(Profile::getFullName).orElse("Patient"));

        userRepository.findById(patientUserId).ifPresent(pu -> {
            HealthNotification notif = new HealthNotification();
            notif.setUserId(pu.getId());
            notif.setUserEmail(pu.getEmail().toLowerCase());
            notif.setType("MEDICAL_RECORD");
            notif.setTitle("New Clinical Note: " + savedNote.getTitle());
            notif.setMessage("Recorded by " + savedNote.getAuthorName() + " at " + ctx.facility().getName() + ".");
            notif.setScheduledTime(savedNote.getRecordedDate());
            healthNotificationRepository.save(notif);

            notificationService.notifyPatient(
                    pu.getId(),
                    pu.getEmail(),
                    "Medical Reports",
                    "New Clinical Record: " + savedNote.getTitle(),
                    "Recorded by " + savedNote.getAuthorName() + " at " + ctx.facility().getName() + ".",
                    "REPORT",
                    savedNote.getId(),
                    ctx.facility().getId(),
                    ctx.facility().getName()
            );
        });

        notificationService.notifyHospitalCareTeam(
                ctx.facility().getId(),
                "ALL",
                null,
                "Medical Reports",
                "Clinical Note Recorded: " + recordPatientDisplayName,
                savedNote.getTitle() + " recorded by " + savedNote.getAuthorName() + ".",
                "REPORT",
                savedNote.getId(),
                ctx.user().getId(),
                savedNote.getAuthorName()
        );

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
    public Map<String, Object> getHospitalNotifications(@RequestParam(required = false) String category) {
        HospitalContext ctx = requireHospitalContext();
        String userId = ctx.user().getId();
        String staffRole = ctx.staff() != null ? ctx.staff().getStaffRole() : ctx.user().getRole();

        List<Notification> items = notificationService.getHospitalNotifications(userId, category);

        // Auto-seed/backfill if 0 notifications exist yet
        if (items.isEmpty() && (category == null || category.isBlank() || "ALL".equalsIgnoreCase(category))) {
            backfillHospitalNotificationsIfEmpty(ctx);
            items = notificationService.getHospitalNotifications(userId, category);
        }

        long unreadCount = notificationService.getHospitalUnreadCount(userId);

        List<String> categories = List.of(
                "All",
                "Patient Registrations",
                "Appointments",
                "Patient Messages",
                "Prescriptions",
                "Diet Plans",
                "Medical Reports",
                "Follow-ups"
        );

        List<Map<String, Object>> responseList = new ArrayList<>();
        for (Notification n : items) {
            Map<String, Object> map = new LinkedHashMap<>();
            map.put("id", n.getId());
            map.put("title", n.getTitle());
            map.put("message", n.getMessage());
            map.put("category", n.getCategory());
            map.put("type", n.getType());
            map.put("referenceId", n.getReferenceId());
            map.put("senderName", n.getSenderName());
            map.put("isRead", n.getIsRead());
            map.put("createdAt", n.getCreatedAt());
            map.put("targetTab", resolveTargetTab(n.getCategory(), n.getType()));
            responseList.add(map);
        }

        return Map.of(
                "notifications", responseList,
                "unreadCount", unreadCount,
                "total", responseList.size(),
                "categories", categories,
                "hospitalId", ctx.facility().getId(),
                "hospitalName", ctx.facility().getName(),
                "staffRole", staffRole
        );
    }

    @PatchMapping("/notifications/{id}/read")
    public Map<String, Object> markHospitalNotificationRead(@PathVariable String id) {
        HospitalContext ctx = requireHospitalContext();
        notificationService.markRead(id, ctx.user().getId());
        return Map.of("message", "Hospital notification marked as read.", "id", id);
    }

    @PatchMapping("/notifications/read-all")
    public Map<String, Object> markAllHospitalNotificationsRead() {
        HospitalContext ctx = requireHospitalContext();
        notificationService.markAllHospitalRead(ctx.user().getId());
        return Map.of("message", "All hospital notifications marked as read.");
    }

    @DeleteMapping("/notifications/{id}")
    public Map<String, Object> deleteHospitalNotification(@PathVariable String id) {
        HospitalContext ctx = requireHospitalContext();
        notificationService.deleteNotification(id, ctx.user().getId());
        return Map.of("message", "Hospital notification deleted.", "id", id);
    }

    @DeleteMapping("/notifications/clear")
    public Map<String, Object> clearHospitalNotifications() {
        HospitalContext ctx = requireHospitalContext();
        notificationService.clearAllHospitalNotifications(ctx.user().getId());
        return Map.of("message", "All hospital notifications cleared.");
    }

    @PostMapping("/appointments/{id}/remind")
    public Map<String, Object> sendAppointmentReminder(@PathVariable String id) {
        HospitalContext ctx = requireHospitalContext();
        HospitalAppointment appt = appointmentRepository.findByIdAndHospitalId(id, ctx.facility().getId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Appointment not found."));

        User patientUser = userRepository.findById(appt.getPatientUserId()).orElse(null);
        String patientName = "Patient";
        if (patientUser != null) {
            Profile prof = profileRepository.findByUserId(patientUser.getId()).orElse(null);
            if (prof != null && prof.getFullName() != null) {
                patientName = prof.getFullName();
            } else {
                patientName = patientUser.getEmail();
            }

            notificationService.notifyPatient(
                    patientUser.getId(),
                    patientUser.getEmail(),
                    "Appointments",
                    "Upcoming Appointment Reminder: " + ctx.facility().getName(),
                    "Reminder: Your visit is scheduled for " + appt.getAppointmentDate() + " at " + appt.getAppointmentTime()
                            + (appt.getDoctorName() != null ? " with " + appt.getDoctorName() : "") + ".",
                    "APPOINTMENT",
                    appt.getId(),
                    ctx.facility().getId(),
                    ctx.facility().getName()
            );
        }

        notificationService.notifyHospitalCareTeam(
                ctx.facility().getId(),
                "DOCTOR",
                appt.getDoctorStaffId(),
                "Appointments",
                "Appointment Reminder Dispatched: " + patientName,
                "Patient visit reminder for " + appt.getAppointmentDate() + " at " + appt.getAppointmentTime() + ".",
                "APPOINTMENT",
                appt.getId(),
                ctx.user().getId(),
                ctx.facility().getName()
        );

        auditService.log(ctx.user().getId(), "HOSPITAL_APPOINTMENT_REMINDER_SENT",
                "Sent appointment reminder for appointment " + id);
        return Map.of("message", "Appointment reminder sent successfully.", "appointmentId", id);
    }

    @PostMapping("/patients")
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    public Map<String, Object> registerPatientDirectly(@RequestBody Map<String, Object> body) {
        HospitalContext ctx = requireHospitalContext();
        String email = str(body.get("email"));
        String fullName = str(body.get("fullName"));
        if (email == null || !email.contains("@")) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Valid patient email is required.");
        }
        String normalizedEmail = email.toLowerCase();
        User patientUser = userRepository.findByEmailIgnoreCase(normalizedEmail).orElseGet(() -> {
            User u = new User();
            u.setEmail(normalizedEmail);
            u.setPassword(passwordEncoder.encode(UUID.randomUUID().toString()));
            u.setRole("RETURNER");
            u.setStatus("ACTIVE");
            return userRepository.save(u);
        });

        Profile profile = profileRepository.findByUserId(patientUser.getId()).orElseGet(() -> {
            Profile p = new Profile();
            p.setUserId(patientUser.getId());
            p.setFullName(fullName != null ? fullName : "Expectant Mother");
            p.setLifeSituation("PREGNANT");
            return profileRepository.save(p);
        });

        HospitalPatientAccess access = patientAccessRepository
                .findByHospitalIdAndPatientUserId(ctx.facility().getId(), patientUser.getId())
                .orElseGet(() -> {
                    HospitalPatientAccess a = new HospitalPatientAccess();
                    a.setHospitalId(ctx.facility().getId());
                    a.setPatientUserId(patientUser.getId());
                    return a;
                });
        access.setConsentStatus("GRANTED");
        access.setShareMedicalRecords(true);
        access.setSharePregnancyTimeline(true);
        access.setAccessSource("HOSPITAL_ONBOARDED");
        access.setGrantedAt(Instant.now());
        patientAccessRepository.save(access);

        notificationService.notifyHospitalCareTeam(
                ctx.facility().getId(),
                "ALL",
                str(body.get("doctorStaffId")),
                "Patient Registrations",
                "New Patient Registration: " + profile.getFullName(),
                "Patient registered directly by " + (ctx.staff() != null ? ctx.staff().getFullName() : ctx.facility().getName()) + ".",
                "PATIENT_REGISTRATION",
                patientUser.getId(),
                ctx.user().getId(),
                ctx.facility().getName()
        );

        notificationService.notifyPatient(
                patientUser.getId(),
                normalizedEmail,
                "Patient Registrations",
                "Registered at " + ctx.facility().getName(),
                "You have been registered as an authorized maternal patient at " + ctx.facility().getName() + ".",
                "PATIENT_REGISTRATION",
                patientUser.getId(),
                ctx.facility().getId(),
                ctx.facility().getName()
        );

        return Map.of("message", "Patient registered successfully.", "patientUserId", patientUser.getId());
    }

    private void backfillHospitalNotificationsIfEmpty(HospitalContext ctx) {
        String hospitalId = ctx.facility().getId();
        String userId = ctx.user().getId();

        for (HospitalAppointment a : appointmentRepository.findByHospitalIdAndStatusInOrderByAppointmentDateAscAppointmentTimeAsc(
                hospitalId, List.of("REQUESTED", "PENDING", "RESCHEDULE_REQUESTED", "CONFIRMED"))) {
            User pu = userRepository.findById(a.getPatientUserId()).orElse(null);
            Profile prof = pu != null ? profileRepository.findByUserId(pu.getId()).orElse(null) : null;
            String pName = prof != null && prof.getFullName() != null ? prof.getFullName() : "Patient";
            notificationService.createNotification(
                    userId,
                    "HOSPITAL",
                    "Appointments",
                    "Appointment " + a.getStatus() + ": " + pName,
                    (a.getPurpose() != null ? a.getPurpose() : "Antenatal Visit") + " on " + a.getAppointmentDate() + " at " + a.getAppointmentTime() + ".",
                    "APPOINTMENT",
                    a.getId(),
                    a.getPatientUserId(),
                    pName,
                    ctx.staff() != null ? ctx.staff().getStaffRole() : "HOSPITAL_ADMIN"
            );
        }

        for (HospitalPatientMessage m : messageRepository.findByHospitalIdOrderByCreatedAtDesc(hospitalId)) {
            if ("PATIENT".equalsIgnoreCase(m.getSenderType())) {
                notificationService.createNotification(
                        userId,
                        "HOSPITAL",
                        "Patient Messages",
                        "Patient Message from " + m.getSenderName(),
                        m.getMessageText(),
                        "MESSAGE",
                        m.getId(),
                        m.getPatientUserId(),
                        m.getSenderName(),
                        ctx.staff() != null ? ctx.staff().getStaffRole() : "HOSPITAL_ADMIN"
                );
            }
        }

        for (HospitalPatientAccess g : patientAccessRepository.findByHospitalIdAndConsentStatusOrderByGrantedAtDesc(hospitalId, "GRANTED")) {
            User pu = userRepository.findById(g.getPatientUserId()).orElse(null);
            Profile prof = pu != null ? profileRepository.findByUserId(pu.getId()).orElse(null) : null;
            String pName = prof != null && prof.getFullName() != null ? prof.getFullName() : "Patient";
            notificationService.createNotification(
                    userId,
                    "HOSPITAL",
                    "Patient Registrations",
                    "Patient Registration: " + pName,
                    "Patient registered and authorized access via " + g.getAccessSource().replace("_", " ") + ".",
                    "PATIENT_REGISTRATION",
                    g.getId(),
                    g.getPatientUserId(),
                    pName,
                    ctx.staff() != null ? ctx.staff().getStaffRole() : "HOSPITAL_ADMIN"
            );
        }
    }

    private String resolveTargetTab(String category, String type) {
        if ("Appointments".equalsIgnoreCase(category) || "APPOINTMENT".equalsIgnoreCase(type)) {
            return "hospital-appointments";
        }
        if ("Patient Messages".equalsIgnoreCase(category) || "MESSAGE".equalsIgnoreCase(type)) {
            return "hospital-communication";
        }
        if ("Patient Registrations".equalsIgnoreCase(category) || "PATIENT_REGISTRATION".equalsIgnoreCase(type)) {
            return "hospital-patients";
        }
        if ("Prescriptions".equalsIgnoreCase(category) || "PRESCRIPTION".equalsIgnoreCase(type)) {
            return "hospital-medications";
        }
        if ("Diet Plans".equalsIgnoreCase(category) || "DIET_PLAN".equalsIgnoreCase(type)) {
            return "hospital-diet";
        }
        if ("Medical Reports".equalsIgnoreCase(category) || "REPORT".equalsIgnoreCase(type)) {
            return "hospital-records";
        }
        return "hospital-notifications";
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
        return requireHospitalContext(true);
    }

    private HospitalContext requireHospitalContext(boolean requireVerified) {
        AuthenticatedUser current = SecurityUtils.requireCurrentUser();
        User userRecord = userRepository.findById(current.getId()).orElse(null);
        if (userRecord != null && Boolean.TRUE.equals(userRecord.getMustChangePassword())) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Password change required on first login. Please update your password to access the Hospital Portal.");
        }
        HospitalStaff staff = staffRepository.findFirstByUserIdAndIsActiveTrue(current.getId()).orElse(null);
        if (staff != null) {
            HealthcareFacility facility = facilityRepository.findById(staff.getHospitalId())
                    .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Assigned hospital facility not found."));

            if (requireVerified && !"ADMIN".equalsIgnoreCase(current.getRole())) {
                if ("REJECTED".equalsIgnoreCase(facility.getVerificationStatus())) {
                    String reason = facility.getRejectionReason() != null ? facility.getRejectionReason() : "Registration requirements were not met.";
                    throw new ApiException(HttpStatus.FORBIDDEN, "Your hospital registration has been rejected. Reason: " + reason);
                }
                if (!"VERIFIED".equalsIgnoreCase(facility.getVerificationStatus()) || !Boolean.TRUE.equals(facility.getIsVerified())) {
                    throw new ApiException(HttpStatus.FORBIDDEN, "Your hospital registration has been submitted successfully. Your account is awaiting Admin verification.");
                }
            }

            return new HospitalContext(current, facility, staff);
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

