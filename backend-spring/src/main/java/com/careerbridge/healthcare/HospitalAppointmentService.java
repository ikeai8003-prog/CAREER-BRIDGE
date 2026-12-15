package com.careerbridge.healthcare;

import com.careerbridge.admin.AuditService;
import com.careerbridge.common.JsonUtils;
import com.careerbridge.notifications.NotificationService;
import com.careerbridge.users.User;
import com.careerbridge.users.UserRepository;
import com.careerbridge.config.ApiException;
import com.careerbridge.healthcare.AppointmentDtos.AppointmentDto;
import com.careerbridge.healthcare.AppointmentDtos.BookAppointmentRequest;
import com.careerbridge.healthcare.AppointmentDtos.DoctorSummaryDto;
import com.careerbridge.healthcare.AppointmentDtos.HospitalCreateAppointmentRequest;
import com.careerbridge.healthcare.AppointmentDtos.RescheduleAppointmentRequest;
import com.careerbridge.healthcare.AppointmentDtos.SlotAvailabilityResponse;
import com.careerbridge.healthcare.AppointmentDtos.SlotDto;
import com.careerbridge.healthcare.AppointmentDtos.UpdateAppointmentStatusRequest;
import com.careerbridge.profiles.Profile;
import com.careerbridge.profiles.ProfileRepository;
import com.careerbridge.security.AuthenticatedUser;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;

@Service
public class HospitalAppointmentService {

    public static final List<String> DEFAULT_SLOTS = List.of(
            "09:00 AM", "09:30 AM", "10:00 AM", "10:30 AM",
            "11:00 AM", "11:30 AM", "02:00 PM", "02:30 PM",
            "03:00 PM", "03:30 PM", "04:00 PM", "04:30 PM"
    );

    public static final Set<String> VALID_STATUSES = Set.of(
            "REQUESTED",
            "CONFIRMED",
            "REJECTED",
            "RESCHEDULE_REQUESTED",
            "CANCELLED",
            "COMPLETED",
            "NO_SHOW",
            "PENDING",
            "RESCHEDULED"
    );

    private static final Set<String> INACTIVE_SLOT_STATUSES = Set.of("CANCELLED", "REJECTED");

    private final HospitalAppointmentRepository appointmentRepository;
    private final HealthcareFacilityRepository facilityRepository;
    private final HospitalStaffRepository staffRepository;
    private final HospitalPatientAccessRepository patientAccessRepository;
    private final MaternalPatientRepository maternalPatientRepository;
    private final ProfileRepository profileRepository;
    private final UserRepository userRepository;
    private final HealthNotificationRepository notificationRepository;
    private final NotificationService notificationService;
    private final AuditService auditService;
    private final JsonUtils jsonUtils;
    private final DoctorAvailabilityEngine doctorAvailabilityEngine;
    private final AppointmentApprovalAuditRepository auditRepository;
    private final AppointmentRescheduleRequestRepository rescheduleRequestRepository;

    public HospitalAppointmentService(
            HospitalAppointmentRepository appointmentRepository,
            HealthcareFacilityRepository facilityRepository,
            HospitalStaffRepository staffRepository,
            HospitalPatientAccessRepository patientAccessRepository,
            MaternalPatientRepository maternalPatientRepository,
            ProfileRepository profileRepository,
            UserRepository userRepository,
            HealthNotificationRepository notificationRepository,
            NotificationService notificationService,
            AuditService auditService,
            JsonUtils jsonUtils,
            DoctorAvailabilityEngine doctorAvailabilityEngine,
            AppointmentApprovalAuditRepository auditRepository,
            AppointmentRescheduleRequestRepository rescheduleRequestRepository
    ) {
        this.appointmentRepository = appointmentRepository;
        this.facilityRepository = facilityRepository;
        this.staffRepository = staffRepository;
        this.patientAccessRepository = patientAccessRepository;
        this.maternalPatientRepository = maternalPatientRepository;
        this.profileRepository = profileRepository;
        this.userRepository = userRepository;
        this.notificationRepository = notificationRepository;
        this.notificationService = notificationService;
        this.auditService = auditService;
        this.jsonUtils = jsonUtils;
        this.doctorAvailabilityEngine = doctorAvailabilityEngine;
        this.auditRepository = auditRepository;
        this.rescheduleRequestRepository = rescheduleRequestRepository;
    }

    public List<DoctorSummaryDto> listHospitalDoctors(String hospitalId) {
        HealthcareFacility facility = facilityRepository.findById(hospitalId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Hospital facility not found."));
        if (!Boolean.TRUE.equals(facility.getIsActive())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Selected hospital is currently inactive.");
        }
        return staffRepository
                .findByHospitalIdAndStaffRoleAndIsActiveTrueOrderByFullNameAsc(hospitalId, "DOCTOR")
                .stream()
                .map(s -> new DoctorSummaryDto(
                        s.getId(),
                        s.getFullName(),
                        s.getDepartment(),
                        s.getSpecialization(),
                        s.getAvailability(),
                        s.getLicenseNumber(),
                        s.getQualifications(),
                        s.getExperienceYears(),
                        s.getConsultationDays() != null && !s.getConsultationDays().isBlank() ? s.getConsultationDays() : s.getAvailability(),
                        s.getConsultationTimings() != null && !s.getConsultationTimings().isBlank() ? s.getConsultationTimings() : s.getAvailability(),
                        s.getLanguages(),
                        s.getPhotoUrl(),
                        s.getConsultationFee()
                ))
                .toList();
    }

    public SlotAvailabilityResponse getSlotAvailability(
            String hospitalId,
            String date,
            String doctorStaffId,
            String currentUserId
    ) {
        HealthcareFacility facility = facilityRepository.findById(hospitalId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Hospital facility not found."));
        String cleanDate = cleanRequired(date, "date");
        java.time.ZoneId hospitalZone = DoctorScheduleHelper.resolveZone(facility.getTimezone());
        LocalDate parsedDate = parseIsoDateRequired(cleanDate, "date");
        java.time.ZonedDateTime nowInZone = java.time.ZonedDateTime.now(hospitalZone);
        if (parsedDate.isBefore(nowInZone.toLocalDate())) {
            return new SlotAvailabilityResponse(
                    facility.getId(),
                    facility.getName(),
                    cleanDate,
                    doctorStaffId,
                    hospitalZone.getId(),
                    List.of(),
                    "Past date — please select today or a future date."
            );
        }

        if (doctorStaffId != null && !doctorStaffId.isBlank()) {
            HospitalStaff doctor = staffRepository.findByIdAndHospitalId(doctorStaffId.trim(), hospitalId).orElse(null);
            if (doctor != null) {
                if (!Boolean.TRUE.equals(doctor.getIsActive())) {
                    return new SlotAvailabilityResponse(
                            facility.getId(),
                            facility.getName(),
                            cleanDate,
                            doctorStaffId,
                            hospitalZone.getId(),
                            List.of(),
                            "Doctor is currently inactive."
                    );
                }
                DoctorScheduleHelper.DoctorScheduleConfig config = doctorAvailabilityEngine.parseConfig(doctor);
                List<HospitalAppointment> booked = appointmentRepository
                        .findByDoctorStaffIdAndAppointmentDateAndStatusNotIn(doctor.getId(), cleanDate, INACTIVE_SLOT_STATUSES);

                List<DoctorScheduleHelper.GeneratedSlot> generated = DoctorScheduleHelper.generateSlotsForDate(config, cleanDate, booked, hospitalZone);
                List<SlotDto> slots = new ArrayList<>();
                String availabilityMsg = null;
                if (generated.isEmpty()) {
                    String dow = parsedDate.getDayOfWeek().name();
                    if (config.plannedLeaveDates().contains(cleanDate)) {
                        availabilityMsg = "Doctor is on planned leave.";
                    } else if (config.emergencyLeaveDates().contains(cleanDate)) {
                        availabilityMsg = "Doctor is on emergency leave.";
                    } else if (config.weeklyOffDays().stream().anyMatch(d -> d.equalsIgnoreCase(dow))) {
                        availabilityMsg = "Doctor's weekly off (" + dow + ").";
                    } else {
                        availabilityMsg = "No consultation slots available on this date.";
                    }
                } else {
                    for (DoctorScheduleHelper.GeneratedSlot gs : generated) {
                        if (gs.available()) {
                            slots.add(new SlotDto(gs.slotTime(), true, false, gs.statusNote()));
                        }
                    }
                    if (slots.isEmpty()) {
                        availabilityMsg = "All consultation slots for this date have passed or are already booked.";
                    }
                }
                return new SlotAvailabilityResponse(facility.getId(), facility.getName(), cleanDate, doctorStaffId, hospitalZone.getId(), slots, availabilityMsg);
            }
        }

        List<HospitalAppointment> booked = appointmentRepository
                .findByHospitalIdAndAppointmentDateAndStatusNotIn(hospitalId, cleanDate, INACTIVE_SLOT_STATUSES);

        boolean isToday = parsedDate.equals(nowInZone.toLocalDate());
        java.time.LocalTime nowTime = nowInZone.toLocalTime();
        List<SlotDto> slots = new ArrayList<>();
        for (String slotTime : DEFAULT_SLOTS) {
            boolean isElapsedToday = isToday && DoctorScheduleHelper.parseTimeStrict(slotTime)
                    .map(st -> !st.isAfter(nowTime))
                    .orElse(false);
            if (isElapsedToday) {
                continue;
            }
            HospitalAppointment conflict = findMatchingConflict(booked, slotTime, doctorStaffId, null, null);
            if (conflict == null) {
                slots.add(new SlotDto(slotTime, true, false, "Available"));
            }
        }
        String msg = slots.isEmpty() ? "No remaining available time slots for this date." : null;
        return new SlotAvailabilityResponse(facility.getId(), facility.getName(), cleanDate, doctorStaffId, hospitalZone.getId(), slots, msg);
    }

    @Transactional
    public AppointmentDto bookAsPatient(AuthenticatedUser currentUser, BookAppointmentRequest req) {
        String hospitalId = cleanRequired(req.hospitalId(), "hospitalId");
        String appointmentDate = cleanRequired(req.appointmentDate(), "appointmentDate");
        String appointmentTime = cleanRequired(req.appointmentTime(), "appointmentTime");

        HealthcareFacility facility = facilityRepository.findById(hospitalId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Hospital facility not found."));
        if (!Boolean.TRUE.equals(facility.getIsActive())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Selected hospital is not accepting bookings.");
        }

        java.time.ZoneId hospitalZone = DoctorScheduleHelper.resolveZone(facility.getTimezone());
        LocalDate parsedDate = parseIsoDateRequired(appointmentDate, "appointmentDate");
        java.time.LocalTime parsedTime = parseStrictTimeRequired(appointmentTime, "appointmentTime");
        validateFutureSlot(parsedDate, parsedTime, hospitalZone);
        appointmentDate = parsedDate.toString();
        appointmentTime = DoctorScheduleHelper.formatTime12h(parsedTime);

        MaternalPatient mpCheck = maternalPatientRepository.findByUserId(currentUser.getId()).orElse(null);
        if (mpCheck == null || mpCheck.getAssignedHospitalId() == null) {
            throw new ApiException(HttpStatus.FORBIDDEN,
                    "You must complete hospital registration before booking an appointment.");
        }
        if (!"APPROVED".equalsIgnoreCase(mpCheck.getHospitalRegistrationStatus())) {
            throw new ApiException(HttpStatus.FORBIDDEN,
                    "Appointment booking is restricted until hospital registration is approved by "
                            + (mpCheck.getAssignedHospitalName() != null ? mpCheck.getAssignedHospitalName() : "the hospital") + ".");
        }
        if (!hospitalId.equals(mpCheck.getAssignedHospitalId())) {
            throw new ApiException(HttpStatus.FORBIDDEN,
                    "You are registered with " + mpCheck.getAssignedHospitalName()
                            + ". Under the one-patient-one-hospital policy, you can only book appointments with your assigned hospital.");
        }

        String doctorStaffId = cleanOptional(req.doctorStaffId());
        String doctorName = cleanOptional(req.doctorName());
        HospitalStaff doctor = null;

        if (doctorStaffId != null) {
            doctor = staffRepository.findByIdAndHospitalId(doctorStaffId, hospitalId).orElse(null);
            if (doctor != null) {
                if (doctorName == null) {
                    doctorName = doctor.getFullName();
                }
                if (!Boolean.TRUE.equals(doctor.getIsActive())) {
                    throw new ApiException(HttpStatus.BAD_REQUEST, "Doctor " + doctor.getFullName() + " is currently inactive and cannot accept bookings.");
                }
            } else {
                throw new ApiException(HttpStatus.BAD_REQUEST, "Selected doctor does not belong to this hospital.");
            }
        } else if (doctorName != null && !doctorName.isBlank()) {
            final String searchDocName = doctorName.trim();
            doctor = staffRepository.findByHospitalIdAndStaffRoleAndIsActiveTrueOrderByFullNameAsc(hospitalId, "DOCTOR")
                    .stream()
                    .filter(d -> d.getFullName().equalsIgnoreCase(searchDocName))
                    .findFirst()
                    .orElse(null);
            if (doctor != null) {
                doctorStaffId = doctor.getId();
            }
        }

        if (doctorName == null || doctorName.isBlank()) {
            doctorName = doctor != null ? doctor.getFullName() : "Consultant Obstetrician";
        }

        // Concurrency & Double Booking Protection via Pessimistic Lock
        if (doctorStaffId != null) {
            try {
                List<HospitalAppointment> docLocks = appointmentRepository.lockDoctorSlotBookings(hospitalId, doctorStaffId, appointmentDate, appointmentTime);
                if (!docLocks.isEmpty()) {
                    throw new ApiException(HttpStatus.CONFLICT, "This doctor already has a booked appointment at " + appointmentTime + ". Please choose another slot.");
                }
            } catch (ApiException e) {
                throw e;
            } catch (Exception e) {
                throw new ApiException(HttpStatus.CONFLICT, "Concurrent booking detected. Another patient is booking this slot. Please choose another slot.");
            }
        }
        assertNoSlotConflict(hospitalId, appointmentDate, appointmentTime, doctorStaffId, doctorName, currentUser.getId(), null);

        // Run the 13 Mandatory Doctor Availability Checks
        List<HospitalAppointment> activeDayAppointments = doctorStaffId != null
                ? appointmentRepository.findByDoctorStaffIdAndAppointmentDateAndStatusNotIn(doctorStaffId, appointmentDate, INACTIVE_SLOT_STATUSES)
                : Collections.emptyList();

        DoctorScheduleHelper.AvailabilityEvaluation eval = doctorAvailabilityEngine.evaluate(
                facility,
                doctor,
                appointmentDate,
                appointmentTime,
                req.visitType(),
                activeDayAppointments
        );

        if (!eval.canAutoApprove() && doctor != null) {
            boolean failedHard = eval.checks().stream()
                    .anyMatch(c -> !c.passed() && ("CHECK_FUTURE_DATETIME".equals(c.code())
                            || "CHECK_WORKING_DAY".equals(c.code())
                            || "CHECK_WORKING_HOURS".equals(c.code())
                            || "CHECK_NOT_ON_LEAVE".equals(c.code())
                            || "CHECK_NOT_BLOCKED".equals(c.code())
                            || "CHECK_NO_OVERLAP".equals(c.code())
                            || "CHECK_DAILY_CAPACITY".equals(c.code())));
            if (failedHard) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "Slot unavailable: " + (eval.failureReason() != null ? eval.failureReason() : "Please choose an available slot."));
            }
        }

        upsertHospitalAccess(hospitalId, currentUser.getId(), "APPOINTMENT");

        String status = eval.canAutoApprove() ? "CONFIRMED" : "REQUESTED";
        String approvalType = eval.canAutoApprove() ? "AUTO_APPROVED" : "PENDING_MANUAL_REVIEW";

        HospitalAppointment appt = new HospitalAppointment();
        appt.setHospitalId(hospitalId);
        appt.setPatientUserId(currentUser.getId());
        appt.setDoctorStaffId(doctorStaffId);
        appt.setDoctorName(doctorName);
        appt.setAppointmentDate(appointmentDate);
        appt.setAppointmentTime(appointmentTime);
        appt.setTimezone(hospitalZone.getId());
        appt.setScheduledAtUtc(java.time.ZonedDateTime.of(parsedDate, parsedTime, hospitalZone).toInstant());
        appt.setVisitType(defaultIfBlank(req.visitType(), "ANTENATAL_CHECKUP"));
        appt.setPurpose(defaultIfBlank(req.purpose(), "Antenatal Consultation"));
        appt.setStatus(status);
        appt.setApprovalType(approvalType);
        appt.setFailureReason(eval.canAutoApprove() ? null : eval.failureReason());
        try {
            appt.setAutoApprovalEvaluationJson(jsonUtils.toJson(eval));
        } catch (Exception ignored) {}
        appt.setNotes(cleanOptional(req.notes()));
        appt = appointmentRepository.save(appt);

        // Record Audit History
        doctorAvailabilityEngine.recordAudit(
                appt.getId(),
                hospitalId,
                doctorStaffId,
                appointmentDate,
                appointmentTime,
                eval,
                approvalType
        );

        final String finalDoctorName = doctorName;
        final String finalStatus = status;
        final String finalApptDate = appointmentDate;
        final String finalApptTime = appointmentTime;
        maternalPatientRepository.findByUserId(currentUser.getId()).ifPresent(mp -> {
            try {
                Map<String, Object> reg = new LinkedHashMap<>(jsonUtils.parseMap(mp.getHospitalRegistrationJson()));
                reg.put("hospitalId", hospitalId);
                reg.put("hospitalName", facility.getName());
                reg.put("registeredDate", finalApptDate);
                reg.put("status", finalStatus);
                reg.put("appointmentDate", finalApptDate);
                reg.put("appointmentTime", finalApptTime);
                reg.put("doctorName", finalDoctorName);
                mp.setHospitalRegistrationJson(jsonUtils.toJson(reg));
                maternalPatientRepository.save(mp);
            } catch (Exception ignored) {
            }
        });

        String notifTitle = eval.canAutoApprove()
                ? "Appointment Confirmed (Auto-Approved): " + facility.getName()
                : "Appointment Requested (Pending Review): " + facility.getName();
        String notifMsg = eval.canAutoApprove()
                ? "Your " + appt.getPurpose() + " is auto-approved for " + appointmentDate + " at " + appointmentTime + (doctorName != null ? " with " + doctorName : "") + "."
                : "Your visit request for " + appointmentDate + " at " + appointmentTime + " is submitted for hospital manual review: " + eval.failureReason();

        notifyPatient(
                currentUser.getId(),
                currentUser.getEmail(),
                notifTitle,
                notifMsg,
                appointmentTime
        );

        Profile patientProfile = profileRepository.findByUserId(currentUser.getId()).orElse(null);
        String patientDisplayName = patientProfile != null && patientProfile.getFullName() != null
                ? patientProfile.getFullName()
                : currentUser.getEmail();

        String careTeamTitle = eval.canAutoApprove()
                ? "Appointment Auto-Approved: " + patientDisplayName
                : "Appointment Pending Review: " + patientDisplayName;
        notificationService.notifyHospitalCareTeam(
                facility.getId(),
                "ALL",
                doctorStaffId,
                "Appointments",
                careTeamTitle,
                (appt.getPurpose() != null ? appt.getPurpose() : "Antenatal Visit") + " on " + appointmentDate + " at " + appointmentTime + (doctorName != null ? " with " + doctorName : "") + ".",
                "APPOINTMENT",
                appt.getId(),
                currentUser.getId(),
                patientDisplayName
        );

        auditService.log(currentUser.getId(), "PATIENT_APPOINTMENT_" + status,
                "Patient booked appointment " + appt.getId() + " at " + facility.getName() + " [Status: " + status + ", ApprovalType: " + approvalType + "]");

        return toDto(appt, facility);
    }

    public List<AppointmentDto> listPatientAppointments(String patientUserId) {
        MaternalPatient mp = maternalPatientRepository.findByUserId(patientUserId).orElse(null);
        if (mp != null && !"APPROVED".equalsIgnoreCase(mp.getHospitalRegistrationStatus())) {
            return List.of();
        }
        List<HospitalAppointment> list;
        if (mp != null && mp.getAssignedHospitalId() != null) {
            list = appointmentRepository.findByHospitalIdAndPatientUserIdOrderByAppointmentDateDescAppointmentTimeDesc(
                    mp.getAssignedHospitalId(), patientUserId);
        } else {
            list = appointmentRepository.findByPatientUserIdOrderByAppointmentDateDescAppointmentTimeDesc(patientUserId);
        }
        Map<String, HealthcareFacility> facilityCache = new LinkedHashMap<>();
        List<AppointmentDto> result = new ArrayList<>();
        for (HospitalAppointment a : list) {
            HealthcareFacility f = facilityCache.computeIfAbsent(
                    a.getHospitalId(),
                    id -> facilityRepository.findById(id).orElse(null)
            );
            result.add(toDto(a, f));
        }
        return result;
    }

    public AppointmentDto getPatientAppointment(String patientUserId, String appointmentId) {
        HospitalAppointment appt = appointmentRepository.findByIdAndPatientUserId(appointmentId, patientUserId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Appointment not found."));
        HealthcareFacility f = facilityRepository.findById(appt.getHospitalId()).orElse(null);
        return toDto(appt, f);
    }

    @Transactional
    public AppointmentDto cancelAsPatient(AuthenticatedUser currentUser, String appointmentId, String reason) {
        HospitalAppointment appt = appointmentRepository.findByIdAndPatientUserId(appointmentId, currentUser.getId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Appointment not found."));
        if ("COMPLETED".equalsIgnoreCase(appt.getStatus()) || "CANCELLED".equalsIgnoreCase(appt.getStatus())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Cannot cancel a " + appt.getStatus() + " appointment.");
        }
        appt.setStatus("CANCELLED");
        if (cleanOptional(reason) != null) {
            appt.setNotes(cleanOptional(reason));
        }
        appt = appointmentRepository.save(appt);

        HealthcareFacility f = facilityRepository.findById(appt.getHospitalId()).orElse(null);
        notifyPatient(
                currentUser.getId(),
                currentUser.getEmail(),
                "Appointment Cancelled: " + (f != null ? f.getName() : "Maternity Hospital"),
                "Your appointment on " + appt.getAppointmentDate() + " at " + appt.getAppointmentTime() + " has been cancelled.",
                appt.getAppointmentTime()
        );
        if (f != null) {
            Profile patientProfile = profileRepository.findByUserId(currentUser.getId()).orElse(null);
            String patientDisplayName = patientProfile != null && patientProfile.getFullName() != null
                    ? patientProfile.getFullName()
                    : currentUser.getEmail();
            notificationService.notifyHospitalCareTeam(
                    f.getId(),
                    "ALL",
                    appt.getDoctorStaffId(),
                    "Appointments",
                    "Appointment Cancelled by Patient: " + patientDisplayName,
                    "Appointment on " + appt.getAppointmentDate() + " at " + appt.getAppointmentTime() + " was cancelled.",
                    "APPOINTMENT",
                    appt.getId(),
                    currentUser.getId(),
                    patientDisplayName
            );
        }
        auditService.log(currentUser.getId(), "PATIENT_APPOINTMENT_CANCELLED",
                "Patient cancelled appointment " + appt.getId());
        return toDto(appt, f);
    }

    @Transactional
    public AppointmentDto requestRescheduleAsPatient(
            AuthenticatedUser currentUser,
            String appointmentId,
            RescheduleAppointmentRequest req
    ) {
        HospitalAppointment appt = appointmentRepository.findByIdAndPatientUserId(appointmentId, currentUser.getId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Appointment not found."));
        if ("COMPLETED".equalsIgnoreCase(appt.getStatus()) || "CANCELLED".equalsIgnoreCase(appt.getStatus())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Cannot reschedule a " + appt.getStatus() + " appointment.");
        }

        String newDate = defaultIfBlank(req.appointmentDate(), appt.getAppointmentDate());
        String newTime = defaultIfBlank(req.appointmentTime(), appt.getAppointmentTime());
        HealthcareFacility f = facilityRepository.findById(appt.getHospitalId()).orElse(null);
        java.time.ZoneId hospitalZone = DoctorScheduleHelper.resolveZone(f != null ? f.getTimezone() : null);
        LocalDate parsedNewDate = parseIsoDateRequired(newDate, "appointmentDate");
        java.time.LocalTime parsedNewTime = parseStrictTimeRequired(newTime, "appointmentTime");
        validateFutureSlot(parsedNewDate, parsedNewTime, hospitalZone);
        final String normalizedNewDate = parsedNewDate.toString();
        final String normalizedNewTime = DoctorScheduleHelper.formatTime12h(parsedNewTime);
        newDate = normalizedNewDate;
        newTime = normalizedNewTime;

        if (appt.getDoctorStaffId() != null) {
            HospitalStaff doc = staffRepository.findByIdAndHospitalId(appt.getDoctorStaffId(), appt.getHospitalId()).orElse(null);
            if (doc != null) {
                final String currentApptId = appt.getId();
                List<HospitalAppointment> dayAppts = appointmentRepository
                        .findByDoctorStaffIdAndAppointmentDateAndStatusNotIn(doc.getId(), normalizedNewDate, INACTIVE_SLOT_STATUSES)
                        .stream().filter(a -> !a.getId().equals(currentApptId)).toList();
                var eval = doctorAvailabilityEngine.evaluate(f, doc, normalizedNewDate, normalizedNewTime, appt.getVisitType(), dayAppts);
                if (!eval.canAutoApprove() && eval.failureReason() != null) {
                    throw new ApiException(HttpStatus.BAD_REQUEST, "Requested reschedule slot unavailable: " + eval.failureReason());
                }
            }
        }
        assertNoSlotConflict(
                appt.getHospitalId(),
                newDate,
                newTime,
                appt.getDoctorStaffId(),
                appt.getDoctorName(),
                currentUser.getId(),
                appt.getId()
        );

        // Supersede any existing PENDING reschedule request for this appointment
        rescheduleRequestRepository
                .findFirstByAppointmentIdAndStatusOrderByCreatedAtDesc(appt.getId(), "PENDING")
                .ifPresent(prev -> {
                    prev.setStatus("CANCELLED");
                    rescheduleRequestRepository.save(prev);
                });

        // Preserve original CONFIRMED date, time, doctor, hospital, and status on the appointment!
        AppointmentRescheduleRequest reqRecord = new AppointmentRescheduleRequest();
        reqRecord.setAppointmentId(appt.getId());
        reqRecord.setHospitalId(appt.getHospitalId());
        reqRecord.setPatientUserId(currentUser.getId());
        reqRecord.setRequestedByRole("PATIENT");
        reqRecord.setOriginalDate(appt.getAppointmentDate());
        reqRecord.setOriginalTime(appt.getAppointmentTime());
        reqRecord.setRequestedDate(newDate);
        reqRecord.setRequestedTime(newTime);
        reqRecord.setRequestedDoctorStaffId(appt.getDoctorStaffId());
        reqRecord.setRequestedDoctorName(appt.getDoctorName());
        reqRecord.setRequestedRoomNumber(appt.getRoomNumber());
        reqRecord.setReason(cleanOptional(req.notes()));
        reqRecord.setStatus("PENDING");
        rescheduleRequestRepository.save(reqRecord);

        notifyPatient(
                currentUser.getId(),
                currentUser.getEmail(),
                "Reschedule Requested: " + (f != null ? f.getName() : "Maternity Hospital"),
                "Reschedule request submitted for " + newDate + " at " + newTime + ". Your original appointment ("
                        + appt.getAppointmentDate() + " at " + appt.getAppointmentTime() + ") remains " + appt.getStatus()
                        + " until the hospital reviews your request.",
                newTime
        );
        if (f != null) {
            Profile patientProfile = profileRepository.findByUserId(currentUser.getId()).orElse(null);
            String patientDisplayName = patientProfile != null && patientProfile.getFullName() != null
                    ? patientProfile.getFullName()
                    : currentUser.getEmail();
            notificationService.notifyHospitalCareTeam(
                    f.getId(),
                    "ALL",
                    appt.getDoctorStaffId(),
                    "Appointments",
                    "Reschedule Requested: " + patientDisplayName,
                    "Requested change from " + appt.getAppointmentDate() + " " + appt.getAppointmentTime()
                            + " to " + newDate + " at " + newTime + ".",
                    "APPOINTMENT",
                    appt.getId(),
                    currentUser.getId(),
                    patientDisplayName
            );
        }
        auditService.log(currentUser.getId(), "PATIENT_APPOINTMENT_RESCHEDULE_REQUESTED",
                "Patient requested reschedule for appointment " + appt.getId() + " to " + newDate + " " + newTime + " (original schedule preserved)");
        return toDto(appt, f);
    }

    public List<AppointmentDto> listHospitalAppointments(
            HealthcareFacility facility,
            String status,
            String date,
            String search
    ) {
        List<HospitalAppointment> all;
        if (status != null && !status.isBlank() && !"ALL".equalsIgnoreCase(status)) {
            String normalized = status.trim().toUpperCase();
            if ("REQUESTED".equals(normalized) || "PENDING".equals(normalized)) {
                all = appointmentRepository.findByHospitalIdAndStatusInOrderByAppointmentDateAscAppointmentTimeAsc(
                        facility.getId(), List.of("REQUESTED", "PENDING"));
            } else if ("RESCHEDULE_REQUESTED".equals(normalized) || "RESCHEDULED".equals(normalized)) {
                all = appointmentRepository.findByHospitalIdAndStatusInOrderByAppointmentDateAscAppointmentTimeAsc(
                        facility.getId(), List.of("RESCHEDULE_REQUESTED", "RESCHEDULED"));
            } else {
                all = appointmentRepository.findByHospitalIdAndStatusOrderByAppointmentDateAscAppointmentTimeAsc(
                        facility.getId(), normalized);
            }
        } else {
            all = appointmentRepository.findByHospitalIdOrderByAppointmentDateAscAppointmentTimeAsc(facility.getId());
        }

        String dateFilter = cleanOptional(date);
        String q = cleanOptional(search) != null ? search.trim().toLowerCase() : null;

        List<AppointmentDto> items = new ArrayList<>();
        for (HospitalAppointment a : all) {
            if (dateFilter != null && !dateFilter.equals(a.getAppointmentDate())) {
                continue;
            }
            AppointmentDto dto = toDto(a, facility);
            if (q != null) {
                String hay = (safe(dto.patientName()) + " " + safe(dto.patientEmail()) + " "
                        + safe(dto.doctorName()) + " " + safe(dto.purpose())).toLowerCase();
                if (!hay.contains(q)) continue;
            }
            items.add(dto);
        }
        return items;
    }

    public List<AppointmentDto> listHospitalPendingAppointments(HealthcareFacility facility) {
        return appointmentRepository
                .findByHospitalIdAndStatusInOrderByAppointmentDateAscAppointmentTimeAsc(
                        facility.getId(),
                        List.of("REQUESTED", "PENDING", "RESCHEDULE_REQUESTED")
                )
                .stream()
                .map(a -> toDto(a, facility))
                .toList();
    }

    public List<AppointmentDto> listHospitalTodayAppointments(HealthcareFacility facility) {
        String today = LocalDate.now(DoctorScheduleHelper.resolveZone(facility.getTimezone())).toString();
        return appointmentRepository
                .findByHospitalIdAndAppointmentDateOrderByAppointmentTimeAsc(facility.getId(), today)
                .stream()
                .map(a -> toDto(a, facility))
                .toList();
    }

    @Transactional
    public AppointmentDto createAsHospital(
            AuthenticatedUser actor,
            HealthcareFacility facility,
            HospitalCreateAppointmentRequest req
    ) {
        String patientUserId = cleanRequired(req.patientUserId(), "patientUserId");
        String appointmentDate = cleanRequired(req.appointmentDate(), "appointmentDate");
        String appointmentTime = cleanRequired(req.appointmentTime(), "appointmentTime");

        patientAccessRepository.findByHospitalIdAndPatientUserId(facility.getId(), patientUserId)
                .filter(g -> "GRANTED".equalsIgnoreCase(g.getConsentStatus()))
                .orElseThrow(() -> new ApiException(HttpStatus.FORBIDDEN, "Patient has not authorized this hospital."));

        MaternalPatient maternal = maternalPatientRepository.findByUserId(patientUserId).orElse(null);
        if (maternal != null && maternal.getAssignedHospitalId() != null && !facility.getId().equals(maternal.getAssignedHospitalId())) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Patient is assigned to another hospital (" + maternal.getAssignedHospitalName() + ").");
        }

        java.time.ZoneId hospitalZone = DoctorScheduleHelper.resolveZone(facility.getTimezone());
        LocalDate parsedDate = parseIsoDateRequired(appointmentDate, "appointmentDate");
        java.time.LocalTime parsedTime = parseStrictTimeRequired(appointmentTime, "appointmentTime");
        validateFutureSlot(parsedDate, parsedTime, hospitalZone);
        appointmentDate = parsedDate.toString();
        appointmentTime = DoctorScheduleHelper.formatTime12h(parsedTime);

        String doctorStaffId = cleanOptional(req.doctorStaffId());
        String doctorName = cleanOptional(req.doctorName());
        if (doctorStaffId != null) {
            HospitalStaff doc = staffRepository.findByIdAndHospitalId(doctorStaffId, facility.getId())
                    .orElseThrow(() -> new ApiException(HttpStatus.BAD_REQUEST, "Doctor not found in this hospital."));
            if (!Boolean.TRUE.equals(doc.getIsActive())) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "Doctor " + doc.getFullName() + " is currently inactive.");
            }
            if (doctorName == null) {
                doctorName = doc.getFullName();
            }
            List<HospitalAppointment> dayAppts = appointmentRepository.findByDoctorStaffIdAndAppointmentDateAndStatusNotIn(
                    doc.getId(), appointmentDate, INACTIVE_SLOT_STATUSES);
            var eval = doctorAvailabilityEngine.evaluate(facility, doc, appointmentDate, appointmentTime, req.visitType(), dayAppts);
            if (!eval.canAutoApprove() && eval.failureReason() != null) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "Cannot schedule unavailable slot: " + eval.failureReason());
            }
        }

        assertNoSlotConflict(facility.getId(), appointmentDate, appointmentTime, doctorStaffId, doctorName, patientUserId, null);

        String status = normalizeStatus(defaultIfBlank(req.status(), "CONFIRMED"));
        HospitalAppointment appt = new HospitalAppointment();
        appt.setHospitalId(facility.getId());
        appt.setPatientUserId(patientUserId);
        appt.setDoctorStaffId(doctorStaffId);
        appt.setDoctorName(doctorName);
        appt.setAppointmentDate(appointmentDate);
        appt.setAppointmentTime(appointmentTime);
        appt.setTimezone(hospitalZone.getId());
        appt.setScheduledAtUtc(java.time.ZonedDateTime.of(parsedDate, parsedTime, hospitalZone).toInstant());
        appt.setVisitType(defaultIfBlank(req.visitType(), "ANTENATAL_CHECKUP"));
        appt.setPurpose(defaultIfBlank(req.purpose(), "Scheduled Antenatal Visit"));
        appt.setStatus(status);
        appt.setRoomNumber(cleanOptional(req.roomNumber()));
        appt.setNotes(cleanOptional(req.notes()));
        appt = appointmentRepository.save(appt);

        final HospitalAppointment saved = appt;
        final String finalCreatedDate = appointmentDate;
        final String finalCreatedTime = appointmentTime;
        String scheduledPatientName = profileRepository.findByUserId(patientUserId)
                .map(Profile::getFullName)
                .orElse("Patient");
        userRepository.findById(patientUserId).ifPresent(pu -> notifyPatient(
                pu.getId(),
                pu.getEmail(),
                "New Appointment Scheduled: " + facility.getName(),
                saved.getPurpose() + " on " + finalCreatedDate + " at " + finalCreatedTime + ".",
                finalCreatedTime
        ));
        notificationService.notifyHospitalCareTeam(
                facility.getId(),
                "ALL",
                doctorStaffId,
                "Appointments",
                "Appointment Scheduled: " + scheduledPatientName,
                saved.getPurpose() + " on " + appointmentDate + " at " + appointmentTime + (doctorName != null ? " with " + doctorName : "") + ".",
                "APPOINTMENT",
                saved.getId(),
                actor.getId(),
                facility.getName()
        );
        auditService.log(actor.getId(), "HOSPITAL_APPOINTMENT_CREATED",
                "Scheduled appointment " + saved.getId() + " for patient " + patientUserId);

        return toDto(saved, facility);
    }

    @Transactional
    public AppointmentDto updateStatusAsHospital(
            AuthenticatedUser actor,
            HealthcareFacility facility,
            String appointmentId,
            UpdateAppointmentStatusRequest req
    ) {
        HospitalAppointment appt = appointmentRepository.findByIdAndHospitalId(appointmentId, facility.getId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Appointment not found."));

        String targetDate = cleanOptional(req.appointmentDate()) != null ? req.appointmentDate().trim() : appt.getAppointmentDate();
        String targetTime = cleanOptional(req.appointmentTime()) != null ? req.appointmentTime().trim() : appt.getAppointmentTime();
        String targetDoctorId = req.doctorStaffId() != null ? cleanOptional(req.doctorStaffId()) : appt.getDoctorStaffId();
        String targetDoctorName = req.doctorName() != null ? cleanOptional(req.doctorName()) : appt.getDoctorName();

        String newStatus = cleanOptional(req.status()) != null ? normalizeStatus(req.status()) : appt.getStatus();
        boolean slotChanged = !targetDate.equals(appt.getAppointmentDate()) || !targetTime.equals(appt.getAppointmentTime());

        // Guard critical integrity rule: if a CONFIRMED appointment has an active PENDING patient reschedule request
        // and the hospital invokes Confirm/Reject on the status endpoint without specifying a slot change,
        // apply that decision ONLY to the reschedule request without cancelling the CONFIRMED original appointment!
        if (!slotChanged && "CONFIRMED".equalsIgnoreCase(appt.getStatus())
                && ("REJECTED".equals(newStatus) || "CONFIRMED".equals(newStatus))) {
            var pendingReschedOpt = rescheduleRequestRepository
                    .findFirstByAppointmentIdAndStatusOrderByCreatedAtDesc(appt.getId(), "PENDING");
            if (pendingReschedOpt.isPresent() && "PATIENT".equalsIgnoreCase(pendingReschedOpt.get().getRequestedByRole())) {
                String decision = "CONFIRMED".equals(newStatus) ? "APPROVE" : "REJECT";
                return reviewRescheduleAsHospital(actor, facility, appt.getId(), decision, cleanOptional(req.notes()), cleanOptional(req.notes()));
            }
        }
        java.time.ZoneId hospitalZone = DoctorScheduleHelper.resolveZone(facility.getTimezone());
        if (slotChanged || ("RESCHEDULE_REQUESTED".equals(newStatus) && !INACTIVE_SLOT_STATUSES.contains(newStatus))) {
            LocalDate parsedTargetDate = parseIsoDateRequired(targetDate, "appointmentDate");
            java.time.LocalTime parsedTargetTime = parseStrictTimeRequired(targetTime, "appointmentTime");
            validateFutureSlot(parsedTargetDate, parsedTargetTime, hospitalZone);
            final String finalTargetDate = parsedTargetDate.toString();
            final String finalTargetTime = DoctorScheduleHelper.formatTime12h(parsedTargetTime);
            targetDate = finalTargetDate;
            targetTime = finalTargetTime;
            appt.setTimezone(hospitalZone.getId());
            appt.setScheduledAtUtc(java.time.ZonedDateTime.of(parsedTargetDate, parsedTargetTime, hospitalZone).toInstant());
            if (targetDoctorId != null) {
                HospitalStaff doc = staffRepository.findByIdAndHospitalId(targetDoctorId, facility.getId()).orElse(null);
                if (doc != null) {
                    final String currentApptId = appt.getId();
                    List<HospitalAppointment> dayAppts = appointmentRepository
                            .findByDoctorStaffIdAndAppointmentDateAndStatusNotIn(doc.getId(), finalTargetDate, INACTIVE_SLOT_STATUSES)
                            .stream().filter(a -> !a.getId().equals(currentApptId)).toList();
                    var eval = doctorAvailabilityEngine.evaluate(facility, doc, finalTargetDate, finalTargetTime, appt.getVisitType(), dayAppts);
                    if (!eval.canAutoApprove() && eval.failureReason() != null) {
                        throw new ApiException(HttpStatus.BAD_REQUEST, "Selected slot is unavailable: " + eval.failureReason());
                    }
                }
            }
        }
        if ((slotChanged || "CONFIRMED".equals(newStatus)) && !INACTIVE_SLOT_STATUSES.contains(newStatus)) {
            assertNoSlotConflict(
                    facility.getId(),
                    targetDate,
                    targetTime,
                    targetDoctorId,
                    targetDoctorName,
                    appt.getPatientUserId(),
                    appt.getId()
            );
        }

        appt.setStatus(newStatus);
        appt.setAppointmentDate(targetDate);
        appt.setAppointmentTime(targetTime);
        appt.setDoctorStaffId(targetDoctorId);
        appt.setDoctorName(targetDoctorName);
        if (req.roomNumber() != null) appt.setRoomNumber(cleanOptional(req.roomNumber()));
        if (req.notes() != null) appt.setNotes(cleanOptional(req.notes()));
        appt = appointmentRepository.save(appt);

        final HospitalAppointment saved = appt;
        userRepository.findById(appt.getPatientUserId()).ifPresent(pu -> notifyPatient(
                pu.getId(),
                pu.getEmail(),
                "Appointment " + saved.getStatus() + ": " + facility.getName(),
                "Your visit on " + saved.getAppointmentDate() + " at " + saved.getAppointmentTime()
                        + " is now " + saved.getStatus()
                        + (saved.getDoctorName() != null ? " with " + saved.getDoctorName() : "") + ".",
                saved.getAppointmentTime()
        ));
        String targetPatientName = profileRepository.findByUserId(saved.getPatientUserId())
                .map(Profile::getFullName)
                .orElse("Patient");
        notificationService.notifyHospitalCareTeam(
                facility.getId(),
                "ALL",
                saved.getDoctorStaffId(),
                "Appointments",
                "Appointment " + saved.getStatus() + ": " + targetPatientName,
                "Visit on " + saved.getAppointmentDate() + " at " + saved.getAppointmentTime()
                        + " updated to " + saved.getStatus() + ".",
                "APPOINTMENT",
                saved.getId(),
                actor.getId(),
                facility.getName()
        );

        // Trigger real-time cross-platform notifications based on transition
        if ("CONFIRMED".equalsIgnoreCase(newStatus)) {
            notificationService.onHospitalAcceptedAppointment(saved, facility.getName(), saved.getDoctorName());
        } else if ("REJECTED".equalsIgnoreCase(newStatus)) {
            notificationService.onHospitalRejectedAppointment(saved, facility.getName(), saved.getNotes());
        } else if ("RESCHEDULE_REQUESTED".equalsIgnoreCase(newStatus)) {
            notificationService.onHospitalRescheduledAppointment(saved, facility.getName(), saved.getAppointmentDate(), saved.getAppointmentTime());
        }
        auditService.log(actor.getId(), "HOSPITAL_APPOINTMENT_UPDATED",
                "Updated appointment " + saved.getId() + " to " + saved.getStatus());

        return toDto(saved, facility);
    }

    @Transactional
    public AppointmentDto reviewRescheduleAsHospital(
            AuthenticatedUser actor,
            HealthcareFacility facility,
            String appointmentId,
            String action,
            String rejectionReason,
            String notes
    ) {
        HospitalAppointment appt = appointmentRepository.findByIdAndHospitalId(appointmentId, facility.getId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Appointment not found."));
        AppointmentRescheduleRequest reqRecord = rescheduleRequestRepository
                .findFirstByAppointmentIdAndStatusOrderByCreatedAtDesc(appointmentId, "PENDING")
                .orElseThrow(() -> new ApiException(HttpStatus.BAD_REQUEST, "No pending reschedule request exists for this appointment."));

        String normalizedAction = cleanRequired(action, "action").toUpperCase();
        if (!"APPROVE".equals(normalizedAction) && !"REJECT".equals(normalizedAction)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "action must be APPROVE or REJECT.");
        }

        java.time.ZoneId hospitalZone = DoctorScheduleHelper.resolveZone(facility.getTimezone());
        if ("APPROVE".equals(normalizedAction)) {
            LocalDate parsedDate = parseIsoDateRequired(reqRecord.getRequestedDate(), "requestedDate");
            java.time.LocalTime parsedTime = parseStrictTimeRequired(reqRecord.getRequestedTime(), "requestedTime");
            validateFutureSlot(parsedDate, parsedTime, hospitalZone);
            String finalDate = parsedDate.toString();
            String finalTime = DoctorScheduleHelper.formatTime12h(parsedTime);

            String targetDoctorId = reqRecord.getRequestedDoctorStaffId() != null
                    ? reqRecord.getRequestedDoctorStaffId()
                    : appt.getDoctorStaffId();
            String targetDoctorName = reqRecord.getRequestedDoctorName() != null
                    ? reqRecord.getRequestedDoctorName()
                    : appt.getDoctorName();

            if (targetDoctorId != null) {
                HospitalStaff doc = staffRepository.findByIdAndHospitalId(targetDoctorId, facility.getId()).orElse(null);
                if (doc != null) {
                    final String currentApptId = appt.getId();
                    List<HospitalAppointment> dayAppts = appointmentRepository
                            .findByDoctorStaffIdAndAppointmentDateAndStatusNotIn(doc.getId(), finalDate, INACTIVE_SLOT_STATUSES)
                            .stream().filter(a -> !a.getId().equals(currentApptId)).toList();
                    var eval = doctorAvailabilityEngine.evaluate(facility, doc, finalDate, finalTime, appt.getVisitType(), dayAppts);
                    if (!eval.canAutoApprove() && eval.failureReason() != null) {
                        throw new ApiException(HttpStatus.BAD_REQUEST, "Requested reschedule slot is no longer available: " + eval.failureReason());
                    }
                }
            }

            assertNoSlotConflict(
                    facility.getId(),
                    finalDate,
                    finalTime,
                    targetDoctorId,
                    targetDoctorName,
                    appt.getPatientUserId(),
                    appt.getId()
            );

            appt.setAppointmentDate(finalDate);
            appt.setAppointmentTime(finalTime);
            appt.setTimezone(hospitalZone.getId());
            appt.setScheduledAtUtc(java.time.ZonedDateTime.of(parsedDate, parsedTime, hospitalZone).toInstant());
            appt.setStatus("CONFIRMED");
            if (reqRecord.getRequestedDoctorStaffId() != null) appt.setDoctorStaffId(reqRecord.getRequestedDoctorStaffId());
            if (reqRecord.getRequestedDoctorName() != null) appt.setDoctorName(reqRecord.getRequestedDoctorName());
            if (reqRecord.getRequestedRoomNumber() != null) appt.setRoomNumber(reqRecord.getRequestedRoomNumber());
            if (cleanOptional(notes) != null) appt.setNotes(cleanOptional(notes));
            appt = appointmentRepository.save(appt);

            reqRecord.setStatus("APPROVED");
            reqRecord.setReviewedByUserId(actor.getId());
            reqRecord.setReviewedAt(Instant.now());
            rescheduleRequestRepository.save(reqRecord);

            userRepository.findById(appt.getPatientUserId()).ifPresent(pu -> notifyPatient(
                    pu.getId(),
                    pu.getEmail(),
                    "Reschedule Approved: " + facility.getName(),
                    "Your reschedule request has been approved. Your confirmed appointment is now on "
                            + finalDate + " at " + finalTime + ".",
                    finalTime
            ));
            auditService.log(actor.getId(), "HOSPITAL_RESCHEDULE_APPROVED",
                    "Approved reschedule for appointment " + appt.getId() + " -> " + finalDate + " " + finalTime);
        } else {
            String reasonMsg = cleanOptional(rejectionReason) != null ? cleanOptional(rejectionReason) : cleanOptional(notes);
            reqRecord.setStatus("REJECTED");
            reqRecord.setRejectionReason(reasonMsg);
            reqRecord.setReviewedByUserId(actor.getId());
            reqRecord.setReviewedAt(Instant.now());
            rescheduleRequestRepository.save(reqRecord);

            // Critically preserve the original CONFIRMED appointment date, time, doctor, and hospital unchanged!
            final HospitalAppointment preserved = appt;
            userRepository.findById(preserved.getPatientUserId()).ifPresent(pu -> notifyPatient(
                    pu.getId(),
                    pu.getEmail(),
                    "Reschedule Rejected — Original Appointment Preserved",
                    "Your reschedule request for " + reqRecord.getRequestedDate() + " at " + reqRecord.getRequestedTime()
                            + " was declined" + (reasonMsg != null ? " (" + reasonMsg + ")" : "")
                            + ". Your original " + preserved.getStatus() + " appointment on " + preserved.getAppointmentDate()
                            + " at " + preserved.getAppointmentTime() + " remains active.",
                    preserved.getAppointmentTime()
            ));
            auditService.log(actor.getId(), "HOSPITAL_RESCHEDULE_REJECTED",
                    "Rejected reschedule request for appointment " + preserved.getId() + "; original appointment preserved ("
                            + preserved.getAppointmentDate() + " " + preserved.getAppointmentTime() + ")");
        }

        return toDto(appt, facility);
    }

    @Transactional
    public AppointmentDto respondToRescheduleAsPatient(
            AuthenticatedUser currentUser,
            String appointmentId,
            String action,
            String notes
    ) {
        HospitalAppointment appt = appointmentRepository.findById(appointmentId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Appointment not found."));

        if (!appt.getPatientUserId().equals(currentUser.getId())) {
            throw new ApiException(HttpStatus.FORBIDDEN, "You are not authorized to respond to this appointment.");
        }

        if (!"RESCHEDULE_REQUESTED".equalsIgnoreCase(appt.getStatus())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Appointment is not currently awaiting a reschedule response.");
        }

        boolean accepted = "ACCEPT".equalsIgnoreCase(action);
        String newStatus = accepted ? "CONFIRMED" : "CANCELLED";
        appt.setStatus(newStatus);
        if (notes != null && !notes.isBlank()) {
            appt.setNotes(appt.getNotes() != null ? appt.getNotes() + " | Patient: " + notes : "Patient: " + notes);
        }
        appt.setUpdatedAt(Instant.now());
        HospitalAppointment saved = appointmentRepository.save(appt);

        HealthcareFacility facility = facilityRepository.findById(saved.getHospitalId()).orElse(null);
        String patientName = profileRepository.findByUserId(currentUser.getId())
                .map(Profile::getFullName)
                .orElse(currentUser.getEmail());

        // Notify Hospital Staff in real-time
        notificationService.onPatientRescheduleResponse(saved, accepted, patientName, notes);

        auditService.log(currentUser.getId(), "PATIENT_APPOINTMENT_RESCHEDULE_RESPONSE",
                "Patient responded " + action + " to appointment " + saved.getId());

        return toDto(saved, facility);
    }

    @Transactional
    public AppointmentDto rescheduleAsHospital(
            AuthenticatedUser actor,
            HealthcareFacility facility,
            String appointmentId,
            RescheduleAppointmentRequest req
    ) {
        String newDate = cleanRequired(req.appointmentDate(), "appointmentDate");
        String newTime = cleanRequired(req.appointmentTime(), "appointmentTime");
        return updateStatusAsHospital(
                actor,
                facility,
                appointmentId,
                new UpdateAppointmentStatusRequest(
                        "RESCHEDULE_REQUESTED",
                        newDate,
                        newTime,
                        req.doctorStaffId(),
                        req.doctorName(),
                        req.roomNumber(),
                        req.notes()
                )
        );
    }

    private void assertNoSlotConflict(
            String hospitalId,
            String date,
            String time,
            String doctorStaffId,
            String doctorName,
            String patientUserId,
            String excludeAppointmentId
    ) {
        List<HospitalAppointment> existing = appointmentRepository.lockActiveSlotBookings(hospitalId, date, time);
        HospitalAppointment conflict = findMatchingConflict(existing, time, doctorStaffId, doctorName, excludeAppointmentId);
        if (conflict != null) {
            throw new ApiException(HttpStatus.CONFLICT, "This time slot is already booked. Please select another slot.");
        }
        if (patientUserId != null) {
            boolean patientBusy = existing.stream().anyMatch(a ->
                    (excludeAppointmentId == null || !excludeAppointmentId.equals(a.getId()))
                            && patientUserId.equals(a.getPatientUserId()));
            if (patientBusy) {
                throw new ApiException(HttpStatus.CONFLICT, "You already have an appointment booked for this date and time.");
            }
        }
    }

    private HospitalAppointment findMatchingConflict(
            List<HospitalAppointment> candidates,
            String slotTime,
            String doctorStaffId,
            String doctorName,
            String excludeId
    ) {
        for (HospitalAppointment a : candidates) {
            if (excludeId != null && excludeId.equals(a.getId())) continue;
            if (!slotTime.equalsIgnoreCase(a.getAppointmentTime())) continue;
            if (doctorStaffId != null && a.getDoctorStaffId() != null) {
                if (doctorStaffId.equals(a.getDoctorStaffId())) return a;
                continue;
            }
            if (doctorName != null && a.getDoctorName() != null) {
                if (doctorName.equalsIgnoreCase(a.getDoctorName())) return a;
                continue;
            }
            if ((doctorStaffId == null && doctorName == null) || (a.getDoctorStaffId() == null && a.getDoctorName() == null)) {
                return a;
            }
        }
        return null;
    }

    private void upsertHospitalAccess(String hospitalId, String patientUserId, String source) {
        HospitalPatientAccess access = patientAccessRepository
                .findByHospitalIdAndPatientUserId(hospitalId, patientUserId)
                .orElseGet(HospitalPatientAccess::new);
        access.setHospitalId(hospitalId);
        access.setPatientUserId(patientUserId);
        access.setAccessSource(source);
        access.setConsentStatus("GRANTED");
        access.setShareMedicalRecords(true);
        access.setSharePregnancyTimeline(true);
        access.setRevokedAt(null);
        if (access.getGrantedAt() == null) {
            access.setGrantedAt(Instant.now());
        }
        patientAccessRepository.save(access);
    }

    private void notifyPatient(String userId, String email, String title, String message, String scheduledTime) {
        String safeEmail = (email != null && !email.isBlank())
                ? email.trim().toLowerCase()
                : ("mobile-" + (userId != null ? userId : "user") + "@mobile.local");
        HealthNotification notif = new HealthNotification();
        notif.setUserId(userId);
        notif.setUserEmail(safeEmail);
        notif.setType("APPOINTMENT");
        notif.setTitle(title);
        notif.setMessage(message);
        notif.setScheduledTime(scheduledTime);
        notificationRepository.save(notif);

        // Also record in central notification table
        notificationService.notifyPatient(
                userId,
                safeEmail,
                "Appointments",
                title,
                message,
                "APPOINTMENT",
                null,
                null,
                null
        );
    }

    private AppointmentDto toDto(HospitalAppointment a, HealthcareFacility f) {
        User pu = userRepository.findById(a.getPatientUserId()).orElse(null);
        Profile prof = pu != null ? profileRepository.findByUserId(pu.getId()).orElse(null) : null;
        MaternalPatient mat = pu != null ? maternalPatientRepository.findByUserId(pu.getId()).orElse(null) : null;
        String patientName = mat != null && mat.getPatientName() != null
                ? mat.getPatientName()
                : (prof != null && prof.getFullName() != null ? prof.getFullName()
                        : (pu != null ? (pu.getEmail() != null ? pu.getEmail() : pu.getPhone()) : "Patient"));

        String effectiveTimezone = a.getTimezone() != null && !a.getTimezone().isBlank()
                ? a.getTimezone()
                : DoctorScheduleHelper.resolveZone(f != null ? f.getTimezone() : null).getId();

        AppointmentRescheduleRequest latestResched = rescheduleRequestRepository
                .findFirstByAppointmentIdOrderByCreatedAtDesc(a.getId())
                .orElse(null);
        String reschedStatus = null;
        String pendingId = null;
        String pendingDate = null;
        String pendingTime = null;
        String pendingReason = null;
        String rejectionReason = null;
        if (latestResched != null) {
            if ("PENDING".equalsIgnoreCase(latestResched.getStatus())) {
                reschedStatus = "RESCHEDULE_REQUEST_PENDING";
                pendingId = latestResched.getId();
                pendingDate = latestResched.getRequestedDate();
                pendingTime = latestResched.getRequestedTime();
                pendingReason = latestResched.getReason();
            } else {
                reschedStatus = latestResched.getStatus();
                rejectionReason = latestResched.getRejectionReason();
            }
        }

        return new AppointmentDto(
                a.getId(),
                a.getHospitalId(),
                f != null ? f.getName() : "Maternity Hospital",
                f != null ? f.getCity() : null,
                f != null ? f.getLocation() : null,
                a.getPatientUserId(),
                patientName,
                pu != null ? pu.getEmail() : null,
                prof != null ? prof.getPhone() : null,
                mat != null ? mat.getGestationalWeeks() : null,
                mat != null ? mat.getTrimester() : null,
                a.getDoctorStaffId(),
                a.getDoctorName(),
                a.getAppointmentDate(),
                a.getAppointmentTime(),
                a.getVisitType(),
                a.getPurpose(),
                a.getStatus(),
                a.getRoomNumber(),
                a.getNotes(),
                a.getApprovalType(),
                a.getFailureReason(),
                effectiveTimezone,
                a.getScheduledAtUtc(),
                a.getCreatedAt(),
                a.getUpdatedAt(),
                reschedStatus,
                pendingId,
                pendingDate,
                pendingTime,
                pendingReason,
                rejectionReason
        );
    }

    private String normalizeStatus(String raw) {
        String upper = raw.trim().toUpperCase();
        if (!VALID_STATUSES.contains(upper)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Unsupported appointment status: " + raw);
        }
        return upper;
    }

    private static String cleanRequired(String val, String field) {
        if (val == null || val.isBlank()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, field + " is required.");
        }
        return val.trim();
    }

    private static String cleanOptional(String val) {
        return (val == null || val.isBlank()) ? null : val.trim();
    }

    private static String defaultIfBlank(String val, String fallback) {
        return (val == null || val.isBlank()) ? fallback : val.trim();
    }

    public Map<String, Object> getDoctorSchedule(String hospitalId, String doctorStaffId) {
        HealthcareFacility facility = facilityRepository.findById(hospitalId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Hospital facility not found."));
        HospitalStaff staff = staffRepository.findByIdAndHospitalId(doctorStaffId, hospitalId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Doctor not found in this hospital."));
        DoctorScheduleHelper.DoctorScheduleConfig config = doctorAvailabilityEngine.parseConfig(staff);
        Map<String, Object> res = doctorAvailabilityEngine.configToMap(config);
        res.put("doctorId", staff.getId());
        res.put("doctorName", staff.getFullName());
        res.put("department", staff.getDepartment());
        res.put("specialization", staff.getSpecialization());
        res.put("staffRole", staff.getStaffRole());
        res.put("isActive", staff.getIsActive() != null ? staff.getIsActive() : true);
        res.put("hospitalId", hospitalId);
        res.put("hospitalName", facility.getName());
        return res;
    }

    @Transactional
    public Map<String, Object> updateDoctorSchedule(String hospitalId, String doctorStaffId, Map<String, Object> body) {
        HealthcareFacility facility = facilityRepository.findById(hospitalId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Hospital facility not found."));
        HospitalStaff staff = staffRepository.findByIdAndHospitalId(doctorStaffId, hospitalId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Doctor not found in this hospital."));

        if (body.containsKey("isActive")) {
            Object activeVal = body.get("isActive");
            if (activeVal instanceof Boolean b) {
                staff.setIsActive(b);
            } else if (activeVal != null) {
                staff.setIsActive(Boolean.parseBoolean(activeVal.toString()));
            }
        }

        DoctorScheduleHelper.DoctorScheduleConfig existing = doctorAvailabilityEngine.parseConfig(staff);
        Map<String, Object> merged = new LinkedHashMap<>(doctorAvailabilityEngine.configToMap(existing));
        merged.putAll(body);
        DoctorScheduleHelper.DoctorScheduleConfig config = doctorAvailabilityEngine.toConfigFromMap(merged);
        Map<String, Object> configMap = doctorAvailabilityEngine.configToMap(config);
        try {
            staff.setScheduleJson(jsonUtils.toJson(configMap));
        } catch (Exception ex) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Failed to serialize doctor schedule: " + ex.getMessage());
        }
        staffRepository.save(staff);

        auditService.log(resolveActorId(facility, staff), "DOCTOR_SCHEDULE_UPDATED",
                "Updated availability schedule for Dr. " + staff.getFullName() + " (" + staff.getId() + ")");

        Map<String, Object> res = new LinkedHashMap<>(configMap);
        res.put("doctorId", staff.getId());
        res.put("doctorName", staff.getFullName());
        res.put("department", staff.getDepartment());
        res.put("specialization", staff.getSpecialization());
        res.put("staffRole", staff.getStaffRole());
        res.put("isActive", staff.getIsActive() != null ? staff.getIsActive() : true);
        res.put("hospitalId", hospitalId);
        res.put("hospitalName", facility.getName());
        return res;
    }

    @Transactional
    public Map<String, Object> addDoctorLeave(String hospitalId, String doctorStaffId, String date, boolean isEmergency, String reason) {
        HealthcareFacility facility = facilityRepository.findById(hospitalId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Hospital facility not found."));
        HospitalStaff staff = staffRepository.findByIdAndHospitalId(doctorStaffId, hospitalId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Doctor not found in this hospital."));
        java.time.ZoneId hospitalZone = DoctorScheduleHelper.resolveZone(facility.getTimezone());
        LocalDate leaveDate = parseIsoDateRequired(date, "date");
        if (leaveDate.isBefore(LocalDate.now(hospitalZone))) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Leave dates cannot be scheduled in the past.");
        }
        String normalizedDate = leaveDate.toString();
        DoctorScheduleHelper.DoctorScheduleConfig config = doctorAvailabilityEngine.parseConfig(staff);

        List<String> plannedLeaves = new ArrayList<>(config.plannedLeaveDates());
        List<String> emergencyLeaves = new ArrayList<>(config.emergencyLeaveDates());
        if (isEmergency) {
            if (!emergencyLeaves.contains(normalizedDate)) {
                emergencyLeaves.add(normalizedDate);
            }
        } else {
            if (!plannedLeaves.contains(normalizedDate)) {
                plannedLeaves.add(normalizedDate);
            }
        }

        DoctorScheduleHelper.DoctorScheduleConfig updated = new DoctorScheduleHelper.DoctorScheduleConfig(
                config.workingDays(),
                config.dailyStartTime(),
                config.dailyEndTime(),
                config.workingSessions(),
                config.breakTimings(),
                config.weeklyOffDays(),
                plannedLeaves,
                emergencyLeaves,
                config.temporaryUnavailablePeriods(),
                config.consultationDuration(),
                config.bufferTime(),
                config.maxDailyAppointments(),
                config.maxAppointmentsPerPeriod(),
                config.supportedConsultationTypes()
        );

        Map<String, Object> configMap = doctorAvailabilityEngine.configToMap(updated);
        staff.setScheduleJson(jsonUtils.toJson(configMap));
        staffRepository.save(staff);

        auditService.log(resolveActorId(facility, staff), "DOCTOR_LEAVE_ADDED",
                (isEmergency ? "Emergency" : "Planned") + " leave added for Dr. " + staff.getFullName() + " on " + normalizedDate + (reason != null ? ": " + reason : ""));

        return getDoctorSchedule(hospitalId, doctorStaffId);
    }

    @Transactional
    public Map<String, Object> blockDoctorSlot(String hospitalId, String doctorStaffId, String date, String startTime, String endTime, String reason) {
        HealthcareFacility facility = facilityRepository.findById(hospitalId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Hospital facility not found."));
        HospitalStaff staff = staffRepository.findByIdAndHospitalId(doctorStaffId, hospitalId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Doctor not found in this hospital."));
        java.time.ZoneId hospitalZone = DoctorScheduleHelper.resolveZone(facility.getTimezone());
        LocalDate blockDate = parseIsoDateRequired(date, "date");
        if (blockDate.isBefore(LocalDate.now(hospitalZone))) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Blocked periods cannot be added for past dates.");
        }
        java.time.LocalTime parsedStart = parseStrictTimeRequired(startTime, "startTime");
        java.time.LocalTime parsedEnd = parseStrictTimeRequired(endTime, "endTime");
        if (!parsedStart.isBefore(parsedEnd)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Block endTime must be after startTime.");
        }
        String normalizedDate = blockDate.toString();
        String fmtStart = DoctorScheduleHelper.formatTime12h(parsedStart);
        String fmtEnd = DoctorScheduleHelper.formatTime12h(parsedEnd);

        DoctorScheduleHelper.DoctorScheduleConfig config = doctorAvailabilityEngine.parseConfig(staff);

        List<DoctorScheduleHelper.BlockedPeriod> blocks = new ArrayList<>(config.temporaryUnavailablePeriods());
        blocks.add(new DoctorScheduleHelper.BlockedPeriod(normalizedDate, fmtStart, fmtEnd, reason != null ? reason : "Unavailable"));

        DoctorScheduleHelper.DoctorScheduleConfig updated = new DoctorScheduleHelper.DoctorScheduleConfig(
                config.workingDays(),
                config.dailyStartTime(),
                config.dailyEndTime(),
                config.workingSessions(),
                config.breakTimings(),
                config.weeklyOffDays(),
                config.plannedLeaveDates(),
                config.emergencyLeaveDates(),
                blocks,
                config.consultationDuration(),
                config.bufferTime(),
                config.maxDailyAppointments(),
                config.maxAppointmentsPerPeriod(),
                config.supportedConsultationTypes()
        );

        Map<String, Object> configMap = doctorAvailabilityEngine.configToMap(updated);
        staff.setScheduleJson(jsonUtils.toJson(configMap));
        staffRepository.save(staff);

        auditService.log(resolveActorId(facility, staff), "DOCTOR_SLOT_BLOCKED",
                "Blocked slot on " + normalizedDate + " " + fmtStart + "-" + fmtEnd + " for Dr. " + staff.getFullName() + (reason != null ? ": " + reason : ""));

        return getDoctorSchedule(hospitalId, doctorStaffId);
    }

    public List<AppointmentApprovalAudit> getAppointmentAudits(String hospitalId, String appointmentId) {
        HospitalAppointment appt = appointmentRepository.findByIdAndHospitalId(appointmentId, hospitalId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Appointment not found."));
        return auditRepository.findByAppointmentIdOrderByCreatedAtDesc(appt.getId());
    }

    public List<AppointmentApprovalAudit> getPatientAppointmentAudits(String patientUserId, String appointmentId) {
        HospitalAppointment appt = appointmentRepository.findByIdAndPatientUserId(appointmentId, patientUserId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Appointment not found."));
        return auditRepository.findByAppointmentIdOrderByCreatedAtDesc(appt.getId());
    }

    public Map<String, Object> getAlternatives(String hospitalId, String doctorStaffId, String date, String visitType) {
        HealthcareFacility facility = facilityRepository.findById(hospitalId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Hospital facility not found."));
        java.time.ZoneId hospitalZone = DoctorScheduleHelper.resolveZone(facility.getTimezone());
        LocalDate todayInZone = LocalDate.now(hospitalZone);
        LocalDate targetDate;
        try {
            targetDate = LocalDate.parse(date);
            if (targetDate.isBefore(todayInZone)) {
                targetDate = todayInZone;
            }
        } catch (Exception ex) {
            targetDate = todayInZone;
        }
        String targetDateStr = targetDate.toString();

        List<HospitalStaff> allDoctors = staffRepository.findByHospitalIdAndStaffRoleAndIsActiveTrueOrderByFullNameAsc(hospitalId, "DOCTOR");

        List<Map<String, Object>> altDoctors = new ArrayList<>();
        for (HospitalStaff doc : allDoctors) {
            if (doctorStaffId != null && doc.getId().equalsIgnoreCase(doctorStaffId)) {
                continue; // Skip requested doctor for alt doctor list
            }
            List<HospitalAppointment> docBookings = appointmentRepository.findByDoctorStaffIdAndAppointmentDateAndStatusNotIn(
                    doc.getId(), targetDateStr, INACTIVE_SLOT_STATUSES);
            DoctorScheduleHelper.DoctorScheduleConfig cfg = doctorAvailabilityEngine.parseConfig(doc);
            List<DoctorScheduleHelper.GeneratedSlot> slots = DoctorScheduleHelper.generateSlotsForDate(
                    cfg, targetDateStr, docBookings, hospitalZone);
            List<DoctorScheduleHelper.GeneratedSlot> availableSlots = slots.stream().filter(DoctorScheduleHelper.GeneratedSlot::available).toList();
            if (!availableSlots.isEmpty()) {
                Map<String, Object> docMap = new LinkedHashMap<>();
                docMap.put("doctorId", doc.getId());
                docMap.put("doctorName", doc.getFullName());
                docMap.put("specialization", doc.getSpecialization());
                docMap.put("department", doc.getDepartment());
                docMap.put("availableSlotsCount", availableSlots.size());
                docMap.put("slots", availableSlots);
                altDoctors.add(docMap);
            }
        }

        List<Map<String, Object>> nextDates = new ArrayList<>();
        HospitalStaff requestedDoctor = doctorStaffId != null
                ? staffRepository.findByIdAndHospitalId(doctorStaffId, hospitalId).orElse(null)
                : null;

        if (requestedDoctor != null && (requestedDoctor.getIsActive() == null || requestedDoctor.getIsActive())) {
            DoctorScheduleHelper.DoctorScheduleConfig cfg = doctorAvailabilityEngine.parseConfig(requestedDoctor);
            for (int i = 1; i <= 14 && nextDates.size() < 5; i++) {
                LocalDate checkDate = targetDate.plusDays(i);
                String checkDateStr = checkDate.toString();
                List<HospitalAppointment> docBookings = appointmentRepository.findByDoctorStaffIdAndAppointmentDateAndStatusNotIn(
                        requestedDoctor.getId(), checkDateStr, INACTIVE_SLOT_STATUSES);
                List<DoctorScheduleHelper.GeneratedSlot> slots = DoctorScheduleHelper.generateSlotsForDate(
                        cfg, checkDateStr, docBookings, hospitalZone);
                List<DoctorScheduleHelper.GeneratedSlot> avail = slots.stream().filter(DoctorScheduleHelper.GeneratedSlot::available).toList();
                if (!avail.isEmpty()) {
                    Map<String, Object> item = new LinkedHashMap<>();
                    item.put("date", checkDateStr);
                    item.put("dayOfWeek", checkDate.getDayOfWeek().name());
                    item.put("availableSlotsCount", avail.size());
                    item.put("slots", avail);
                    nextDates.add(item);
                }
            }
        }

        Map<String, Object> response = new LinkedHashMap<>();
        response.put("hospitalId", hospitalId);
        response.put("hospitalName", facility.getName());
        response.put("timezone", hospitalZone.getId());
        response.put("requestedDoctorId", doctorStaffId);
        response.put("requestedDate", targetDateStr);
        response.put("alternativeDoctors", altDoctors);
        response.put("nextAvailableDates", nextDates);
        return response;
    }

    private LocalDate parseIsoDateRequired(String rawDate, String field) {
        try {
            return LocalDate.parse(cleanRequired(rawDate, field));
        } catch (Exception ex) {
            throw new ApiException(HttpStatus.BAD_REQUEST, field + " must be a valid YYYY-MM-DD date.");
        }
    }

    private java.time.LocalTime parseStrictTimeRequired(String rawTime, String field) {
        return DoctorScheduleHelper.parseTimeStrict(cleanRequired(rawTime, field))
                .orElseThrow(() -> new ApiException(HttpStatus.BAD_REQUEST, field + " must be a valid time (e.g. 10:30 AM or 14:30)."));
    }

    private void validateFutureSlot(LocalDate date, java.time.LocalTime time, java.time.ZoneId hospitalZone) {
        java.time.ZonedDateTime nowInZone = java.time.ZonedDateTime.now(hospitalZone);
        if (date.isBefore(nowInZone.toLocalDate())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Appointments cannot be booked or rescheduled for a past date (" + date + ").");
        }
        if (date.equals(nowInZone.toLocalDate()) && !time.isAfter(nowInZone.toLocalTime())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Selected appointment time (" + DoctorScheduleHelper.formatTime12h(time) + ") has already passed for today (" + hospitalZone.getId() + ").");
        }
    }

    private String resolveActorId(HealthcareFacility facility, HospitalStaff staff) {
        AuthenticatedUser current = com.careerbridge.security.SecurityUtils.getOptionalCurrentUser();
        if (current != null && current.getId() != null) return current.getId();
        if (facility != null && facility.getOwnerUserId() != null) return facility.getOwnerUserId();
        return staff != null && staff.getUserId() != null ? staff.getUserId() : (staff != null ? staff.getId() : null);
    }

    private static String safe(String val) {
        return val == null ? "" : val;
    }
}
