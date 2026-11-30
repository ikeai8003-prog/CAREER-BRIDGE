package com.careerbridge.healthcare;

import com.careerbridge.common.JsonUtils;
import com.careerbridge.config.ApiException;
import com.careerbridge.notifications.NotificationService;
import com.careerbridge.profiles.Profile;
import com.careerbridge.profiles.ProfileRepository;
import com.careerbridge.security.AuthenticatedUser;
import com.careerbridge.security.SecurityUtils;
import org.springframework.http.HttpStatus;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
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
@RequestMapping("/api/healthcare")
public class HealthcareController {

    private final MaternalPatientRepository patientRepository;
    private final ClinicalScanReportRepository scanReportRepository;
    private final HealthNotificationRepository healthNotificationRepository;
    private final HealthcareFacilityRepository facilityRepository;
    private final HospitalPatientAccessRepository patientAccessRepository;
    private final HospitalAppointmentRepository appointmentRepository;
    private final HospitalMedicationPlanRepository medicationPlanRepository;
    private final HospitalDietPlanRepository dietPlanRepository;
    private final HospitalPatientMessageRepository messageRepository;
    private final HospitalClinicalNoteRepository clinicalNoteRepository;
    private final HospitalAppointmentService hospitalAppointmentService;
    private final ProfileRepository profileRepository;
    private final NotificationService notificationService;
    private final JsonUtils jsonUtils;
    private final HospitalTransferRequestRepository transferRequestRepository;
    private final HospitalStaffRepository staffRepository;
    private final HospitalPatientTransferLogRepository transferLogRepository;

    public HealthcareController(
            MaternalPatientRepository patientRepository,
            ClinicalScanReportRepository scanReportRepository,
            HealthNotificationRepository healthNotificationRepository,
            HealthcareFacilityRepository facilityRepository,
            HospitalPatientAccessRepository patientAccessRepository,
            HospitalAppointmentRepository appointmentRepository,
            HospitalMedicationPlanRepository medicationPlanRepository,
            HospitalDietPlanRepository dietPlanRepository,
            HospitalPatientMessageRepository messageRepository,
            HospitalClinicalNoteRepository clinicalNoteRepository,
            HospitalAppointmentService hospitalAppointmentService,
            ProfileRepository profileRepository,
            NotificationService notificationService,
            JsonUtils jsonUtils,
            HospitalTransferRequestRepository transferRequestRepository,
            HospitalStaffRepository staffRepository,
            HospitalPatientTransferLogRepository transferLogRepository
    ) {
        this.patientRepository = patientRepository;
        this.scanReportRepository = scanReportRepository;
        this.healthNotificationRepository = healthNotificationRepository;
        this.facilityRepository = facilityRepository;
        this.patientAccessRepository = patientAccessRepository;
        this.appointmentRepository = appointmentRepository;
        this.medicationPlanRepository = medicationPlanRepository;
        this.dietPlanRepository = dietPlanRepository;
        this.messageRepository = messageRepository;
        this.clinicalNoteRepository = clinicalNoteRepository;
        this.hospitalAppointmentService = hospitalAppointmentService;
        this.profileRepository = profileRepository;
        this.notificationService = notificationService;
        this.jsonUtils = jsonUtils;
        this.transferRequestRepository = transferRequestRepository;
        this.staffRepository = staffRepository;
        this.transferLogRepository = transferLogRepository;
    }

    @GetMapping("/hospitals")
    public Map<String, Object> listHospitals(@RequestParam(required = false) String q) {
        List<Map<String, Object>> hospitals = MaternalDefaults.hospitals();
        if (q != null && !q.isBlank()) {
            String term = q.trim().toLowerCase();
            hospitals = hospitals.stream().filter(h ->
                    String.valueOf(h.get("name")).toLowerCase().contains(term)
                            || String.valueOf(h.get("location")).toLowerCase().contains(term)
            ).toList();
        }
        return Map.of("hospitals", hospitals, "total", hospitals.size());
    }

    @GetMapping("/hospitals/{id}")
    public Map<String, Object> getHospital(@PathVariable String id) {
        Map<String, Object> hospital = MaternalDefaults.hospitals().stream()
                .filter(h -> id.equals(h.get("id")))
                .findFirst()
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Hospital not found."));
        return Map.of("hospital", hospital);
    }

    @GetMapping("/facilities")
    public Map<String, Object> listFacilities(
            @RequestParam(required = false) String q,
            @RequestParam(required = false) String city,
            @RequestParam(required = false) String facilityType
    ) {
        List<HealthcareFacility> facilities = facilityRepository.findByIsActiveTrueOrderByRatingDesc().stream().filter(f -> {
            if (!Boolean.TRUE.equals(f.getIsVerified()) || !"VERIFIED".equalsIgnoreCase(f.getVerificationStatus())) return false;
            if (city != null && !city.isBlank() && !"ALL".equalsIgnoreCase(city)
                    && (f.getCity() == null || !f.getCity().equalsIgnoreCase(city.trim()))) return false;
            if (facilityType != null && !facilityType.isBlank() && !"ALL".equalsIgnoreCase(facilityType)
                    && (f.getFacilityType() == null || !f.getFacilityType().equalsIgnoreCase(facilityType.trim()))) return false;
            if (q != null && !q.isBlank()) {
                String term = q.trim().toLowerCase();
                return (f.getName() != null && f.getName().toLowerCase().contains(term))
                        || (f.getLocation() != null && f.getLocation().toLowerCase().contains(term))
                        || (f.getSpecialties() != null && f.getSpecialties().toLowerCase().contains(term));
            }
            return true;
        }).toList();
        return Map.of("facilities", facilities, "total", facilities.size());
    }

    @GetMapping("/facilities/{hospitalId}/doctors")
    public Map<String, Object> listFacilityDoctors(@PathVariable String hospitalId) {
        var doctors = hospitalAppointmentService.listHospitalDoctors(hospitalId);
        return Map.of("doctors", doctors, "total", doctors.size());
    }

    @GetMapping("/facilities/{hospitalId}/slots")
    public AppointmentDtos.SlotAvailabilityResponse getFacilitySlots(
            @PathVariable String hospitalId,
            @RequestParam String date,
            @RequestParam(required = false) String doctorStaffId
    ) {
        AuthenticatedUser current = SecurityUtils.requireCurrentUser();
        return hospitalAppointmentService.getSlotAvailability(hospitalId, date, doctorStaffId, current.getId());
    }

    @PostMapping("/preferred-facility")
    @Transactional
    public Map<String, Object> setPreferredFacility(@RequestBody Map<String, Object> body) {
        AuthenticatedUser current = SecurityUtils.requireCurrentUser();
        String facilityId = str(body.get("facilityId"));
        String facilityName = str(body.get("facilityName"));
        Profile profile = profileRepository.findByUserId(current.getId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Profile not found."));
        profile.setPreferredHospitalId(facilityId);
        profile.setPreferredHospitalName(facilityName);
        profileRepository.save(profile);
        if (facilityId != null) {
            HealthcareFacility fac = facilityRepository.findById(facilityId)
                    .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Selected hospital facility not found."));
            if (!Boolean.TRUE.equals(fac.getIsVerified()) || !"VERIFIED".equalsIgnoreCase(fac.getVerificationStatus())) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "Selected hospital is awaiting Admin verification and cannot be selected.");
            }
            upsertHospitalAccess(facilityId, current.getId(), "PREFERRED_FACILITY", true, true);
        }
        Map<String, Object> pref = new LinkedHashMap<>();
        pref.put("id", profile.getId());
        pref.put("userId", profile.getUserId());
        pref.put("preferredHospitalId", profile.getPreferredHospitalId());
        pref.put("preferredHospitalName", profile.getPreferredHospitalName());
        return Map.of(
                "message", facilityName != null
                        ? "Preferred hospital set to " + facilityName + ". You can update or skip this anytime."
                        : "Hospital preference cleared.",
                "preference", pref
        );
    }

    @GetMapping({"/patient", "/status"})
    @Transactional
    public Map<String, Object> getPatientRecord() {
        AuthenticatedUser current = SecurityUtils.requireCurrentUser();
        MaternalPatient patient = getOrCreatePatient(current);
        List<HealthNotification> notifications = healthNotificationRepository.findByUserEmailOrderByCreatedAtDesc(current.getEmail().toLowerCase());
        long hospitalsCount = facilityRepository.count();
        return Map.of(
                "email", current.getEmail().toLowerCase(),
                "patient", toPatientDto(patient),
                "notifications", notifications,
                "hospitalsCount", hospitalsCount > 0 ? hospitalsCount : MaternalDefaults.hospitals().size()
        );
    }

    @PostMapping("/enroll")
    @Transactional
    public Map<String, Object> enrollPatient(@RequestBody Map<String, Object> body) {
        AuthenticatedUser current = SecurityUtils.requireCurrentUser();
        MaternalPatient patient = getOrCreatePatient(current);

        int weeks = body.get("gestationalWeeks") instanceof Number n ? Math.max(1, Math.min(42, n.intValue())) : 20;
        String trimester = MaternalDefaults.computeTrimester(weeks);
        patient.setIsEnrolled(true);
        patient.setEnrolledAt(Instant.now());
        patient.setGestationalWeeks(weeks);
        patient.setTrimester(trimester);

        if (str(body.get("patientName")) != null) patient.setPatientName(str(body.get("patientName")));
        if (str(body.get("expectedDueDate")) != null) patient.setExpectedDueDate(str(body.get("expectedDueDate")));
        if (str(body.get("bloodGroup")) != null) patient.setBloodGroup(str(body.get("bloodGroup")));
        if (str(body.get("allergies")) != null) patient.setAllergies(str(body.get("allergies")));
        if (str(body.get("medicalHistory")) != null) patient.setMedicalHistory(str(body.get("medicalHistory")));
        if (body.get("emergencyContact") instanceof Map<?, ?> ec) {
            patient.setEmergencyContactJson(jsonUtils.toJson(ec));
        }

        patient.setClinicalVitalsJson(jsonUtils.toJson(MaternalDefaults.initialVitals(true, weeks)));
        patient.setDietPlanJson(jsonUtils.toJson(MaternalDefaults.enrolledDietPlan(trimester)));
        patient.setMedicationScheduleJson(jsonUtils.toJson(MaternalDefaults.defaultMedications()));
        patient.setAdherenceScore(96);
        patientRepository.save(patient);

        HealthNotification notif = new HealthNotification();
        notif.setUserId(current.getId());
        notif.setUserEmail(current.getEmail().toLowerCase());
        notif.setType("MEDICATION");
        notif.setTitle("Maternal Care Plan Activated");
        notif.setMessage("Your " + trimester + " nutrition plan and prenatal medication schedule are now active.");
        notif.setScheduledTime("08:30 AM");
        healthNotificationRepository.save(notif);

        return Map.of("message", "Enrolled in Maternal Healthcare Portal", "patient", toPatientDto(patient));
    }

    @PostMapping({"/hospital-register", "/register-hospital"})
    @Transactional
    public Map<String, Object> registerHospital(@RequestBody Map<String, Object> body) {
        AuthenticatedUser current = SecurityUtils.requireCurrentUser();
        MaternalPatient patient = getOrCreatePatient(current);
        String hospitalId = str(body.get("hospitalId"));
        if (hospitalId == null) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "hospitalId is required.");
        }

        Map<String, Object> hospital = MaternalDefaults.hospitals().stream()
                .filter(h -> hospitalId.equals(h.get("id")))
                .findFirst()
                .orElseGet(() -> facilityRepository.findById(hospitalId).map(f -> {
                    Map<String, Object> map = new LinkedHashMap<>();
                    map.put("id", f.getId());
                    map.put("name", f.getName());
                    map.put("department", f.getSpecialties() != null ? f.getSpecialties() : "Obstetrics & Maternal Care");
                    return map;
                }).orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Hospital not found.")));

        upsertHospitalAccess(hospitalId, current.getId(), "APPOINTMENT", true, true);

        Map<String, Object> reg = new LinkedHashMap<>();
        reg.put("isRegistered", true);
        reg.put("hospitalId", hospitalId);
        reg.put("hospitalName", hospital.get("name"));
        reg.put("hospitalUHID", "CB-MUM-" + Integer.toString(1000 + Math.abs(current.getId().hashCode() % 9000)));
        reg.put("assignedDoctor", str(body.get("assignedDoctor")) != null
                ? str(body.get("assignedDoctor"))
                : "Senior Obstetric Consultant");
        reg.put("department", hospital.get("department"));
        reg.put("registeredAt", Instant.now().toString());
        reg.put("nextAppointment", Map.of(
                "date", str(body.get("appointmentDate")) != null ? str(body.get("appointmentDate")) : "Upcoming Friday",
                "time", str(body.get("appointmentTime")) != null ? str(body.get("appointmentTime")) : "10:30 AM",
                "purpose", str(body.get("purpose")) != null ? str(body.get("purpose")) : "Antenatal Wellness Consultation",
                "room", "OPD Suite #204"
        ));

        patient.setHospitalRegistrationJson(jsonUtils.toJson(reg));
        patientRepository.save(patient);

        HospitalAppointment appt = new HospitalAppointment();
        appt.setHospitalId(hospitalId);
        appt.setPatientUserId(current.getId());
        appt.setDoctorName(String.valueOf(reg.get("assignedDoctor")));
        appt.setAppointmentDate(str(body.get("appointmentDate")) != null ? str(body.get("appointmentDate")) : java.time.LocalDate.now().plusDays(3).toString());
        appt.setAppointmentTime(str(body.get("appointmentTime")) != null ? str(body.get("appointmentTime")) : "10:30 AM");
        appt.setVisitType(str(body.get("visitType")) != null ? str(body.get("visitType")) : "ANTENATAL_CHECKUP");
        appt.setPurpose(str(body.get("purpose")) != null ? str(body.get("purpose")) : "Antenatal Wellness Consultation");
        appt.setStatus("PENDING");
        appt.setRoomNumber("OPD Suite #204");
        appointmentRepository.save(appt);

        HealthNotification notif = new HealthNotification();
        notif.setUserId(current.getId());
        notif.setUserEmail(current.getEmail().toLowerCase());
        notif.setType("APPOINTMENT");
        notif.setTitle("Hospital Registration Confirmed: " + hospital.get("name"));
        notif.setMessage("UHID " + reg.get("hospitalUHID") + " assigned with " + reg.get("assignedDoctor") + ".");
        notif.setScheduledTime("Confirmed");
        healthNotificationRepository.save(notif);

        notificationService.notifyPatient(
                current.getId(),
                current.getEmail(),
                "Patient Registrations",
                "Hospital Registration Confirmed: " + hospital.get("name"),
                "UHID " + reg.get("hospitalUHID") + " assigned with " + reg.get("assignedDoctor") + ".",
                "PATIENT_REGISTRATION",
                patient.getId(),
                hospitalId,
                String.valueOf(hospital.get("name"))
        );
        notificationService.notifyHospitalCareTeam(
                hospitalId,
                "ALL",
                null,
                "Patient Registrations",
                "New Patient Registration: " + patient.getPatientName(),
                "Patient " + patient.getPatientName() + " has registered with " + hospital.get("name") + ". UHID: " + reg.get("hospitalUHID") + ". Assigned Doctor: " + reg.get("assignedDoctor") + ".",
                "PATIENT_REGISTRATION",
                patient.getId(),
                current.getId(),
                patient.getPatientName()
        );

        return Map.of("message", "Registered with maternity hospital", "patient", toPatientDto(patient), "hospital", hospital);
    }

    @GetMapping("/patient/hospital-access")
    public Map<String, Object> listPatientHospitalAccess() {
        AuthenticatedUser current = SecurityUtils.requireCurrentUser();
        List<HospitalPatientAccess> grants = patientAccessRepository.findByPatientUserIdOrderByGrantedAtDesc(current.getId());
        List<Map<String, Object>> items = new ArrayList<>();
        for (HospitalPatientAccess g : grants) {
            Map<String, Object> item = new LinkedHashMap<>();
            item.put("id", g.getId());
            item.put("hospitalId", g.getHospitalId());
            item.put("hospitalName", facilityRepository.findById(g.getHospitalId()).map(HealthcareFacility::getName).orElse("Maternity Facility"));
            item.put("accessSource", g.getAccessSource());
            item.put("consentStatus", g.getConsentStatus());
            item.put("shareMedicalRecords", g.getShareMedicalRecords());
            item.put("sharePregnancyTimeline", g.getSharePregnancyTimeline());
            item.put("grantedAt", g.getGrantedAt());
            item.put("revokedAt", g.getRevokedAt());
            items.add(item);
        }
        return Map.of("accessGrants", items);
    }

    @PostMapping("/patient/hospital-access")
    @Transactional
    public Map<String, Object> updatePatientHospitalAccess(@RequestBody Map<String, Object> body) {
        AuthenticatedUser current = SecurityUtils.requireCurrentUser();
        String hospitalId = str(body.get("hospitalId"));
        if (hospitalId == null || !facilityRepository.existsById(hospitalId)) {
            throw new ApiException(HttpStatus.NOT_FOUND, "Hospital facility not found.");
        }
        String status = str(body.get("consentStatus"));
        boolean revoke = "REVOKED".equalsIgnoreCase(status);
        boolean shareRecords = !(body.get("shareMedicalRecords") instanceof Boolean b) || b;
        boolean shareTimeline = !(body.get("sharePregnancyTimeline") instanceof Boolean b2) || b2;

        HospitalPatientAccess access = patientAccessRepository
                .findByHospitalIdAndPatientUserId(hospitalId, current.getId())
                .orElseGet(HospitalPatientAccess::new);
        access.setHospitalId(hospitalId);
        access.setPatientUserId(current.getId());
        if (access.getAccessSource() == null || access.getAccessSource().isBlank()) {
            access.setAccessSource("EXPLICIT_CONSENT");
        }
        access.setConsentStatus(revoke ? "REVOKED" : "GRANTED");
        access.setShareMedicalRecords(shareRecords);
        access.setSharePregnancyTimeline(shareTimeline);
        if (revoke) {
            access.setRevokedAt(Instant.now());
        } else {
            access.setGrantedAt(Instant.now());
            access.setRevokedAt(null);
        }
        access = patientAccessRepository.save(access);
        return Map.of(
                "message", revoke ? "Hospital access revoked." : "Hospital access granted.",
                "access", access
        );
    }

    @GetMapping("/patient/appointments")
    public Map<String, Object> listPatientAppointments() {
        AuthenticatedUser current = SecurityUtils.requireCurrentUser();
        return Map.of("appointments", hospitalAppointmentService.listPatientAppointments(current.getId()));
    }

    @PostMapping("/patient/appointments")
    @ResponseStatus(HttpStatus.CREATED)
    public Map<String, Object> bookPatientAppointment(@RequestBody Map<String, Object> body) {
        AuthenticatedUser current = SecurityUtils.requireCurrentUser();
        var req = new AppointmentDtos.BookAppointmentRequest(
                str(body.get("hospitalId")),
                str(body.get("doctorStaffId")),
                str(body.get("doctorName")),
                str(body.get("appointmentDate")),
                str(body.get("appointmentTime")),
                str(body.get("visitType")),
                str(body.get("purpose")),
                str(body.get("notes"))
        );
        var appt = hospitalAppointmentService.bookAsPatient(current, req);
        return Map.of(
                "message", "Appointment request submitted to " + appt.hospitalName(),
                "appointmentId", appt.id(),
                "appointment", appt
        );
    }

    @GetMapping("/patient/hospital-medications")
    public Map<String, Object> listPatientHospitalMedications(@RequestParam(required = false) String status) {
        AuthenticatedUser current = SecurityUtils.requireCurrentUser();
        List<HospitalMedicationPlan> plans = (status != null && !status.isBlank() && !"ALL".equalsIgnoreCase(status))
                ? medicationPlanRepository.findByPatientUserIdAndStatusOrderByCreatedAtDesc(current.getId(), status.toUpperCase())
                : medicationPlanRepository.findByPatientUserIdOrderByCreatedAtDesc(current.getId());
        List<Map<String, Object>> items = new ArrayList<>();
        for (HospitalMedicationPlan m : plans) {
            Map<String, Object> item = new LinkedHashMap<>();
            item.put("id", m.getId());
            item.put("hospitalId", m.getHospitalId());
            item.put("hospitalName", facilityRepository.findById(m.getHospitalId()).map(HealthcareFacility::getName).orElse("Maternity Hospital"));
            item.put("prescribedByName", m.getPrescribedByName());
            item.put("prescribedByStaffId", m.getPrescribedByStaffId());
            item.put("prescribedByDoctorId", m.getPrescribedByDoctorId());
            item.put("medicationName", m.getMedicationName());
            item.put("dosage", m.getDosage());
            item.put("frequency", m.getFrequency());
            item.put("timingSlot", m.getTimingSlot());
            item.put("startDate", m.getStartDate());
            item.put("endDate", m.getEndDate());
            item.put("instructions", m.getInstructions());
            item.put("prescriptionUrl", m.getPrescriptionUrl());
            item.put("status", m.getStatus());
            item.put("prescriptionDate", m.getCreatedAt() != null ? m.getCreatedAt().toString() : null);
            item.put("createdAt", m.getCreatedAt());
            item.put("updatedAt", m.getUpdatedAt());
            items.add(item);
        }
        return Map.of("medications", items);
    }

    @GetMapping("/patient/hospital-diet-plans")
    public Map<String, Object> listPatientHospitalDietPlans(@RequestParam(required = false) String status) {
        AuthenticatedUser current = SecurityUtils.requireCurrentUser();
        List<HospitalDietPlan> plans = (status != null && !status.isBlank() && !"ALL".equalsIgnoreCase(status))
                ? dietPlanRepository.findByPatientUserIdAndStatusOrderByCreatedAtDesc(current.getId(), status.toUpperCase())
                : dietPlanRepository.findByPatientUserIdOrderByCreatedAtDesc(current.getId());
        List<Map<String, Object>> items = new ArrayList<>();
        for (HospitalDietPlan d : plans) {
            Map<String, Object> item = new LinkedHashMap<>();
            item.put("id", d.getId());
            item.put("hospitalId", d.getHospitalId());
            item.put("hospitalName", facilityRepository.findById(d.getHospitalId()).map(HealthcareFacility::getName).orElse("Maternity Hospital"));
            item.put("createdByName", d.getCreatedByName());
            item.put("prescribingDoctor", d.getCreatedByName());
            item.put("createdByStaffId", d.getCreatedByStaffId());
            item.put("planTitle", d.getPlanTitle());
            item.put("trimesterFocus", d.getTrimesterFocus());
            item.put("dailyCaloriesTarget", d.getDailyCaloriesTarget());
            item.put("hydrationGoalMl", d.getHydrationGoalMl());
            item.put("restrictions", d.getRestrictions());
            item.put("meals", d.getMealsJson() != null ? jsonUtils.parseList(d.getMealsJson()) : List.of());
            item.put("notes", d.getNotes());
            item.put("dietaryInstructions", d.getNotes());
            item.put("recommendations", d.getRecommendations());
            item.put("effectiveDate", d.getEffectiveDate());
            item.put("status", d.getStatus());
            item.put("lastUpdatedDate", d.getUpdatedAt() != null ? d.getUpdatedAt().toString() : (d.getCreatedAt() != null ? d.getCreatedAt().toString() : null));
            item.put("createdAt", d.getCreatedAt());
            item.put("updatedAt", d.getUpdatedAt());
            items.add(item);
        }
        return Map.of("dietPlans", items);
    }

    @GetMapping("/patient/conversations")
    public Map<String, Object> listPatientConversations() {
        AuthenticatedUser current = SecurityUtils.requireCurrentUser();
        MaternalPatient patient = patientRepository.findByUserId(current.getId()).orElse(null);
        Profile profile = profileRepository.findByUserId(current.getId()).orElse(null);

        String regHospId = patient != null && patient.getAssignedHospitalId() != null
                ? patient.getAssignedHospitalId()
                : (profile != null ? profile.getPreferredHospitalId() : null);

        List<Map<String, Object>> conversations = new ArrayList<>();

        if (regHospId != null && facilityRepository.existsById(regHospId)) {
            HealthcareFacility fac = facilityRepository.findById(regHospId).orElse(null);
            String hospName = fac != null ? fac.getName() : "Registered Maternity Hospital";

            long unreadHosp = messageRepository.countByHospitalIdAndPatientUserIdAndIsReadByPatientFalse(regHospId, current.getId());
            List<HospitalPatientMessage> allMsgs = messageRepository.findByHospitalIdAndPatientUserIdOrderByCreatedAtAsc(regHospId, current.getId());
            HospitalPatientMessage lastMsg = allMsgs.isEmpty() ? null : allMsgs.get(allMsgs.size() - 1);

            Map<String, Object> hospConv = new LinkedHashMap<>();
            hospConv.put("id", "hosp-" + regHospId);
            hospConv.put("type", "HOSPITAL");
            hospConv.put("hospitalId", regHospId);
            hospConv.put("title", hospName);
            hospConv.put("subtitle", "General Care Team & Hospital Desk");
            hospConv.put("unreadCount", unreadHosp);
            hospConv.put("lastMessage", lastMsg != null ? lastMsg.getMessageText() : "Start conversation with your hospital care desk");
            hospConv.put("lastTimestamp", lastMsg != null ? lastMsg.getCreatedAt() : null);
            hospConv.put("recipientUserId", null);
            hospConv.put("recipientName", hospName);
            hospConv.put("recipientType", "HOSPITAL");
            conversations.add(hospConv);

            // Assigned doctor conversation
            String doctorName = patient != null && patient.getAssignedDoctorName() != null
                    ? patient.getAssignedDoctorName()
                    : "Assigned Obstetrician";

            Map<String, Object> docConv = new LinkedHashMap<>();
            docConv.put("id", "doc-" + regHospId);
            docConv.put("type", "DOCTOR");
            docConv.put("hospitalId", regHospId);
            docConv.put("title", doctorName);
            docConv.put("subtitle", "Consultant • " + hospName);
            docConv.put("unreadCount", 0);
            docConv.put("lastMessage", "Direct clinical queries with " + doctorName);
            docConv.put("lastTimestamp", null);
            docConv.put("recipientUserId", null);
            docConv.put("recipientName", doctorName);
            docConv.put("recipientType", "DOCTOR");
            conversations.add(docConv);
        }

        return Map.of("conversations", conversations);
    }

    @GetMapping("/patient/messages")
    @Transactional
    public Map<String, Object> listPatientMessages(
            @RequestParam(required = false) String hospitalId,
            @RequestParam(required = false) String recipientUserId,
            @RequestParam(required = false) String recipientType
    ) {
        AuthenticatedUser current = SecurityUtils.requireCurrentUser();
        MaternalPatient patient = patientRepository.findByUserId(current.getId()).orElse(null);
        Profile profile = profileRepository.findByUserId(current.getId()).orElse(null);

        String activeHospitalId = hospitalId != null && !hospitalId.isBlank()
                ? hospitalId
                : (patient != null && patient.getAssignedHospitalId() != null
                ? patient.getAssignedHospitalId()
                : (profile != null ? profile.getPreferredHospitalId() : null));

        if (activeHospitalId == null) {
            return Map.of("messages", List.of());
        }

        List<HospitalPatientMessage> messages = messageRepository
                .findByHospitalIdAndPatientUserIdOrderByCreatedAtAsc(activeHospitalId, current.getId());

        List<Map<String, Object>> result = new ArrayList<>();
        for (HospitalPatientMessage m : messages) {
            if (!Boolean.TRUE.equals(m.getIsReadByPatient()) && !"PATIENT".equalsIgnoreCase(m.getSenderType())) {
                m.setIsReadByPatient(true);
                m.setStatus("READ");
                m.setReadAt(Instant.now());
                messageRepository.save(m);
            }
            Map<String, Object> dto = new LinkedHashMap<>();
            dto.put("id", m.getId());
            dto.put("hospitalId", m.getHospitalId());
            dto.put("patientUserId", m.getPatientUserId());
            dto.put("senderUserId", m.getSenderUserId());
            dto.put("senderType", m.getSenderType());
            dto.put("senderName", m.getSenderName());
            dto.put("recipientUserId", m.getRecipientUserId());
            dto.put("recipientName", m.getRecipientName());
            dto.put("recipientType", m.getRecipientType());
            dto.put("messageText", m.getMessageText());
            dto.put("attachmentUrl", m.getAttachmentUrl());
            dto.put("attachmentName", m.getAttachmentName());
            dto.put("status", m.getStatus() != null ? m.getStatus() : "DELIVERED");
            dto.put("deliveredAt", m.getDeliveredAt());
            dto.put("readAt", m.getReadAt());
            dto.put("createdAt", m.getCreatedAt());
            result.add(dto);
        }

        return Map.of("messages", result);
    }

    @PostMapping("/patient/messages")
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    public Map<String, Object> sendPatientMessage(@RequestBody Map<String, Object> body) {
        AuthenticatedUser current = SecurityUtils.requireCurrentUser();
        String text = str(body.get("messageText"));
        if (text == null || text.isBlank()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "messageText is required.");
        }

        MaternalPatient patient = patientRepository.findByUserId(current.getId()).orElse(null);
        Profile profile = profileRepository.findByUserId(current.getId()).orElse(null);

        String hospitalId = str(body.get("hospitalId"));
        if (hospitalId == null || hospitalId.isBlank()) {
            hospitalId = patient != null && patient.getAssignedHospitalId() != null
                    ? patient.getAssignedHospitalId()
                    : (profile != null ? profile.getPreferredHospitalId() : null);
        }
        if (hospitalId == null || !facilityRepository.existsById(hospitalId)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Please register with a maternity hospital before messaging.");
        }

        patientAccessRepository.findByHospitalIdAndPatientUserId(hospitalId, current.getId())
                .filter(g -> "GRANTED".equalsIgnoreCase(g.getConsentStatus()))
                .orElseThrow(() -> new ApiException(HttpStatus.FORBIDDEN, "Please grant access or register with this hospital first."));

        String senderName = profileRepository.findByUserId(current.getId())
                .map(Profile::getFullName)
                .filter(n -> n != null && !n.isBlank())
                .orElse(current.getEmail());

        String recipientType = str(body.get("recipientType")) != null ? str(body.get("recipientType")).toUpperCase() : "HOSPITAL";
        String recipientUserId = str(body.get("recipientUserId"));
        String recipientName = str(body.get("recipientName"));

        HospitalPatientMessage msg = new HospitalPatientMessage();
        msg.setHospitalId(hospitalId);
        msg.setPatientUserId(current.getId());
        msg.setSenderUserId(current.getId());
        msg.setSenderType("PATIENT");
        msg.setSenderName(senderName);
        msg.setRecipientUserId(recipientUserId);
        msg.setRecipientName(recipientName);
        msg.setRecipientType(recipientType);
        msg.setMessageText(text.trim());
        msg.setAttachmentUrl(str(body.get("attachmentUrl")));
        msg.setAttachmentName(str(body.get("attachmentName")));
        msg.setStatus("DELIVERED");
        msg.setDeliveredAt(Instant.now());
        msg.setIsReadByPatient(true);
        msg.setIsReadByHospital(false);
        msg = messageRepository.save(msg);

        String targetDoctor = "DOCTOR".equalsIgnoreCase(recipientType) && recipientUserId != null ? recipientUserId : "ALL";
        notificationService.notifyHospitalCareTeam(
                hospitalId,
                targetDoctor,
                null,
                "Patient Messages",
                "New Patient Message: " + senderName,
                (msg.getMessageText().length() > 140 ? msg.getMessageText().substring(0, 140) + "..." : msg.getMessageText()),
                "MESSAGE",
                msg.getId(),
                current.getId(),
                senderName
        );

        return Map.of("message", "Message sent successfully.", "item", msg);
    }

    @GetMapping("/patient/messages/{hospitalId}")
    @Transactional
    public Map<String, Object> listPatientHospitalMessages(@PathVariable String hospitalId) {
        return listPatientMessages(hospitalId, null, null);
    }

    @PostMapping("/patient/messages/{hospitalId}")
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    public Map<String, Object> sendPatientHospitalMessage(
            @PathVariable String hospitalId,
            @RequestBody Map<String, Object> body
    ) {
        Map<String, Object> augmented = new LinkedHashMap<>(body);
        augmented.put("hospitalId", hospitalId);
        return sendPatientMessage(augmented);
    }

    @GetMapping("/patient/registered-hospital")
    public Map<String, Object> getPatientRegisteredHospital() {
        AuthenticatedUser current = SecurityUtils.requireCurrentUser();
        MaternalPatient patient = patientRepository.findByUserId(current.getId()).orElse(null);
        Profile profile = profileRepository.findByUserId(current.getId()).orElse(null);

        String regHospId = patient != null && patient.getAssignedHospitalId() != null
                ? patient.getAssignedHospitalId()
                : (profile != null ? profile.getPreferredHospitalId() : null);

        Map<String, Object> response = new LinkedHashMap<>();
        if (regHospId == null) {
            response.put("isRegistered", false);
            response.put("registered", false);
            response.put("hospital", null);
            response.put("hospitalId", null);
            response.put("hospitalName", null);
            response.put("registeredHospital", null);
            response.put("assignedDoctors", List.of());
            response.put("appointments", List.of());
            response.put("upcomingAppointments", List.of());
            response.put("messages", List.of());
            response.put("prescriptions", List.of());
            response.put("activeMedications", List.of());
            response.put("discontinuedMedications", List.of());
            response.put("dietPlans", List.of());
            response.put("medicalRecords", List.of());
            response.put("clinicalNotes", List.of());
            response.put("scanReports", List.of());
            response.put("activeTransferRequest", null);
            response.put("transferHistory", List.of());
            return response;
        }

        HealthcareFacility fac = facilityRepository.findById(regHospId).orElse(null);
        response.put("isRegistered", true);
        response.put("registered", true);
        response.put("hospitalId", regHospId);
        response.put("hospitalName", fac != null ? fac.getName() : null);
        response.put("hospital", fac != null ? fac : MaternalDefaults.hospitals().stream().filter(h -> regHospId.equals(h.get("id"))).findFirst().orElse(null));
        response.put("registeredHospital", fac != null ? fac : MaternalDefaults.hospitals().stream().filter(h -> regHospId.equals(h.get("id"))).findFirst().orElse(null));
        response.put("assignedDoctorName", patient != null ? patient.getAssignedDoctorName() : "Senior Consultant");
        response.put("hospitalUhid", patient != null ? patient.getHospitalUhid() : null);

        List<HospitalStaff> doctors = staffRepository.findByHospitalIdAndStaffRoleAndIsActiveTrueOrderByFullNameAsc(regHospId, "DOCTOR");
        response.put("assignedDoctors", doctors);

        List<HospitalAppointment> appts = appointmentRepository.findByPatientUserIdOrderByAppointmentDateDescAppointmentTimeDesc(current.getId());
        response.put("appointments", appts);
        response.put("upcomingAppointments", appts);

        List<HospitalPatientMessage> msgs = messageRepository.findByHospitalIdAndPatientUserIdOrderByCreatedAtAsc(regHospId, current.getId());
        response.put("messages", msgs);

        List<HospitalMedicationPlan> meds = medicationPlanRepository.findByPatientUserIdOrderByCreatedAtDesc(current.getId());
        response.put("prescriptions", meds);
        response.put("activeMedications", meds.stream().filter(m -> "ACTIVE".equalsIgnoreCase(m.getStatus())).toList());
        response.put("discontinuedMedications", meds.stream().filter(m -> "DISCONTINUED".equalsIgnoreCase(m.getStatus())).toList());

        List<HospitalDietPlan> diets = dietPlanRepository.findByPatientUserIdOrderByCreatedAtDesc(current.getId());
        response.put("dietPlans", diets);

        List<ClinicalScanReport> scans = patient != null ? scanReportRepository.findByPatientIdOrderByGestationalWeekAsc(patient.getId()) : List.of();
        List<HospitalClinicalNote> notes = clinicalNoteRepository.findByPatientUserIdOrderByCreatedAtDesc(current.getId());
        response.put("clinicalNotes", notes);
        response.put("scanReports", scans);
        Map<String, Object> records = new LinkedHashMap<>();
        records.put("scans", scans);
        records.put("clinicalNotes", notes);
        response.put("medicalRecords", records);

        HospitalTransferRequest pending = transferRequestRepository.findFirstByPatientUserIdAndStatus(current.getId(), "PENDING").orElse(null);
        response.put("activeTransferRequest", pending);
        response.put("transferHistory", transferRequestRepository.findByPatientUserIdOrderByRequestedAtDesc(current.getId()));

        return response;
    }

    @PostMapping("/patient/transfer-requests")
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    public Map<String, Object> requestHospitalTransfer(@RequestBody Map<String, Object> body) {
        AuthenticatedUser current = SecurityUtils.requireCurrentUser();
        MaternalPatient patient = patientRepository.findByUserId(current.getId()).orElse(null);
        Profile profile = profileRepository.findByUserId(current.getId()).orElse(null);

        String fromHospId = patient != null && patient.getAssignedHospitalId() != null
                ? patient.getAssignedHospitalId()
                : (profile != null ? profile.getPreferredHospitalId() : null);

        if (fromHospId == null) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "You must have an active registered hospital before requesting a transfer.");
        }

        String toHospId = str(body.get("toHospitalId"));
        if (toHospId == null || toHospId.isBlank()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Destination hospital (toHospitalId) is required.");
        }
        if (toHospId.equalsIgnoreCase(fromHospId)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Destination hospital cannot be the same as your current registered hospital.");
        }

        HealthcareFacility toFac = facilityRepository.findById(toHospId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Target hospital facility not found."));

        HealthcareFacility fromFac = facilityRepository.findById(fromHospId).orElse(null);
        String fromHospName = fromFac != null ? fromFac.getName() : "Current Hospital";

        // Check if there is already a PENDING transfer request
        if (transferRequestRepository.findFirstByPatientUserIdAndStatus(current.getId(), "PENDING").isPresent()) {
            throw new ApiException(HttpStatus.CONFLICT, "A hospital transfer request is already pending review. Please wait or cancel the pending request first.");
        }

        String reason = str(body.get("transferReason"));
        if (reason == null || reason.trim().length() < 5) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Please provide a valid transfer reason (at least 5 characters).");
        }

        boolean consent = !(body.get("medicalRecordConsent") instanceof Boolean b) || b;
        String patientName = patient != null && patient.getPatientName() != null ? patient.getPatientName() : (profile != null && profile.getFullName() != null ? profile.getFullName() : current.getEmail());

        HospitalTransferRequest req = new HospitalTransferRequest();
        req.setPatientUserId(current.getId());
        req.setPatientName(patientName);
        req.setFromHospitalId(fromHospId);
        req.setFromHospitalName(fromHospName);
        req.setToHospitalId(toHospId);
        req.setToHospitalName(toFac.getName());
        req.setTransferReason(reason.trim());
        req.setMedicalRecordConsent(consent);
        req.setStatus("PENDING");
        req = transferRequestRepository.save(req);

        // Notify patient
        notificationService.notifyPatient(
                current.getId(),
                current.getEmail(),
                "Follow-ups",
                "Hospital Transfer Request Submitted",
                "Your transfer request to " + toFac.getName() + " has been submitted and is pending review. Your active care remains with " + fromHospName + " in the interim.",
                "TRANSFER_REQUEST",
                req.getId(),
                current.getId(),
                "CareerBridge Care Coordinator"
        );

        // Notify Source Hospital Admins
        notificationService.notifyHospitalCareTeam(
                fromHospId,
                "ALL",
                null,
                "Follow-ups",
                "Outgoing Patient Transfer Request: " + patientName,
                "Patient " + patientName + " has requested a hospital transfer to " + toFac.getName() + ". Reason: " + reason,
                "TRANSFER_REQUEST",
                req.getId(),
                current.getId(),
                patientName
        );

        // Notify Destination Hospital Admins
        notificationService.notifyHospitalCareTeam(
                toHospId,
                "ALL",
                null,
                "Patient Registrations",
                "Incoming Patient Transfer Request: " + patientName,
                "Patient " + patientName + " has requested to transfer into your facility from " + fromHospName + ". Reason: " + reason,
                "TRANSFER_REQUEST",
                req.getId(),
                current.getId(),
                patientName
        );

        return Map.of("message", "Hospital transfer request submitted successfully. It is now pending review.", "transferRequest", req);
    }

    @GetMapping("/patient/transfer-requests")
    public Map<String, Object> listPatientTransferRequests() {
        AuthenticatedUser current = SecurityUtils.requireCurrentUser();
        List<HospitalTransferRequest> requests = transferRequestRepository.findByPatientUserIdOrderByRequestedAtDesc(current.getId());
        return Map.of("transferRequests", requests);
    }

    @DeleteMapping("/patient/transfer-requests/{id}")
    @Transactional
    public Map<String, Object> cancelPatientTransferRequest(@PathVariable String id) {
        AuthenticatedUser current = SecurityUtils.requireCurrentUser();
        HospitalTransferRequest req = transferRequestRepository.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Transfer request not found."));

        if (!req.getPatientUserId().equals(current.getId())) {
            throw new ApiException(HttpStatus.FORBIDDEN, "You are not authorized to cancel this transfer request.");
        }
        if (!"PENDING".equalsIgnoreCase(req.getStatus())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Only pending transfer requests can be cancelled.");
        }

        req.setStatus("CANCELLED");
        req.setReviewedAt(Instant.now());
        transferRequestRepository.save(req);

        notificationService.notifyPatient(
                current.getId(),
                current.getEmail(),
                "Follow-ups",
                "Hospital Transfer Request Cancelled",
                "You have cancelled your transfer request to " + req.getToHospitalName() + ". Your registered hospital remains " + req.getFromHospitalName() + ".",
                "TRANSFER_CANCELLED",
                req.getId(),
                current.getId(),
                "CareerBridge Care Coordinator"
        );

        return Map.of("message", "Transfer request cancelled successfully.", "transferRequest", req);
    }

    @GetMapping("/patient/clinical-notes")
    public Map<String, Object> listPatientClinicalNotes() {
        AuthenticatedUser current = SecurityUtils.requireCurrentUser();
        List<HospitalClinicalNote> notes = clinicalNoteRepository.findByPatientUserIdOrderByCreatedAtDesc(current.getId());
        List<Map<String, Object>> items = new ArrayList<>();
        for (HospitalClinicalNote n : notes) {
            Map<String, Object> item = new LinkedHashMap<>();
            item.put("id", n.getId());
            item.put("hospitalId", n.getHospitalId());
            item.put("hospitalName", facilityRepository.findById(n.getHospitalId()).map(HealthcareFacility::getName).orElse("Maternity Hospital"));
            item.put("authorName", n.getAuthorName());
            item.put("recordType", n.getRecordType());
            item.put("title", n.getTitle());
            item.put("gestationalWeek", n.getGestationalWeek());
            item.put("summary", n.getSummary());
            item.put("observations", n.getObservations());
            item.put("recommendations", n.getRecommendations());
            item.put("recordedDate", n.getRecordedDate());
            items.add(item);
        }
        return Map.of("clinicalNotes", items);
    }

    private void upsertHospitalAccess(
            String hospitalId,
            String patientUserId,
            String source,
            boolean shareRecords,
            boolean shareTimeline
    ) {
        HospitalPatientAccess access = patientAccessRepository
                .findByHospitalIdAndPatientUserId(hospitalId, patientUserId)
                .orElseGet(HospitalPatientAccess::new);
        access.setHospitalId(hospitalId);
        access.setPatientUserId(patientUserId);
        access.setAccessSource(source);
        access.setConsentStatus("GRANTED");
        access.setShareMedicalRecords(shareRecords);
        access.setSharePregnancyTimeline(shareTimeline);
        access.setGrantedAt(Instant.now());
        access.setRevokedAt(null);
        patientAccessRepository.save(access);
    }

    @RequestMapping(value = {"/diet/meal-complete", "/mark-meal-eaten"}, method = {RequestMethod.PATCH, RequestMethod.POST})
    @Transactional
    @SuppressWarnings("unchecked")
    public Map<String, Object> toggleMealComplete(@RequestBody Map<String, Object> body) {
        AuthenticatedUser current = SecurityUtils.requireCurrentUser();
        MaternalPatient patient = getOrCreatePatient(current);
        Map<String, Object> diet = jsonUtils.parseMap(patient.getDietPlanJson());
        Object mealsObj = diet.get("meals");
        if (mealsObj instanceof List<?> rawMeals) {
            List<Map<String, Object>> meals = new ArrayList<>();
            int targetIndex = body.get("mealIndex") instanceof Number n ? n.intValue() : -1;
            String targetType = str(body.get("mealType"));
            String targetTime = str(body.get("mealTime"));
            for (int i = 0; i < rawMeals.size(); i++) {
                if (rawMeals.get(i) instanceof Map<?, ?> mRaw) {
                    Map<String, Object> m = new LinkedHashMap<>((Map<String, Object>) mRaw);
                    boolean match = (i == targetIndex)
                            || (targetType != null && targetType.equalsIgnoreCase(String.valueOf(m.get("mealType"))))
                            || (targetTime != null && targetTime.equalsIgnoreCase(String.valueOf(m.get("time"))));
                    if (match) {
                        boolean currently = Boolean.TRUE.equals(m.get("completedToday"));
                        m.put("completedToday", body.get("completed") instanceof Boolean b ? b : !currently);
                    }
                    meals.add(m);
                }
            }
            diet.put("meals", meals);
            patient.setDietPlanJson(jsonUtils.toJson(diet));
            patientRepository.save(patient);
        }
        return Map.of("message", "Meal status updated", "dietPlan", jsonUtils.parseMap(patient.getDietPlanJson()), "patient", toPatientDto(patient));
    }

    @PostMapping({"/diet/water-log", "/log-hydration"})
    @Transactional
    public Map<String, Object> logWater(@RequestBody(required = false) Map<String, Object> body) {
        AuthenticatedUser current = SecurityUtils.requireCurrentUser();
        MaternalPatient patient = getOrCreatePatient(current);
        Map<String, Object> diet = jsonUtils.parseMap(patient.getDietPlanJson());
        int currentLogged = diet.get("hydrationLogged") instanceof Number n ? n.intValue() : 0;
        int glasses = (body != null && body.get("glasses") instanceof Number n)
                ? n.intValue()
                : Math.min(12, currentLogged + 1);
        int bounded = Math.max(0, Math.min(12, glasses));
        diet.put("hydrationLogged", bounded);
        patient.setDietPlanJson(jsonUtils.toJson(diet));
        patientRepository.save(patient);
        return Map.of(
                "message", "Hydration updated",
                "hydrationLogged", bounded,
                "hydrationTarget", String.valueOf(diet.getOrDefault("hydrationTarget", "3.0 Liters daily")),
                "patient", toPatientDto(patient)
        );
    }

    @PostMapping("/medications")
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    public Map<String, Object> addMedication(@RequestBody Map<String, Object> body) {
        AuthenticatedUser current = SecurityUtils.requireCurrentUser();
        MaternalPatient patient = getOrCreatePatient(current);
        String name = str(body.get("medicineName"));
        if (name == null) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "medicineName is required.");
        }

        List<Object> meds = new ArrayList<>(jsonUtils.parseList(patient.getMedicationScheduleJson()));
        Map<String, Object> newMed = new LinkedHashMap<>();
        newMed.put("id", "med-" + UUID.randomUUID().toString().substring(0, 8));
        newMed.put("medicineName", name);
        newMed.put("dosage", str(body.get("dosage")) != null ? str(body.get("dosage")) : "1 Tablet");
        newMed.put("frequency", str(body.get("frequency")) != null ? str(body.get("frequency")) : "Once Daily");
        newMed.put("scheduledTime", str(body.get("scheduledTime")) != null ? str(body.get("scheduledTime")) : "09:00 AM");
        newMed.put("category", str(body.get("category")) != null ? str(body.get("category")) : "VITAMIN");
        newMed.put("instructions", str(body.get("instructions")) != null ? str(body.get("instructions")) : "Take as prescribed.");
        newMed.put("prescribedBy", str(body.get("prescribedBy")) != null ? str(body.get("prescribedBy")) : "Attending Obstetrician");
        newMed.put("startDate", Instant.now().toString().substring(0, 10));
        newMed.put("endDate", "2026-12-31");
        newMed.put("isTakenToday", false);
        meds.add(newMed);

        patient.setMedicationScheduleJson(jsonUtils.toJson(meds));
        patientRepository.save(patient);

        return Map.of("message", "Medication added", "patient", toPatientDto(patient), "medication", newMed);
    }

    @PostMapping({"/medications/{id}/take", "/mark-medication-taken"})
    @Transactional
    @SuppressWarnings("unchecked")
    public Map<String, Object> takeMedication(@PathVariable(required = false) String id, @RequestBody(required = false) Map<String, Object> body) {
        AuthenticatedUser current = SecurityUtils.requireCurrentUser();
        String targetId = id != null ? id : (body != null ? str(body.get("medicineId")) : null);
        if (targetId == null) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "medicineId is required.");
        }
        MaternalPatient patient = getOrCreatePatient(current);
        List<Object> rawMeds = jsonUtils.parseList(patient.getMedicationScheduleJson());
        List<Map<String, Object>> updated = new ArrayList<>();
        Map<String, Object> matchedMed = null;
        int takenCount = 0;

        for (Object item : rawMeds) {
            if (item instanceof Map<?, ?> mRaw) {
                Map<String, Object> m = new LinkedHashMap<>((Map<String, Object>) mRaw);
                if (targetId.equals(m.get("id"))) {
                    m.put("isTakenToday", true);
                    m.put("takenAt", Instant.now().toString());
                    matchedMed = m;
                }
                if (Boolean.TRUE.equals(m.get("isTakenToday"))) takenCount++;
                updated.add(m);
            }
        }
        int adherence = updated.isEmpty() ? 100 : (int) Math.min(100, Math.round((takenCount * 100.0) / updated.size()));
        patient.setMedicationScheduleJson(jsonUtils.toJson(updated));
        patient.setAdherenceScore(Math.max(patient.getAdherenceScore(), adherence));
        patientRepository.save(patient);

        Map<String, Object> resp = new LinkedHashMap<>();
        resp.put("message", "Medication marked taken");
        resp.put("medication", matchedMed != null ? matchedMed : Map.of());
        resp.put("adherenceScore", patient.getAdherenceScore());
        resp.put("patient", toPatientDto(patient));
        return resp;
    }

    @GetMapping({"/scans", "/scan-reports"})
    @Transactional
    public Map<String, Object> listScans() {
        AuthenticatedUser current = SecurityUtils.requireCurrentUser();
        MaternalPatient patient = getOrCreatePatient(current);
        List<Map<String, Object>> scans = scanReportRepository.findByPatientIdOrderByGestationalWeekAsc(patient.getId())
                .stream().map(this::toScanDto).toList();
        return Map.of(
                "patientName", patient.getPatientName(),
                "totalScans", scans.size(),
                "scans", scans,
                "scanReports", scans
        );
    }

    @GetMapping("/scan-reports/{id}")
    @Transactional
    public Map<String, Object> getScanReport(@PathVariable String id) {
        AuthenticatedUser current = SecurityUtils.requireCurrentUser();
        MaternalPatient patient = getOrCreatePatient(current);
        ClinicalScanReport report = scanReportRepository.findById(id)
                .filter(s -> patient.getId().equals(s.getPatientId()))
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Clinical scan report not found."));
        return Map.of("scanReport", toScanDto(report));
    }

    @PostMapping({"/scans", "/scan-reports"})
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    public Map<String, Object> addScan(@RequestBody Map<String, Object> body) {
        AuthenticatedUser current = SecurityUtils.requireCurrentUser();
        MaternalPatient patient = getOrCreatePatient(current);
        String title = str(body.get("title"));
        String impression = str(body.get("impression"));
        if (title == null || impression == null) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Scan title and clinical impression are required.");
        }

        ClinicalScanReport report = new ClinicalScanReport();
        report.setPatientId(patient.getId());
        report.setScanType(str(body.get("scanType")) != null ? str(body.get("scanType")) : "ULTRASOUND_GROWTH");
        report.setTitle(title);
        report.setGestationalWeek(body.get("gestationalWeek") instanceof Number n ? n.intValue() : patient.getGestationalWeeks());
        report.setScanDate(str(body.get("scanDate")) != null ? str(body.get("scanDate")) : Instant.now().toString().substring(0, 10));
        report.setHospitalId(str(body.get("hospitalId")));
        report.setHospitalName(str(body.get("hospitalName")) != null ? str(body.get("hospitalName")) : "Partner Maternity Clinic");
        report.setDepartment(str(body.get("department")));
        report.setRadiologistName(str(body.get("radiologistName")));
        report.setIndication(str(body.get("indication")));
        report.setFetalCount(str(body.get("fetalCount")));
        report.setPresentation(str(body.get("presentation")));
        report.setPlacentaLocation(str(body.get("placentaLocation")));
        report.setAmnioticFluidAFI(str(body.get("amnioticFluidAFI")));
        report.setBiometricsJson(jsonUtils.toJson(body.get("biometrics") != null ? body.get("biometrics") : List.of()));
        report.setOrganSystemsJson(jsonUtils.toJson(body.get("organSystems") != null ? body.get("organSystems") : List.of()));
        report.setOrganSystemEvaluationsJson(jsonUtils.toJson(body.get("organSystemEvaluations") != null ? body.get("organSystemEvaluations") : List.of()));
        report.setImpression(impression);
        report.setRecommendationsJson(jsonUtils.toJson(body.get("recommendations") != null ? body.get("recommendations") : List.of()));
        report.setScanStatus(str(body.get("scanStatus")) != null ? str(body.get("scanStatus")) : "CLEARED_NORMAL");
        scanReportRepository.save(report);

        if (report.getHospitalId() != null && !report.getHospitalId().isBlank()) {
            notificationService.notifyHospitalCareTeam(
                    report.getHospitalId(),
                    "ALL",
                    null,
                    "Medical Reports",
                    "Medical Report Uploaded: " + patient.getPatientName(),
                    report.getTitle() + " (Week " + report.getGestationalWeek() + ") uploaded by " + patient.getPatientName() + ".",
                    "REPORT",
                    report.getId(),
                    current.getId(),
                    patient.getPatientName()
            );
        }

        Map<String, Object> dto = toScanDto(report);
        return Map.of("message", "Scan report added", "scan", dto, "scanReport", dto);
    }

    @GetMapping("/notifications")
    public Map<String, Object> listHealthNotifications() {
        AuthenticatedUser current = SecurityUtils.requireCurrentUser();
        List<HealthNotification> list = healthNotificationRepository.findByUserEmailOrderByCreatedAtDesc(current.getEmail().toLowerCase());
        long unreadCount = list.stream().filter(n -> Boolean.FALSE.equals(n.getIsRead())).count();
        return Map.of("notifications", list, "unreadCount", unreadCount);
    }

    @PostMapping("/notifications/send")
    @Transactional
    public Map<String, Object> sendHealthNotification(@RequestBody Map<String, Object> body) {
        AuthenticatedUser current = SecurityUtils.requireCurrentUser();
        MaternalPatient patient = getOrCreatePatient(current);
        String type = str(body.get("type")) != null ? str(body.get("type")) : "MEDICATION";
        String title = str(body.get("customTitle")) != null ? str(body.get("customTitle"))
                : ("MEDICATION".equalsIgnoreCase(type)
                        ? "Medication Time for " + patient.getPatientName()
                        : ("DIET".equalsIgnoreCase(type)
                                ? "Diet Alert for " + patient.getPatientName()
                                : "Antenatal Health Alert for " + patient.getPatientName()));
        String message = str(body.get("customMessage")) != null ? str(body.get("customMessage"))
                : "Please check your maternal care schedule and log today's intake.";

        HealthNotification notif = new HealthNotification();
        notif.setUserId(current.getId());
        notif.setUserEmail(current.getEmail().toLowerCase());
        notif.setType(type);
        notif.setTitle(title);
        notif.setMessage(message);
        notif.setScheduledTime(str(body.get("scheduledTime")) != null ? str(body.get("scheduledTime")) : "Now");
        notif.setMedicineId(str(body.get("medicineId")));
        healthNotificationRepository.save(notif);
        return Map.of("message", "Notification dispatched successfully", "notification", notif);
    }

    @PatchMapping("/notifications/read-all")
    @Transactional
    public Map<String, Object> readAllHealthNotifications() {
        AuthenticatedUser current = SecurityUtils.requireCurrentUser();
        List<HealthNotification> list = healthNotificationRepository.findByUserEmailOrderByCreatedAtDesc(current.getEmail().toLowerCase());
        list.forEach(n -> n.setIsRead(true));
        healthNotificationRepository.saveAll(list);
        return Map.of("message", "All health notifications marked read.");
    }

    @PatchMapping({"/notifications/{id}/action", "/notifications/{id}/read"})
    @Transactional
    public Map<String, Object> actionHealthNotification(@PathVariable String id) {
        AuthenticatedUser current = SecurityUtils.requireCurrentUser();
        HealthNotification notif = healthNotificationRepository.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Health notification not found."));
        if (!current.getEmail().equalsIgnoreCase(notif.getUserEmail())) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Not authorized.");
        }
        notif.setIsRead(true);
        notif.setIsActioned(true);
        notif.setActionedAt(Instant.now());
        healthNotificationRepository.save(notif);
        return Map.of("success", true, "notification", notif);
    }

    @PostMapping("/reset-demo")
    @Transactional
    public Map<String, Object> resetDemo() {
        AuthenticatedUser current = SecurityUtils.requireCurrentUser();
        String email = current.getEmail().toLowerCase();
        healthNotificationRepository.deleteByUserEmail(email);
        patientRepository.findByUserEmail(email).ifPresent(p -> {
            scanReportRepository.deleteByPatientId(p.getId());
            patientRepository.delete(p);
        });
        MaternalPatient fresh = getOrCreatePatient(current);
        return Map.of("message", "Healthcare data reset to baseline for " + email, "patient", toPatientDto(fresh));
    }

    private MaternalPatient getOrCreatePatient(AuthenticatedUser current) {
        String email = current.getEmail().toLowerCase();
        return patientRepository.findByUserEmail(email).orElseGet(() -> {
            Profile profile = profileRepository.findByUserId(current.getId()).orElse(null);
            MaternalPatient p = new MaternalPatient();
            p.setUserId(current.getId());
            p.setUserEmail(email);
            p.setPatientName(profile != null ? profile.getFullName() : "Expectant Mother");
            p.setIsEnrolled(false);
            p.setGestationalWeeks(0);
            p.setTrimester("First Trimester");
            p.setExpectedDueDate("");
            p.setBloodGroup("");
            p.setAllergies("None recorded");
            p.setMedicalHistory("New clinical record for " + email);
            p.setEmergencyContactJson(jsonUtils.toJson(MaternalDefaults.defaultEmergencyContact()));
            p.setHospitalRegistrationJson(jsonUtils.toJson(MaternalDefaults.defaultHospitalRegistration()));
            p.setClinicalVitalsJson(jsonUtils.toJson(MaternalDefaults.initialVitals(false, 0)));
            p.setDietPlanJson(jsonUtils.toJson(MaternalDefaults.emptyDietPlan()));
            p.setMedicationScheduleJson(jsonUtils.toJson(List.of()));
            p.setAdherenceScore(0);
            return patientRepository.save(p);
        });
    }

    private Map<String, Object> toPatientDto(MaternalPatient p) {
        List<Map<String, Object>> scans = scanReportRepository.findByPatientIdOrderByGestationalWeekAsc(p.getId())
                .stream().map(this::toScanDto).toList();

        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", p.getId());
        m.put("userId", p.getUserEmail());
        m.put("patientName", p.getPatientName());
        m.put("isEnrolled", p.getIsEnrolled());
        m.put("enrolledAt", p.getEnrolledAt());
        m.put("gestationalWeeks", p.getGestationalWeeks());
        m.put("trimester", p.getTrimester());
        m.put("expectedDueDate", p.getExpectedDueDate());
        m.put("bloodGroup", p.getBloodGroup());
        m.put("emergencyContact", jsonUtils.parseMap(p.getEmergencyContactJson()));
        m.put("allergies", p.getAllergies());
        m.put("medicalHistory", p.getMedicalHistory());
        m.put("hospitalRegistration", jsonUtils.parseMap(p.getHospitalRegistrationJson()));
        m.put("clinicalVitals", jsonUtils.parseMap(p.getClinicalVitalsJson()));
        m.put("dietPlan", jsonUtils.parseMap(p.getDietPlanJson()));
        m.put("medicationSchedule", jsonUtils.parseList(p.getMedicationScheduleJson()));
        m.put("adherenceScore", p.getAdherenceScore());
        m.put("scanReports", scans);
        return m;
    }

    private Map<String, Object> toScanDto(ClinicalScanReport s) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", s.getId());
        m.put("scanType", s.getScanType());
        m.put("title", s.getTitle());
        m.put("gestationalWeek", s.getGestationalWeek());
        m.put("scanDate", s.getScanDate());
        m.put("hospitalId", s.getHospitalId());
        m.put("hospitalName", s.getHospitalName());
        m.put("department", s.getDepartment());
        m.put("radiologistName", s.getRadiologistName());
        m.put("indication", s.getIndication());
        m.put("fetalCount", s.getFetalCount());
        m.put("presentation", s.getPresentation());
        m.put("placentaLocation", s.getPlacentaLocation());
        m.put("amnioticFluidAFI", s.getAmnioticFluidAFI());
        m.put("biometrics", jsonUtils.parseList(s.getBiometricsJson()));
        m.put("organSystems", jsonUtils.parseList(s.getOrganSystemsJson()));
        m.put("organSystemEvaluations", jsonUtils.parseList(s.getOrganSystemEvaluationsJson()));
        m.put("impression", s.getImpression());
        m.put("recommendations", jsonUtils.parseList(s.getRecommendationsJson()));
        m.put("scanStatus", s.getScanStatus());
        m.put("sampleImages", jsonUtils.parseList(s.getSampleImagesJson()));
        return m;
    }

    private String str(Object o) {
        if (o == null) return null;
        String s = o.toString().trim();
        return s.isEmpty() ? null : s;
    }
}

