package com.careerbridge.wellness;

import com.careerbridge.config.ApiException;
import com.careerbridge.healthrecords.Reminder;
import com.careerbridge.healthrecords.ReminderRepository;
import com.careerbridge.security.SecurityUtils;
import org.springframework.http.HttpStatus;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.time.Instant;
import java.time.LocalDate;
import java.util.*;
import java.util.regex.Pattern;

/**
 * Medicine schedules (as instructed by her prescriber), dose log and water log.
 * Nothing here recommends, starts, stops or changes a medicine.
 */
@RestController
@RequestMapping("/api/wellness")
public class WellnessController {
    static final String MEDICATION_DISCLAIMER = "Use medication only as directed by your prescriber or the official medicine "
            + "instructions. Do not start, stop or change a dose based on this tool.";
    private static final Pattern TIME = Pattern.compile("^([01]\\d|2[0-3]):[0-5]\\d$");
    private static final Pattern DATE = Pattern.compile("^\\d{4}-\\d{2}-\\d{2}$");
    private static final Set<String> SOURCES = Set.of("PRESCRIPTION", "MEDICINE_LABEL", "DOCTOR_ADVICE", "REPORT_ADVICE", "USER");
    private static final Set<String> DOSE_STATUS = Set.of("TAKEN", "SKIPPED", "DELAYED");

    private final MedicationScheduleRepository schedules;
    private final DoseLogRepository doses;
    private final HydrationEntryRepository water;
    private final WellnessGoalRepository goals;
    private final ReminderRepository reminders;

    public WellnessController(MedicationScheduleRepository schedules, DoseLogRepository doses, HydrationEntryRepository water,
                              WellnessGoalRepository goals, ReminderRepository reminders) {
        this.schedules = schedules;
        this.doses = doses;
        this.water = water;
        this.goals = goals;
        this.reminders = reminders;
    }

    // ------------------------------------------------------------------ medicines

    /** Schedules plus today's doses (her local date) with what she recorded. */
    @GetMapping("/medications")
    public Map<String, Object> medications(@RequestParam(required = false) String date) {
        String userId = SecurityUtils.requireCurrentUser().getId();
        String day = date != null && DATE.matcher(date).matches() ? date : LocalDate.now().toString();
        Map<String, String> logged = new HashMap<>();
        for (DoseLog d : doses.findByUserIdAndDoseDate(userId, day)) logged.put(d.getScheduleId() + "|" + d.getDoseTime(), d.getStatus());
        List<Map<String, Object>> today = new ArrayList<>();
        List<MedicationSchedule> list = schedules.findByUserIdOrderByCreatedAtAsc(userId);
        for (MedicationSchedule s : list) {
            if (!Boolean.TRUE.equals(s.getActive()) || day.compareTo(s.getStartDate()) < 0
                    || (s.getEndDate() != null && day.compareTo(s.getEndDate()) > 0)) continue;
            for (String t : s.getTimesCsv().split(",")) {
                Map<String, Object> dose = new LinkedHashMap<>();
                dose.put("scheduleId", s.getId());
                dose.put("name", s.getName());
                dose.put("doseText", s.getDoseText());
                dose.put("time", t);
                dose.put("status", logged.getOrDefault(s.getId() + "|" + t, "PENDING"));
                today.add(dose);
            }
        }
        today.sort(Comparator.comparing(m -> (String) m.get("time")));
        return Map.of("schedules", list, "today", today, "date", day, "disclaimer", MEDICATION_DISCLAIMER);
    }

    @PostMapping("/medications")
    @Transactional
    public Map<String, Object> addMedication(@RequestBody Map<String, Object> body) {
        String userId = SecurityUtils.requireCurrentUser().getId();
        String name = text(body.get("name"), 120);
        if (name == null) throw bad("Medicine name is required.");
        List<String> times = new ArrayList<>();
        if (body.get("times") instanceof List<?> l) for (Object o : l) times.add(String.valueOf(o).trim());
        if (times.isEmpty() || times.size() > 6 || !times.stream().allMatch(t -> TIME.matcher(t).matches())) {
            throw bad("Give 1 to 6 times as HH:MM, exactly as on the prescription or label.");
        }
        String start = text(body.get("startDate"), 10);
        if (start == null || !DATE.matcher(start).matches()) throw bad("Start date must be YYYY-MM-DD.");
        String end = text(body.get("endDate"), 10);
        if (end != null && (!DATE.matcher(end).matches() || end.compareTo(start) < 0)) throw bad("End date must be after the start date.");
        String source = Optional.ofNullable(text(body.get("source"), 30)).map(String::toUpperCase).orElse("USER");
        if (!SOURCES.contains(source)) source = "USER";

        MedicationSchedule s = new MedicationSchedule();
        s.setUserId(userId);
        s.setName(name);
        s.setDoseText(text(body.get("doseText"), 120));
        s.setTimesCsv(String.join(",", new TreeSet<>(times)));
        s.setStartDate(start);
        s.setEndDate(end);
        s.setInstructions(text(body.get("instructions"), 300));
        s.setSource(source);

        // One daily reminder per dose time. The app sends the first time in her timezone (remindAt, same order as times).
        List<String> ids = new ArrayList<>();
        if (body.get("remindAt") instanceof List<?> at) {
            for (int i = 0; i < at.size() && i < times.size(); i++) {
                Instant due;
                try { due = Instant.parse(String.valueOf(at.get(i))); } catch (Exception e) { continue; }
                Reminder r = new Reminder();
                r.setUserId(userId);
                r.setTitle(name + (s.getDoseText() != null ? " (" + s.getDoseText() + ")" : ""));
                r.setNotes(s.getInstructions());
                r.setType("MEDICINE");
                r.setRepeatRule("DAILY");
                r.setNextDueAt(due);
                r.setSource("MEDICATION");
                ids.add(reminders.save(r).getId());
            }
        }
        s.setReminderIdsCsv(ids.isEmpty() ? null : String.join(",", ids));
        return Map.of("message", "Medicine schedule added", "schedule", schedules.save(s), "disclaimer", MEDICATION_DISCLAIMER);
    }

    /** Pause or resume tracking (this does not mean stopping the medicine). */
    @PatchMapping("/medications/{id}")
    @Transactional
    public Map<String, Object> updateMedication(@PathVariable String id, @RequestBody Map<String, Object> body) {
        MedicationSchedule s = own(id);
        if (body.get("active") instanceof Boolean b) {
            s.setActive(b);
            for (Reminder r : linkedReminders(s)) { r.setActive(b); reminders.save(r); }
        }
        return Map.of("schedule", schedules.save(s));
    }

    @DeleteMapping("/medications/{id}")
    @Transactional
    public Map<String, Object> deleteMedication(@PathVariable String id) {
        MedicationSchedule s = own(id);
        reminders.deleteAll(linkedReminders(s));
        doses.deleteByScheduleId(s.getId());
        schedules.delete(s);
        return Map.of("message", "Medicine schedule removed");
    }

    @PostMapping("/medications/{id}/doses")
    @Transactional
    public Map<String, Object> logDose(@PathVariable String id, @RequestBody Map<String, Object> body) {
        MedicationSchedule s = own(id);
        String date = text(body.get("date"), 10);
        String time = text(body.get("time"), 5);
        String status = Optional.ofNullable(text(body.get("status"), 10)).map(String::toUpperCase).orElse("");
        if (date == null || !DATE.matcher(date).matches()) throw bad("Date must be YYYY-MM-DD.");
        if (time == null || !Arrays.asList(s.getTimesCsv().split(",")).contains(time)) throw bad("That time is not in this schedule.");
        if (!DOSE_STATUS.contains(status)) throw bad("Status must be TAKEN, SKIPPED or DELAYED.");
        if (date.compareTo(LocalDate.now().plusDays(1).toString()) > 0) throw bad("You cannot log a future dose.");
        DoseLog d = doses.findByScheduleIdAndDoseDateAndDoseTime(s.getId(), date, time).orElseGet(DoseLog::new);
        d.setUserId(s.getUserId());
        d.setScheduleId(s.getId());
        d.setDoseDate(date);
        d.setDoseTime(time);
        d.setStatus(status);
        d.setLoggedAt(Instant.now());
        return Map.of("dose", doses.save(d));
    }

    // ------------------------------------------------------------------ water

    @GetMapping("/hydration")
    public Map<String, Object> hydration(@RequestParam(required = false) String date) {
        String userId = SecurityUtils.requireCurrentUser().getId();
        String day = date != null && DATE.matcher(date).matches() ? date : LocalDate.now().toString();
        List<HydrationEntry> entries = water.findByUserIdAndEntryDateOrderByLoggedAtAsc(userId, day);
        int total = entries.stream().mapToInt(HydrationEntry::getAmountMl).sum();
        WellnessGoal g = goals.findById(userId).orElse(null);
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("date", day);
        out.put("totalMl", total);
        out.put("entries", entries);
        out.put("targetMl", g == null ? null : g.getHydrationTargetMl());
        out.put("targetSource", g == null ? null : g.getTargetSource());
        return out;
    }

    @PostMapping("/hydration")
    @Transactional
    public Map<String, Object> addWater(@RequestBody Map<String, Object> body) {
        String userId = SecurityUtils.requireCurrentUser().getId();
        int ml = number(body.get("amountMl"));
        if (ml < 50 || ml > 2000) throw bad("Amount must be between 50 and 2000 ml.");
        String date = text(body.get("date"), 10);
        HydrationEntry e = new HydrationEntry();
        e.setUserId(userId);
        e.setAmountMl(ml);
        e.setEntryDate(date != null && DATE.matcher(date).matches() ? date : LocalDate.now().toString());
        return Map.of("entry", water.save(e));
    }

    @DeleteMapping("/hydration/{id}")
    @Transactional
    public Map<String, Object> deleteWater(@PathVariable String id) {
        String userId = SecurityUtils.requireCurrentUser().getId();
        HydrationEntry e = water.findById(id).filter(x -> x.getUserId().equals(userId)).orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Entry not found"));
        water.delete(e);
        return Map.of("message", "Removed");
    }

    /** Her own or her clinician's target. Send null to clear it. */
    @PutMapping("/hydration/target")
    @Transactional
    public Map<String, Object> setTarget(@RequestBody Map<String, Object> body) {
        String userId = SecurityUtils.requireCurrentUser().getId();
        WellnessGoal g = goals.findById(userId).orElseGet(() -> { WellnessGoal n = new WellnessGoal(); n.setUserId(userId); return n; });
        if (body.get("targetMl") == null) {
            g.setHydrationTargetMl(null);
            g.setTargetSource(null);
        } else {
            int ml = number(body.get("targetMl"));
            if (ml < 500 || ml > 6000) throw bad("Target must be between 500 and 6000 ml.");
            g.setHydrationTargetMl(ml);
            g.setTargetSource("CLINICIAN".equalsIgnoreCase(String.valueOf(body.get("source"))) ? "CLINICIAN" : "USER");
        }
        return Map.of("goal", goals.save(g));
    }

    // ------------------------------------------------------------------ helpers

    private MedicationSchedule own(String id) {
        return schedules.findByIdAndUserId(id, SecurityUtils.requireCurrentUser().getId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Medicine schedule not found"));
    }

    private List<Reminder> linkedReminders(MedicationSchedule s) {
        if (s.getReminderIdsCsv() == null) return List.of();
        return reminders.findAllById(Arrays.asList(s.getReminderIdsCsv().split(","))).stream()
                .filter(r -> r.getUserId().equals(s.getUserId())).toList();
    }

    private static ApiException bad(String msg) { return new ApiException(HttpStatus.BAD_REQUEST, msg); }

    private static String text(Object o, int max) {
        if (o == null) return null;
        String s = o.toString().trim();
        return s.isEmpty() ? null : (s.length() > max ? s.substring(0, max) : s);
    }

    private static int number(Object o) {
        try { return (int) Math.round(Double.parseDouble(String.valueOf(o))); } catch (Exception e) { throw bad("A number is required."); }
    }
}
