package com.careerbridge.healthcare;

import com.careerbridge.admin.AuditService;
import com.careerbridge.common.JsonUtils;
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
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;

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
    private final com.careerbridge.notifications.NotificationService notificationService;
    private final AuditService auditService;
    private final JsonUtils jsonUtils;

    public HospitalAppointmentService(
            HospitalAppointmentRepository appointmentRepository,
            HealthcareFacilityRepository facilityRepository,
            HospitalStaffRepository staffRepository,
            HospitalPatientAccessRepository patientAccessRepository,
            MaternalPatientRepository maternalPatientRepository,
            ProfileRepository profileRepository,
            UserRepository userRepository,
            HealthNotificationRepository notificationRepository,
            com.careerbridge.notifications.NotificationService notificationService,
            AuditService auditService,
            JsonUtils jsonUtils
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
        List<HospitalAppointment> booked = appointmentRepository
                .findByHospitalIdAndAppointmentDateAndStatusNotIn(hospitalId, cleanDate, INACTIVE_SLOT_STATUSES);

        List<SlotDto> slots = new ArrayList<>();
        for (String slotTime : DEFAULT_SLOTS) {
            HospitalAppointment conflict = findMatchingConflict(booked, slotTime, doctorStaffId, null, null);
            boolean available = conflict == null;
            boolean mine = conflict != null && currentUserId != null && currentUserId.equals(conflict.getPatientUserId());
            String note = available ? "Available" : (mine ? "Booked by you" : "Booked");
            slots.add(new SlotDto(slotTime, available, mine, note));
        }
        return new SlotAvailabilityResponse(facility.getId(), facility.getName(), cleanDate, doctorStaffId, slots);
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
        if (doctorStaffId != null) {
            HospitalStaff doctor = staffRepository.findByIdAndHospitalId(doctorStaffId, hospitalId)
                    .filter(s -> Boolean.TRUE.equals(s.getIsActive()))
                    .orElseThrow(() -> new ApiException(HttpStatus.BAD_REQUEST, "Selected doctor does not belong to this hospital or is currently inactive."));
            doctorName = doctor.getFullName();
        }
        if (doctorName == null || doctorName.isBlank()) {
            doctorName = "Consultant Obstetrician";
        }

        assertNoSlotConflict(hospitalId, appointmentDate, appointmentTime, doctorStaffId, doctorName, currentUser.getId(), null);

        upsertHospitalAccess(hospitalId, currentUser.getId(), "APPOINTMENT");

        HospitalAppointment appt = new HospitalAppointment();
        appt.setHospitalId(hospitalId);
        appt.setPatientUserId(currentUser.getId());
        appt.setDoctorStaffId(doctorStaffId);
        appt.setDoctorName(doctorName);
        appt.setAppointmentDate(appointmentDate);
        appt.setAppointmentTime(appointmentTime);
        appt.setVisitType(defaultIfBlank(req.visitType(), "ANTENATAL_CHECKUP"));
        appt.setPurpose(defaultIfBlank(req.purpose(), "Antenatal Consultation"));
        appt.setStatus("REQUESTED");
        appt.setNotes(cleanOptional(req.notes()));
        appt = appointmentRepository.save(appt);

        final String finalDoctorName = doctorName;
        maternalPatientRepository.findByUserId(currentUser.getId()).ifPresent(mp -> {
            try {
                Map<String, Object> reg = new LinkedHashMap<>(jsonUtils.parseMap(mp.getHospitalRegistrationJson()));
                reg.put("hospitalId", hospitalId);
                reg.put("hospitalName", facility.getName());
                reg.put("registeredDate", appointmentDate);
                reg.put("status", "REQUESTED");
                reg.put("appointmentDate", appointmentDate);
                reg.put("appointmentTime", appointmentTime);
                reg.put("doctorName", finalDoctorName);
                mp.setHospitalRegistrationJson(jsonUtils.toJson(reg));
                maternalPatientRepository.save(mp);
            } catch (Exception ignored) {
            }
        });

        notifyPatient(
                currentUser.getId(),
                currentUser.getEmail(),
                "Appointment Requested: " + facility.getName(),
                "Your " + appt.getPurpose() + " is requested for " + appointmentDate + " at " + appointmentTime
                        + (doctorName != null ? " with " + doctorName : "") + ".",
                appointmentTime
        );

        // Notify Hospital Staff in real-time
        String patientName = profileRepository.findByUserId(currentUser.getId())
                .map(Profile::getFullName)
                .orElse(currentUser.getEmail());
        notificationService.onPatientBookedAppointment(appt, patientName);

        auditService.log(currentUser.getId(), "PATIENT_APPOINTMENT_REQUESTED",
                "Patient requested appointment " + appt.getId() + " at " + facility.getName());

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
        assertNoSlotConflict(
                appt.getHospitalId(),
                newDate,
                newTime,
                appt.getDoctorStaffId(),
                appt.getDoctorName(),
                currentUser.getId(),
                appt.getId()
        );

        appt.setAppointmentDate(newDate);
        appt.setAppointmentTime(newTime);
        appt.setStatus("RESCHEDULE_REQUESTED");
        if (cleanOptional(req.notes()) != null) {
            appt.setNotes(cleanOptional(req.notes()));
        }
        appt = appointmentRepository.save(appt);

        HealthcareFacility f = facilityRepository.findById(appt.getHospitalId()).orElse(null);
        notifyPatient(
                currentUser.getId(),
                currentUser.getEmail(),
                "Reschedule Requested: " + (f != null ? f.getName() : "Maternity Hospital"),
                "Reschedule requested for " + newDate + " at " + newTime + ".",
                newTime
        );
        auditService.log(currentUser.getId(), "PATIENT_APPOINTMENT_RESCHEDULE_REQUESTED",
                "Patient requested reschedule for appointment " + appt.getId());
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
        String today = LocalDate.now().toString();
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

        String doctorStaffId = cleanOptional(req.doctorStaffId());
        String doctorName = cleanOptional(req.doctorName());
        if (doctorStaffId != null) {
            HospitalStaff doc = staffRepository.findByIdAndHospitalId(doctorStaffId, facility.getId())
                    .orElseThrow(() -> new ApiException(HttpStatus.BAD_REQUEST, "Doctor not found in this hospital."));
            if (doctorName == null) {
                doctorName = doc.getFullName();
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
        appt.setVisitType(defaultIfBlank(req.visitType(), "ANTENATAL_CHECKUP"));
        appt.setPurpose(defaultIfBlank(req.purpose(), "Scheduled Antenatal Visit"));
        appt.setStatus(status);
        appt.setRoomNumber(cleanOptional(req.roomNumber()));
        appt.setNotes(cleanOptional(req.notes()));
        appt = appointmentRepository.save(appt);

        final HospitalAppointment saved = appt;
        userRepository.findById(patientUserId).ifPresent(pu -> notifyPatient(
                pu.getId(),
                pu.getEmail(),
                "New Appointment Scheduled: " + facility.getName(),
                saved.getPurpose() + " on " + appointmentDate + " at " + appointmentTime + ".",
                appointmentTime
        ));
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
        HealthNotification notif = new HealthNotification();
        notif.setUserId(userId);
        notif.setUserEmail(email != null ? email.toLowerCase() : null);
        notif.setType("APPOINTMENT");
        notif.setTitle(title);
        notif.setMessage(message);
        notif.setScheduledTime(scheduledTime);
        notificationRepository.save(notif);
    }

    private AppointmentDto toDto(HospitalAppointment a, HealthcareFacility f) {
        User pu = userRepository.findById(a.getPatientUserId()).orElse(null);
        Profile prof = pu != null ? profileRepository.findByUserId(pu.getId()).orElse(null) : null;
        MaternalPatient mat = pu != null ? maternalPatientRepository.findByUserId(pu.getId()).orElse(null) : null;
        String patientName = mat != null && mat.getPatientName() != null
                ? mat.getPatientName()
                : (prof != null && prof.getFullName() != null ? prof.getFullName() : (pu != null ? pu.getEmail() : "Patient"));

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
                a.getCreatedAt(),
                a.getUpdatedAt()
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

    private static String safe(String val) {
        return val == null ? "" : val;
    }
}
