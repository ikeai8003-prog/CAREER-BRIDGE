package com.careerbridge.healthrecords;

import com.careerbridge.config.ApiException;
import com.careerbridge.security.AuthenticatedUser;
import com.careerbridge.security.SecurityUtils;
import org.springframework.http.HttpStatus;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import tools.jackson.databind.ObjectMapper;

import java.time.Instant;
import java.time.format.DateTimeParseException;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.regex.Pattern;

/**
 * Saved health reports and reminders. Everything is scoped to the authenticated user.
 * Records are only created when the user explicitly approves them in the UI.
 */
@RestController
public class HealthRecordsController {

    private static final Set<String> TYPES = Set.of("MEDICINE", "TEST", "APPOINTMENT", "OTHER");
    private static final Set<String> REPEATS = Set.of("NONE", "DAILY", "WEEKLY");
    private static final Pattern DATE = Pattern.compile("^\\d{4}-\\d{2}-\\d{2}$");
    private static final int MAX_REMINDERS = 100;

    private final HealthReportRepository reports;
    private final ReminderRepository reminders;
    private final ObjectMapper objectMapper;

    public HealthRecordsController(HealthReportRepository reports, ReminderRepository reminders, ObjectMapper objectMapper) {
        this.reports = reports;
        this.reminders = reminders;
        this.objectMapper = objectMapper;
    }

    // ------------------------------------------------------------ reports

    @GetMapping("/api/health-reports")
    public Map<String, Object> listReports() {
        return Map.of("reports", reports.findByUserIdOrderByCreatedAtDesc(SecurityUtils.requireCurrentUser().getId()));
    }

    @PostMapping("/api/health-reports")
    @Transactional
    public Map<String, Object> saveReport(@RequestBody Map<String, Object> body) {
        AuthenticatedUser user = SecurityUtils.requireCurrentUser();
        Object tests = body.get("tests");
        if (!(tests instanceof List<?> list) || list.isEmpty() || list.size() > 100) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "A report must contain between 1 and 100 tests.");
        }
        HealthReport r = new HealthReport();
        r.setUserId(user.getId());
        r.setTitle(text(body.get("title"), 191, "Lab report"));
        String date = text(body.get("reportDate"), 10, null);
        r.setReportDate(date != null && DATE.matcher(date).matches() ? date : null);
        r.setLabName(text(body.get("labName"), 191, null));
        r.setSource(text(body.get("source"), 20, null));
        r.setSummary(text(body.get("summary"), 4000, null));
        r.setAdvice(text(body.get("advice"), 2000, null));
        r.setTestsJson(objectMapper.writeValueAsString(list));
        r.setAbnormalCount((int) list.stream()
                .filter(t -> t instanceof Map<?, ?> m && ("LOW".equals(m.get("status")) || "HIGH".equals(m.get("status"))))
                .count());
        return Map.of("message", "Report saved", "report", reports.save(r));
    }

    @DeleteMapping("/api/health-reports/{id}")
    @Transactional
    public Map<String, Object> deleteReport(@PathVariable String id) {
        HealthReport r = reports.findByIdAndUserId(id, SecurityUtils.requireCurrentUser().getId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Report not found"));
        reports.delete(r);
        return Map.of("message", "Report deleted");
    }

    // ------------------------------------------------------------ reminders

    @GetMapping("/api/reminders")
    public Map<String, Object> listReminders() {
        return Map.of("reminders", reminders.findByUserIdOrderByNextDueAtAsc(SecurityUtils.requireCurrentUser().getId()));
    }

    @PostMapping("/api/reminders")
    @Transactional
    public Map<String, Object> createReminder(@RequestBody Map<String, Object> body) {
        AuthenticatedUser user = SecurityUtils.requireCurrentUser();
        List<Reminder> existing = reminders.findByUserIdOrderByNextDueAtAsc(user.getId());
        if (existing.size() >= MAX_REMINDERS) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "You have reached the limit of " + MAX_REMINDERS + " reminders.");
        }
        String title = text(body.get("title"), 191, null);
        if (title == null) throw new ApiException(HttpStatus.BAD_REQUEST, "Title is required.");
        String type = upper(body.get("type"), "OTHER");
        String repeat = upper(body.get("repeatRule"), "NONE");
        if (!TYPES.contains(type)) throw new ApiException(HttpStatus.BAD_REQUEST, "Invalid reminder type.");
        if (!REPEATS.contains(repeat)) throw new ApiException(HttpStatus.BAD_REQUEST, "Invalid repeat rule.");
        Instant due = instant(body.get("nextDueAt"));
        if (due.isBefore(Instant.now().minusSeconds(60))) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Reminder time must be in the future.");
        }
        // Pressing "Add" twice (or approving the same suggestion again) must not create a duplicate.
        for (Reminder e : existing) {
            if (title.equalsIgnoreCase(e.getTitle()) && e.getNextDueAt() != null
                    && Math.abs(java.time.Duration.between(due, e.getNextDueAt()).getSeconds()) < 60
                    && !Boolean.FALSE.equals(e.getActive())) {
                return Map.of("message", "This reminder already exists", "reminder", e, "duplicate", true);
            }
        }
        Reminder r = new Reminder();
        r.setUserId(user.getId());
        r.setTitle(title);
        r.setNotes(text(body.get("notes"), 500, null));
        r.setType(type);
        r.setRepeatRule(repeat);
        r.setNextDueAt(due);
        r.setSource(text(body.get("source"), 20, "MANUAL"));
        return Map.of("message", "Reminder added", "reminder", reminders.save(r));
    }

    @PatchMapping("/api/reminders/{id}")
    @Transactional
    public Map<String, Object> updateReminder(@PathVariable String id, @RequestBody Map<String, Object> body) {
        Reminder r = reminders.findByIdAndUserId(id, SecurityUtils.requireCurrentUser().getId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Reminder not found"));
        if (body.get("active") instanceof Boolean b) {
            if (b && !r.getNextDueAt().isAfter(Instant.now())) {
                Instant next = ReminderScheduler.nextOccurrence(r.getNextDueAt(), r.getRepeatRule(), Instant.now());
                if (next == null) throw new ApiException(HttpStatus.BAD_REQUEST, "This one-time reminder has passed. Create a new one.");
                r.setNextDueAt(next);
            }
            r.setActive(b);
        }
        // Edit: title, notes, repeat and time (a new time also switches the reminder back on).
        if (body.containsKey("title")) {
            String title = text(body.get("title"), 191, null);
            if (title == null) throw new ApiException(HttpStatus.BAD_REQUEST, "Title is required.");
            r.setTitle(title);
        }
        if (body.containsKey("notes")) r.setNotes(text(body.get("notes"), 500, null));
        if (body.containsKey("repeatRule")) {
            String repeat = upper(body.get("repeatRule"), "NONE");
            if (!REPEATS.contains(repeat)) throw new ApiException(HttpStatus.BAD_REQUEST, "Invalid repeat rule.");
            r.setRepeatRule(repeat);
        }
        if (body.containsKey("type")) {
            String type = upper(body.get("type"), "OTHER");
            if (!TYPES.contains(type)) throw new ApiException(HttpStatus.BAD_REQUEST, "Invalid reminder type.");
            r.setType(type);
        }
        if (body.get("nextDueAt") != null) {
            Instant due = instant(body.get("nextDueAt"));
            if (due.isBefore(Instant.now().minusSeconds(60))) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "Reminder time must be in the future.");
            }
            r.setNextDueAt(due);
            r.setActive(true);
        }
        return Map.of("message", "Reminder updated", "reminder", reminders.save(r));
    }

    @DeleteMapping("/api/reminders/{id}")
    @Transactional
    public Map<String, Object> deleteReminder(@PathVariable String id) {
        Reminder r = reminders.findByIdAndUserId(id, SecurityUtils.requireCurrentUser().getId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Reminder not found"));
        reminders.delete(r);
        return Map.of("message", "Reminder deleted");
    }

    // ------------------------------------------------------------ helpers

    private static String text(Object o, int max, String fallback) {
        if (o == null) return fallback;
        String s = o.toString().trim();
        if (s.isEmpty()) return fallback;
        return s.length() > max ? s.substring(0, max) : s;
    }

    private static String upper(Object o, String fallback) {
        String s = text(o, 20, fallback);
        return s == null ? null : s.toUpperCase();
    }

    private static Instant instant(Object o) {
        try {
            return Instant.parse(String.valueOf(o));
        } catch (DateTimeParseException | NullPointerException e) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "nextDueAt must be an ISO-8601 instant, e.g. 2026-12-01T08:30:00Z.");
        }
    }
}
