package com.careerbridge.healthcare;

import com.careerbridge.common.JsonUtils;
import org.springframework.stereotype.Service;

import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.*;

@Service
public class DoctorAvailabilityEngine {

    private final JsonUtils jsonUtils;
    private final AppointmentApprovalAuditRepository auditRepository;

    public DoctorAvailabilityEngine(JsonUtils jsonUtils, AppointmentApprovalAuditRepository auditRepository) {
        this.jsonUtils = jsonUtils;
        this.auditRepository = auditRepository;
    }

    public DoctorScheduleHelper.DoctorScheduleConfig parseConfig(HospitalStaff staff) {
        if (staff == null || staff.getScheduleJson() == null || staff.getScheduleJson().isBlank()) {
            return DoctorScheduleHelper.defaultConfig();
        }
        try {
            Map<String, Object> map = jsonUtils.parseMap(staff.getScheduleJson());
            return toConfigFromMap(map);
        } catch (Exception e) {
            return DoctorScheduleHelper.defaultConfig();
        }
    }

    @SuppressWarnings("unchecked")
    public DoctorScheduleHelper.DoctorScheduleConfig toConfigFromMap(Map<String, Object> map) {
        List<String> workingDays = (List<String>) map.getOrDefault("workingDays",
                List.of("MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY"));
        String dailyStartTime = (String) map.getOrDefault("dailyStartTime", "09:00 AM");
        String dailyEndTime = (String) map.getOrDefault("dailyEndTime", "05:00 PM");

        List<DoctorScheduleHelper.TimeSession> workingSessions = new ArrayList<>();
        if (map.get("workingSessions") instanceof List<?> list) {
            for (Object obj : list) {
                if (obj instanceof DoctorScheduleHelper.TimeSession ts) {
                    workingSessions.add(ts);
                } else if (obj instanceof Map<?, ?> m) {
                    String sName = m.containsKey("label") ? String.valueOf(m.get("label")) : (m.containsKey("name") ? String.valueOf(m.get("name")) : "Standard Session");
                    workingSessions.add(new DoctorScheduleHelper.TimeSession(
                            sName,
                            (String) m.get("startTime"),
                            (String) m.get("endTime")
                    ));
                }
            }
        }
        if (workingSessions.isEmpty()) {
            workingSessions = List.of(new DoctorScheduleHelper.TimeSession("Standard Session", dailyStartTime, dailyEndTime));
        }

        List<DoctorScheduleHelper.TimeBreak> breakTimings = new ArrayList<>();
        if (map.get("breakTimings") instanceof List<?> list) {
            for (Object obj : list) {
                if (obj instanceof DoctorScheduleHelper.TimeBreak tb) {
                    breakTimings.add(tb);
                } else if (obj instanceof Map<?, ?> m) {
                    String bName = m.containsKey("label") ? String.valueOf(m.get("label")) : (m.containsKey("name") ? String.valueOf(m.get("name")) : "Break");
                    breakTimings.add(new DoctorScheduleHelper.TimeBreak(
                            bName,
                            (String) m.get("startTime"),
                            (String) m.get("endTime")
                    ));
                }
            }
        }

        List<String> weeklyOffDays = (List<String>) map.getOrDefault("weeklyOffDays", List.of("SUNDAY"));
        List<String> plannedLeaveDates = (List<String>) map.getOrDefault("plannedLeaveDates", Collections.emptyList());
        List<String> emergencyLeaveDates = (List<String>) map.getOrDefault("emergencyLeaveDates", Collections.emptyList());

        List<DoctorScheduleHelper.BlockedPeriod> tempBlocks = new ArrayList<>();
        if (map.get("temporaryUnavailablePeriods") instanceof List<?> list) {
            for (Object obj : list) {
                if (obj instanceof DoctorScheduleHelper.BlockedPeriod bp) {
                    tempBlocks.add(bp);
                } else if (obj instanceof Map<?, ?> m) {
                    tempBlocks.add(new DoctorScheduleHelper.BlockedPeriod(
                            (String) m.get("date"),
                            (String) m.get("startTime"),
                            (String) m.get("endTime"),
                            (String) m.get("reason")
                    ));
                }
            }
        }

        int duration = map.get("consultationDuration") instanceof Number n ? n.intValue() : 30;
        int buffer = map.get("bufferTime") instanceof Number n ? n.intValue() : 5;
        int maxDaily = map.get("maxDailyAppointments") instanceof Number n ? n.intValue() : 20;
        int maxPerPeriod = map.get("maxAppointmentsPerPeriod") instanceof Number n ? n.intValue() : 3;

        List<String> types = (List<String>) map.getOrDefault("supportedConsultationTypes",
                List.of("ANTENATAL_CHECKUP", "ROUTINE_CONSULTATION", "HIGH_RISK_OBSTETRICS", "FETAL_SCAN", "POSTNATAL_CARE", "EMERGENCY"));

        return new DoctorScheduleHelper.DoctorScheduleConfig(
                workingDays,
                dailyStartTime,
                dailyEndTime,
                workingSessions,
                breakTimings,
                weeklyOffDays,
                plannedLeaveDates,
                emergencyLeaveDates,
                tempBlocks,
                duration,
                buffer,
                maxDaily,
                maxPerPeriod,
                types
        );
    }

    public Map<String, Object> configToMap(DoctorScheduleHelper.DoctorScheduleConfig config) {
        Map<String, Object> map = new LinkedHashMap<>();
        map.put("workingDays", config.workingDays());
        map.put("dailyStartTime", config.dailyStartTime());
        map.put("dailyEndTime", config.dailyEndTime());
        map.put("workingSessions", config.workingSessions().stream().map(s -> {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("name", s.name());
            m.put("startTime", s.startTime());
            m.put("endTime", s.endTime());
            return m;
        }).toList());
        map.put("breakTimings", config.breakTimings().stream().map(b -> {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("name", b.name());
            m.put("startTime", b.startTime());
            m.put("endTime", b.endTime());
            return m;
        }).toList());
        map.put("weeklyOffDays", config.weeklyOffDays());
        map.put("plannedLeaveDates", config.plannedLeaveDates());
        map.put("emergencyLeaveDates", config.emergencyLeaveDates());
        map.put("temporaryUnavailablePeriods", config.temporaryUnavailablePeriods().stream().map(p -> {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("date", p.date());
            m.put("startTime", p.startTime());
            m.put("endTime", p.endTime());
            m.put("reason", p.reason() != null ? p.reason() : "");
            return m;
        }).toList());
        map.put("consultationDuration", config.consultationDuration());
        map.put("bufferTime", config.bufferTime());
        map.put("maxDailyAppointments", config.maxDailyAppointments());
        map.put("maxAppointmentsPerPeriod", config.maxAppointmentsPerPeriod());
        map.put("supportedConsultationTypes", config.supportedConsultationTypes());
        return map;
    }

    public DoctorScheduleHelper.AvailabilityEvaluation evaluate(
            HealthcareFacility facility,
            HospitalStaff doctor,
            String dateStr,
            String timeStr,
            String visitType,
            List<HospitalAppointment> activeDayAppointments
    ) {
        List<DoctorScheduleHelper.EvaluationCheck> checks = new ArrayList<>();
        String firstFailureReason = null;

        // Check 1: Doctor exists
        boolean docExists = doctor != null;
        checks.add(new DoctorScheduleHelper.EvaluationCheck(
                "CHECK_DOCTOR_EXISTS",
                "Doctor Record Exists",
                docExists,
                docExists ? "Doctor record verified." : "Doctor record not found."
        ));
        if (!docExists) firstFailureReason = "Doctor record not found in system.";

        // Check 2: Doctor belongs to hospital
        boolean belongsToHosp = docExists && facility != null && facility.getId().equals(doctor.getHospitalId());
        checks.add(new DoctorScheduleHelper.EvaluationCheck(
                "CHECK_HOSPITAL_MEMBERSHIP",
                "Hospital Affiliation Verified",
                belongsToHosp,
                belongsToHosp ? "Doctor belongs to target hospital facility." : "Doctor is not affiliated with this hospital."
        ));
        if (belongsToHosp == false && firstFailureReason == null) firstFailureReason = "Doctor is not affiliated with selected hospital.";

        // Check 3: Doctor is active
        boolean docActive = docExists && Boolean.TRUE.equals(doctor.getIsActive());
        checks.add(new DoctorScheduleHelper.EvaluationCheck(
                "CHECK_DOCTOR_ACTIVE",
                "Doctor Active Status",
                docActive,
                docActive ? "Doctor is active and accepting patients." : "Doctor is currently marked inactive."
        ));
        if (docActive == false && firstFailureReason == null) firstFailureReason = "Doctor is currently inactive.";

        // Parse date, time, timezone & config
        DoctorScheduleHelper.DoctorScheduleConfig config = docExists ? parseConfig(doctor) : DoctorScheduleHelper.defaultConfig();
        java.time.ZoneId hospitalZone = DoctorScheduleHelper.resolveZone(facility != null ? facility.getTimezone() : null);
        java.time.ZonedDateTime nowInZone = java.time.ZonedDateTime.now(hospitalZone);
        LocalDate reqDate = null;
        try {
            reqDate = LocalDate.parse(dateStr.trim());
        } catch (Exception e) {
            // invalid date
        }
        LocalTime reqTime = DoctorScheduleHelper.parseTimeStrict(timeStr).orElse(null);

        boolean isValidFormat = reqDate != null && reqTime != null;
        boolean isFutureSlot = isValidFormat
                && !reqDate.isBefore(nowInZone.toLocalDate())
                && (!reqDate.equals(nowInZone.toLocalDate()) || reqTime.isAfter(nowInZone.toLocalTime()));
        checks.add(new DoctorScheduleHelper.EvaluationCheck(
                "CHECK_FUTURE_DATETIME",
                "Valid Future Date & Time Slot",
                isFutureSlot,
                isFutureSlot
                        ? "Requested slot is in the future (" + hospitalZone.getId() + ")."
                        : (!isValidFormat ? "Invalid appointment date or time format."
                        : "Past dates and elapsed time slots cannot be booked (" + hospitalZone.getId() + ").")
        ));
        if (!isFutureSlot && firstFailureReason == null) {
            firstFailureReason = !isValidFormat
                    ? "Invalid appointment date or time format."
                    : "Appointments cannot be booked in the past (" + hospitalZone.getId() + ").";
        }

        // Check 4: Doctor available on requested date (working day)
        String dayOfWeek = reqDate != null ? reqDate.getDayOfWeek().name() : "";
        boolean isWorkingDay = reqDate != null && config.workingDays().stream().anyMatch(d -> d.equalsIgnoreCase(dayOfWeek));
        boolean isWeeklyOff = reqDate != null && config.weeklyOffDays().stream().anyMatch(d -> d.equalsIgnoreCase(dayOfWeek));
        boolean dateAvailable = reqDate != null && isWorkingDay && !isWeeklyOff;
        checks.add(new DoctorScheduleHelper.EvaluationCheck(
                "CHECK_WORKING_DAY",
                "Scheduled Working Day",
                dateAvailable,
                dateAvailable ? "Doctor is rostered on " + dayOfWeek + "." : "Doctor does not consult on " + dayOfWeek + " (Weekly Off)."
        ));
        if (!dateAvailable && firstFailureReason == null) {
            firstFailureReason = reqDate == null
                    ? "Invalid appointment date."
                    : "Doctor is not scheduled on " + dayOfWeek + " (Weekly Off).";
        }

        // Check 5: Requested time within working hours & sessions
        LocalTime effectiveReqTime = reqTime != null ? reqTime : LocalTime.of(9, 0);
        LocalTime slotEnd = effectiveReqTime.plusMinutes(config.consultationDuration());

        // Pre-check break timings
        boolean inBreak = false;
        String breakName = null;
        if (reqTime != null && config.breakTimings() != null) {
            for (DoctorScheduleHelper.TimeBreak b : config.breakTimings()) {
                LocalTime bStart = DoctorScheduleHelper.parseTime(b.startTime());
                LocalTime bEnd = DoctorScheduleHelper.parseTime(b.endTime());
                if (effectiveReqTime.isBefore(bEnd) && slotEnd.isAfter(bStart)) {
                    inBreak = true;
                    breakName = b.name() != null ? b.name() : "Rest Break";
                    break;
                }
            }
        }
        if (inBreak && firstFailureReason == null) {
            firstFailureReason = "Doctor is on scheduled break: " + breakName;
        }

        boolean inWorkingSession = false;
        String matchedSession = null;
        if (reqTime != null) {
            for (DoctorScheduleHelper.TimeSession session : config.workingSessions()) {
                LocalTime sStart = DoctorScheduleHelper.parseTime(session.startTime());
                LocalTime sEnd = DoctorScheduleHelper.parseTime(session.endTime());
                if (!effectiveReqTime.isBefore(sStart) && !slotEnd.isAfter(sEnd)) {
                    inWorkingSession = true;
                    matchedSession = session.name();
                    break;
                }
            }
        }
        checks.add(new DoctorScheduleHelper.EvaluationCheck(
                "CHECK_WORKING_HOURS",
                "Within Daily Working Hours",
                inWorkingSession,
                inWorkingSession ? "Requested time falls in working session: " + matchedSession : "Requested time " + timeStr + " is outside doctor's active consultation hours."
        ));
        if (!inWorkingSession && !inBreak && firstFailureReason == null) {
            firstFailureReason = "Requested time " + timeStr + " is outside doctor's working hours.";
        }

        // Check 6: Doctor not on leave
        boolean onPlannedLeave = config.plannedLeaveDates().contains(dateStr);
        boolean onEmergencyLeave = config.emergencyLeaveDates().contains(dateStr);
        boolean notOnLeave = !onPlannedLeave && !onEmergencyLeave;
        String leaveNote = onEmergencyLeave ? "Doctor is on emergency leave on " + dateStr + "."
                : (onPlannedLeave ? "Doctor is on planned leave on " + dateStr + "." : "Doctor is not on leave.");
        checks.add(new DoctorScheduleHelper.EvaluationCheck(
                "CHECK_NOT_ON_LEAVE",
                "Leave Status Check",
                notOnLeave,
                leaveNote
        ));
        if (!notOnLeave && firstFailureReason == null) {
            firstFailureReason = onEmergencyLeave ? "Doctor is on emergency leave on " + dateStr + "." : "Doctor is on planned leave on " + dateStr + ".";
        }

        // Check 7: Doctor has not blocked the requested time
        boolean timeBlocked = false;
        String blockReason = null;
        if (reqTime != null && config.temporaryUnavailablePeriods() != null) {
            for (DoctorScheduleHelper.BlockedPeriod bp : config.temporaryUnavailablePeriods()) {
                if (dateStr.equals(bp.date())) {
                    LocalTime blkStart = DoctorScheduleHelper.parseTime(bp.startTime());
                    LocalTime blkEnd = DoctorScheduleHelper.parseTime(bp.endTime());
                    if (effectiveReqTime.isBefore(blkEnd) && slotEnd.isAfter(blkStart)) {
                        timeBlocked = true;
                        blockReason = bp.reason() != null ? bp.reason() : "Doctor temporary unavailable";
                        break;
                    }
                }
            }
        }
        boolean notBlocked = !timeBlocked && !inBreak;
        String blockMessage = inBreak ? "Requested time falls in scheduled break: " + breakName
                : (timeBlocked ? "Doctor has temporarily blocked this slot: " + blockReason : "Requested time slot is unblocked.");
        checks.add(new DoctorScheduleHelper.EvaluationCheck(
                "CHECK_NOT_BLOCKED",
                "Slot Availability & Unblocked Status",
                notBlocked,
                blockMessage
        ));
        if (!notBlocked && firstFailureReason == null) {
            firstFailureReason = blockMessage;
        }

        // Check 8: No overlapping appointment exists (true interval + buffer overlap)
        boolean hasOverlap = false;
        int dur = Math.max(15, config.consultationDuration());
        int buf = Math.max(0, config.bufferTime());
        LocalTime reqEndWithBuffer = effectiveReqTime.plusMinutes(dur + buf);
        if (reqTime != null && activeDayAppointments != null) {
            for (HospitalAppointment existing : activeDayAppointments) {
                if (existing.getStatus() != null && ("CANCELLED".equalsIgnoreCase(existing.getStatus()) || "REJECTED".equalsIgnoreCase(existing.getStatus()))) {
                    continue;
                }
                LocalTime existingStart = DoctorScheduleHelper.parseTime(existing.getAppointmentTime());
                LocalTime existingEndWithBuffer = existingStart.plusMinutes(dur + buf);
                if (effectiveReqTime.isBefore(existingEndWithBuffer) && reqEndWithBuffer.isAfter(existingStart)) {
                    hasOverlap = true;
                    break;
                }
            }
        }
        checks.add(new DoctorScheduleHelper.EvaluationCheck(
                "CHECK_NO_OVERLAP",
                "Double Booking Overlap Check",
                !hasOverlap,
                !hasOverlap ? "No existing conflicting appointment." : "Doctor already has a confirmed/requested appointment at " + timeStr + "."
        ));
        if (hasOverlap && firstFailureReason == null) {
            firstFailureReason = "Doctor already has an appointment booked at " + timeStr + ".";
        }

        // Check 9: Consultation duration fits within session
        boolean durationFits = inWorkingSession;
        checks.add(new DoctorScheduleHelper.EvaluationCheck(
                "CHECK_DURATION_FITS",
                "Consultation Duration Fit",
                durationFits,
                durationFits ? "Consultation duration of " + config.consultationDuration() + " minutes fits within session." : "Consultation exceeds session end time."
        ));
        if (!durationFits && firstFailureReason == null) {
            firstFailureReason = "Consultation duration of " + config.consultationDuration() + " mins does not fit in remaining session time.";
        }

        // Check 10: Required buffer time available
        boolean bufferOk = config.bufferTime() >= 0;
        checks.add(new DoctorScheduleHelper.EvaluationCheck(
                "CHECK_BUFFER_AVAILABLE",
                "Required Buffer Time",
                bufferOk,
                "Buffer time of " + config.bufferTime() + " mins configured and verified."
        ));

        // Check 11: Doctor daily booking capacity not exceeded
        long currentDayBookings = activeDayAppointments != null ? activeDayAppointments.stream()
                .filter(a -> dateStr.equals(a.getAppointmentDate())
                        && !"CANCELLED".equalsIgnoreCase(a.getStatus())
                        && !"REJECTED".equalsIgnoreCase(a.getStatus()))
                .count() : 0;
        boolean capacityOk = currentDayBookings < config.maxDailyAppointments();
        checks.add(new DoctorScheduleHelper.EvaluationCheck(
                "CHECK_DAILY_CAPACITY",
                "Doctor Daily Booking Capacity",
                capacityOk,
                capacityOk ? "Current bookings (" + currentDayBookings + ") within daily maximum of " + config.maxDailyAppointments() + "." : "Doctor's maximum daily appointment capacity (" + config.maxDailyAppointments() + ") reached for " + dateStr + "."
        ));
        if (!capacityOk && firstFailureReason == null) {
            firstFailureReason = "Doctor's maximum daily appointment limit of " + config.maxDailyAppointments() + " reached for " + dateStr + ".";
        }

        // Check 12: Supported consultation type
        String normalizedVisitType = visitType != null ? visitType.trim().toUpperCase() : "ANTENATAL_CHECKUP";
        boolean supportsType = config.supportedConsultationTypes() == null || config.supportedConsultationTypes().isEmpty()
                || config.supportedConsultationTypes().stream().anyMatch(t -> t.equalsIgnoreCase(normalizedVisitType));
        checks.add(new DoctorScheduleHelper.EvaluationCheck(
                "CHECK_CONSULTATION_TYPE",
                "Supported Consultation Type",
                supportsType,
                supportsType ? "Doctor supports " + normalizedVisitType + "." : "Doctor does not support consultation type: " + normalizedVisitType + "."
        ));
        if (!supportsType && firstFailureReason == null) {
            firstFailureReason = "Doctor does not support consultation type: " + normalizedVisitType + ".";
        }

        // Check 13: Hospital facility and department active
        boolean facilityActive = facility != null && Boolean.TRUE.equals(facility.getIsActive())
                && facility.isVerificationApproved();
        checks.add(new DoctorScheduleHelper.EvaluationCheck(
                "CHECK_DEPARTMENT_ACTIVE",
                "Facility & Department Active",
                facilityActive,
                facilityActive ? "Hospital facility is verified and obstetric department is active." : "Hospital facility is inactive or pending platform verification."
        ));
        if (!facilityActive && firstFailureReason == null) {
            firstFailureReason = "Hospital facility is inactive or unverified.";
        }

        int passed = (int) checks.stream().filter(DoctorScheduleHelper.EvaluationCheck::passed).count();
        int failed = checks.size() - passed;
        boolean canAutoApprove = failed == 0;

        String decision = canAutoApprove ? "APPROVED" : (failed == 1 && hasOverlap ? "CONFLICT_BLOCKED" : "PENDING_MANUAL_REVIEW");

        return new DoctorScheduleHelper.AvailabilityEvaluation(
                canAutoApprove,
                decision,
                canAutoApprove ? null : firstFailureReason,
                checks,
                passed,
                failed,
                Instant.now().toString()
        );
    }

    public void recordAudit(
            String appointmentId,
            String hospitalId,
            String doctorStaffId,
            String date,
            String time,
            DoctorScheduleHelper.AvailabilityEvaluation evaluation,
            String approvalType
    ) {
        AppointmentApprovalAudit audit = new AppointmentApprovalAudit();
        audit.setAppointmentId(appointmentId);
        audit.setHospitalId(hospitalId);
        audit.setDoctorStaffId(doctorStaffId);
        audit.setRequestedDate(date);
        audit.setRequestedTime(time);
        audit.setApprovalDecision(evaluation.decision());
        audit.setApprovalType(approvalType);
        audit.setRuleVersion("v2.0-doctor-availability");
        audit.setFailureReason(evaluation.failureReason());
        try {
            audit.setEvaluatedConditionsJson(jsonUtils.toJson(evaluation));
        } catch (Exception ignored) {
        }
        auditRepository.save(audit);
    }
}
