package com.careerbridge.healthcare;

import java.time.LocalDate;
import java.time.LocalTime;
import java.time.ZoneId;
import java.time.ZonedDateTime;
import java.time.format.DateTimeFormatter;
import java.time.format.DateTimeParseException;
import java.util.*;

public class DoctorScheduleHelper {

    public static final String DEFAULT_HOSPITAL_TIMEZONE = "Asia/Kolkata";
    private static final DateTimeFormatter TIME_12H = DateTimeFormatter.ofPattern("hh:mm a", Locale.ENGLISH);
    private static final DateTimeFormatter TIME_24H = DateTimeFormatter.ofPattern("HH:mm", Locale.ENGLISH);

    public static ZoneId resolveZone(String timezone) {
        if (timezone != null && !timezone.isBlank()) {
            try {
                return ZoneId.of(timezone.trim());
            } catch (Exception ignored) {
                // fallback to default hospital timezone
            }
        }
        return ZoneId.of(DEFAULT_HOSPITAL_TIMEZONE);
    }

    public record TimeSession(String name, String startTime, String endTime) {}
    public record TimeBreak(String name, String startTime, String endTime) {}
    public record BlockedPeriod(String date, String startTime, String endTime, String reason) {}

    public record DoctorScheduleConfig(
            List<String> workingDays,
            String dailyStartTime,
            String dailyEndTime,
            List<TimeSession> workingSessions,
            List<TimeBreak> breakTimings,
            List<String> weeklyOffDays,
            List<String> plannedLeaveDates,
            List<String> emergencyLeaveDates,
            List<BlockedPeriod> temporaryUnavailablePeriods,
            int consultationDuration,
            int bufferTime,
            int maxDailyAppointments,
            int maxAppointmentsPerPeriod,
            List<String> supportedConsultationTypes
    ) {}

    public record EvaluationCheck(
            String code,
            String name,
            boolean passed,
            String message
    ) {}

    public record AvailabilityEvaluation(
            boolean canAutoApprove,
            String decision,
            String failureReason,
            List<EvaluationCheck> checks,
            int passedCount,
            int failedCount,
            String evaluatedAt
    ) {}

    public record GeneratedSlot(
            String slotTime,
            boolean available,
            String statusNote
    ) {}

    public static DoctorScheduleConfig defaultConfig() {
        return new DoctorScheduleConfig(
                List.of("MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY"),
                "09:00 AM",
                "05:00 PM",
                List.of(
                        new TimeSession("Morning Session", "09:00 AM", "01:00 PM"),
                        new TimeSession("Afternoon Session", "02:00 PM", "05:00 PM")
                ),
                List.of(
                        new TimeBreak("Lunch Break", "01:00 PM", "02:00 PM")
                ),
                List.of("SUNDAY"),
                Collections.emptyList(),
                Collections.emptyList(),
                Collections.emptyList(),
                30,
                5,
                20,
                3,
                List.of("ANTENATAL_CHECKUP", "ROUTINE_CONSULTATION", "HIGH_RISK_OBSTETRICS", "FETAL_SCAN", "POSTNATAL_CARE", "EMERGENCY")
        );
    }

    public static Optional<LocalTime> parseTimeStrict(String raw) {
        if (raw == null || raw.isBlank()) return Optional.empty();
        String clean = raw.trim().toUpperCase(Locale.ENGLISH);
        try {
            if (clean.endsWith("AM") || clean.endsWith("PM")) {
                if (clean.length() == 7) clean = "0" + clean;
                return Optional.of(LocalTime.parse(clean, TIME_12H));
            }
            return Optional.of(LocalTime.parse(clean, TIME_24H));
        } catch (DateTimeParseException e) {
            try {
                String[] parts = clean.split("[: ]");
                if (parts.length < 2) return Optional.empty();
                int hour = Integer.parseInt(parts[0]);
                int min = Integer.parseInt(parts[1]);
                if (clean.contains("PM") && hour < 12) hour += 12;
                if (clean.contains("AM") && hour == 12) hour = 0;
                return Optional.of(LocalTime.of(hour, min));
            } catch (Exception ex) {
                return Optional.empty();
            }
        }
    }

    public static LocalTime parseTime(String raw) {
        return parseTimeStrict(raw).orElse(LocalTime.of(9, 0));
    }

    public static String formatTime12h(LocalTime time) {
        return time.format(TIME_12H);
    }

    public static List<GeneratedSlot> generateSlotsForDate(
            DoctorScheduleConfig config,
            String dateStr,
            List<HospitalAppointment> existingAppointments
    ) {
        return generateSlotsForDate(config, dateStr, existingAppointments, ZoneId.of(DEFAULT_HOSPITAL_TIMEZONE));
    }

    public static List<GeneratedSlot> generateSlotsForDate(
            DoctorScheduleConfig config,
            String dateStr,
            List<HospitalAppointment> existingAppointments,
            ZoneId hospitalZone
    ) {
        List<GeneratedSlot> slots = new ArrayList<>();
        LocalDate date;
        try {
            date = LocalDate.parse(dateStr.trim());
        } catch (Exception e) {
            return slots;
        }

        ZoneId activeZone = hospitalZone != null ? hospitalZone : ZoneId.of(DEFAULT_HOSPITAL_TIMEZONE);
        ZonedDateTime nowInZone = ZonedDateTime.now(activeZone);
        LocalDate todayInZone = nowInZone.toLocalDate();
        LocalTime currentTimeInZone = nowInZone.toLocalTime();
        if (date.isBefore(todayInZone)) {
            return slots;
        }
        boolean isToday = date.equals(todayInZone);

        String dayOfWeek = date.getDayOfWeek().name();
        boolean isWorkingDay = config.workingDays().stream().anyMatch(d -> d.equalsIgnoreCase(dayOfWeek));
        boolean isWeeklyOff = config.weeklyOffDays().stream().anyMatch(d -> d.equalsIgnoreCase(dayOfWeek));

        if (!isWorkingDay || isWeeklyOff) {
            return slots;
        }

        boolean onPlannedLeave = config.plannedLeaveDates().contains(dateStr);
        boolean onEmergencyLeave = config.emergencyLeaveDates().contains(dateStr);
        if (onPlannedLeave || onEmergencyLeave) {
            return slots;
        }

        int duration = config.consultationDuration() > 0 ? config.consultationDuration() : 30;
        int buffer = Math.max(config.bufferTime(), 0);
        int slotInterval = duration + buffer;

        List<TimeSession> sessions = (config.workingSessions() != null && !config.workingSessions().isEmpty())
                ? config.workingSessions()
                : List.of(new TimeSession("Standard Hours", config.dailyStartTime(), config.dailyEndTime()));

        long activeCountForDay = existingAppointments.stream()
                .filter(a -> dateStr.equals(a.getAppointmentDate())
                        && !"CANCELLED".equalsIgnoreCase(a.getStatus())
                        && !"REJECTED".equalsIgnoreCase(a.getStatus()))
                .count();

        boolean capacityReached = activeCountForDay >= config.maxDailyAppointments();

        for (TimeSession session : sessions) {
            LocalTime sessionStart = parseTime(session.startTime());
            LocalTime sessionEnd = parseTime(session.endTime());

            LocalTime current = sessionStart;
            while (current.plusMinutes(duration).isBefore(sessionEnd) || current.plusMinutes(duration).equals(sessionEnd)) {
                final LocalTime slotTime = current;
                LocalTime slotEnd = current.plusMinutes(duration);
                String slotTimeFormatted = formatTime12h(current);

                boolean isElapsedToday = isToday && !slotTime.isAfter(currentTimeInZone);

                boolean inBreak = false;
                if (config.breakTimings() != null) {
                    for (TimeBreak b : config.breakTimings()) {
                        LocalTime bStart = parseTime(b.startTime());
                        LocalTime bEnd = parseTime(b.endTime());
                        if (current.isBefore(bEnd) && slotEnd.isAfter(bStart)) {
                            inBreak = true;
                            break;
                        }
                    }
                }

                boolean isBlocked = false;
                String blockReason = null;
                if (config.temporaryUnavailablePeriods() != null) {
                    for (BlockedPeriod bp : config.temporaryUnavailablePeriods()) {
                        if (dateStr.equals(bp.date())) {
                            LocalTime blkStart = parseTime(bp.startTime());
                            LocalTime blkEnd = parseTime(bp.endTime());
                            if (current.isBefore(blkEnd) && slotEnd.isAfter(blkStart)) {
                                isBlocked = true;
                                blockReason = bp.reason() != null ? bp.reason() : "Blocked by Doctor";
                                break;
                            }
                        }
                    }
                }

                boolean isBooked = existingAppointments.stream().anyMatch(a -> {
                    if (a.getStatus() != null && ("CANCELLED".equalsIgnoreCase(a.getStatus()) || "REJECTED".equalsIgnoreCase(a.getStatus()))) {
                        return false;
                    }
                    if (!dateStr.equals(a.getAppointmentDate())) return false;
                    LocalTime existingStart = parseTime(a.getAppointmentTime());
                    LocalTime existingEnd = existingStart.plusMinutes(duration);
                    return slotTime.isBefore(existingEnd) && slotEnd.isAfter(existingStart);
                });

                if (inBreak) {
                    // Break slots are not available
                } else if (isElapsedToday) {
                    slots.add(new GeneratedSlot(slotTimeFormatted, false, "Past time slot"));
                } else if (isBlocked) {
                    slots.add(new GeneratedSlot(slotTimeFormatted, false, "Unavailable: " + blockReason));
                } else if (isBooked) {
                    slots.add(new GeneratedSlot(slotTimeFormatted, false, "Already Booked"));
                } else if (capacityReached) {
                    slots.add(new GeneratedSlot(slotTimeFormatted, false, "Daily Capacity Exceeded"));
                } else {
                    slots.add(new GeneratedSlot(slotTimeFormatted, true, "Available"));
                }

                current = current.plusMinutes(slotInterval);
            }
        }
        return slots;
    }
}
