package com.careerbridge.healthcare;

import com.careerbridge.common.JsonUtils;
import com.careerbridge.config.ApiException;
import com.careerbridge.profiles.Profile;
import com.careerbridge.profiles.ProfileRepository;
import com.careerbridge.security.AuthenticatedUser;
import com.careerbridge.security.SecurityUtils;
import org.springframework.http.HttpStatus;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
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
    private final ProfileRepository profileRepository;
    private final JsonUtils jsonUtils;

    public HealthcareController(
            MaternalPatientRepository patientRepository,
            ClinicalScanReportRepository scanReportRepository,
            HealthNotificationRepository healthNotificationRepository,
            HealthcareFacilityRepository facilityRepository,
            ProfileRepository profileRepository,
            JsonUtils jsonUtils
    ) {
        this.patientRepository = patientRepository;
        this.scanReportRepository = scanReportRepository;
        this.healthNotificationRepository = healthNotificationRepository;
        this.facilityRepository = facilityRepository;
        this.profileRepository = profileRepository;
        this.jsonUtils = jsonUtils;
    }

    @GetMapping("/hospitals")
    public Map<String, Object> listHospitals() {
        return Map.of("hospitals", MaternalDefaults.hospitals());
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
    public Map<String, Object> listFacilities() {
        List<HealthcareFacility> facilities = facilityRepository.findByIsActiveTrueOrderByRatingDesc();
        return Map.of("facilities", facilities);
    }

    @GetMapping("/patient")
    @Transactional
    public Map<String, Object> getPatientRecord() {
        AuthenticatedUser current = SecurityUtils.requireCurrentUser();
        MaternalPatient patient = getOrCreatePatient(current);
        return Map.of("patient", toPatientDto(patient));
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

    @PostMapping("/hospital-register")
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
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Hospital not found."));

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

        HealthNotification notif = new HealthNotification();
        notif.setUserId(current.getId());
        notif.setUserEmail(current.getEmail().toLowerCase());
        notif.setType("APPOINTMENT");
        notif.setTitle("Hospital Registration Confirmed: " + hospital.get("name"));
        notif.setMessage("UHID " + reg.get("hospitalUHID") + " assigned with " + reg.get("assignedDoctor") + ".");
        notif.setScheduledTime("Confirmed");
        healthNotificationRepository.save(notif);

        return Map.of("message", "Registered with maternity hospital", "patient", toPatientDto(patient));
    }

    @PatchMapping("/diet/meal-complete")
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
            for (int i = 0; i < rawMeals.size(); i++) {
                if (rawMeals.get(i) instanceof Map<?, ?> mRaw) {
                    Map<String, Object> m = new LinkedHashMap<>((Map<String, Object>) mRaw);
                    boolean match = (i == targetIndex) || (targetType != null && targetType.equalsIgnoreCase(String.valueOf(m.get("mealType"))));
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
        return Map.of("message", "Meal status updated", "patient", toPatientDto(patient));
    }

    @PostMapping("/diet/water-log")
    @Transactional
    public Map<String, Object> logWater(@RequestBody(required = false) Map<String, Object> body) {
        AuthenticatedUser current = SecurityUtils.requireCurrentUser();
        MaternalPatient patient = getOrCreatePatient(current);
        Map<String, Object> diet = jsonUtils.parseMap(patient.getDietPlanJson());
        int currentLogged = diet.get("hydrationLogged") instanceof Number n ? n.intValue() : 0;
        int glasses = (body != null && body.get("glasses") instanceof Number n)
                ? n.intValue()
                : Math.min(12, currentLogged + 1);
        diet.put("hydrationLogged", Math.max(0, Math.min(12, glasses)));
        patient.setDietPlanJson(jsonUtils.toJson(diet));
        patientRepository.save(patient);
        return Map.of("message", "Hydration updated", "patient", toPatientDto(patient));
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

    @PostMapping("/medications/{id}/take")
    @Transactional
    @SuppressWarnings("unchecked")
    public Map<String, Object> takeMedication(@PathVariable String id) {
        AuthenticatedUser current = SecurityUtils.requireCurrentUser();
        MaternalPatient patient = getOrCreatePatient(current);
        List<Object> rawMeds = jsonUtils.parseList(patient.getMedicationScheduleJson());
        List<Map<String, Object>> updated = new ArrayList<>();
        int takenCount = 0;

        for (Object item : rawMeds) {
            if (item instanceof Map<?, ?> mRaw) {
                Map<String, Object> m = new LinkedHashMap<>((Map<String, Object>) mRaw);
                if (id.equals(m.get("id"))) {
                    m.put("isTakenToday", true);
                    m.put("takenAt", Instant.now().toString());
                }
                if (Boolean.TRUE.equals(m.get("isTakenToday"))) takenCount++;
                updated.add(m);
            }
        }
        int adherence = updated.isEmpty() ? 100 : (int) Math.min(100, Math.round((takenCount * 100.0) / updated.size()));
        patient.setMedicationScheduleJson(jsonUtils.toJson(updated));
        patient.setAdherenceScore(Math.max(patient.getAdherenceScore(), adherence));
        patientRepository.save(patient);

        return Map.of("message", "Medication marked taken", "patient", toPatientDto(patient));
    }

    @GetMapping("/scans")
    @Transactional
    public Map<String, Object> listScans() {
        AuthenticatedUser current = SecurityUtils.requireCurrentUser();
        MaternalPatient patient = getOrCreatePatient(current);
        List<Map<String, Object>> scans = scanReportRepository.findByPatientIdOrderByGestationalWeekAsc(patient.getId())
                .stream().map(this::toScanDto).toList();
        return Map.of("scans", scans);
    }

    @PostMapping("/scans")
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

        return Map.of("message", "Scan report added", "scan", toScanDto(report));
    }

    @GetMapping("/notifications")
    public Map<String, Object> listHealthNotifications() {
        AuthenticatedUser current = SecurityUtils.requireCurrentUser();
        List<HealthNotification> list = healthNotificationRepository.findByUserEmailOrderByCreatedAtDesc(current.getEmail().toLowerCase());
        long unreadCount = list.stream().filter(n -> Boolean.FALSE.equals(n.getIsRead())).count();
        return Map.of("notifications", list, "unreadCount", unreadCount);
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

    @PatchMapping("/notifications/{id}/action")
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
        return Map.of("notification", notif);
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

