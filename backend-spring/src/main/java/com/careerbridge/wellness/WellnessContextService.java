package com.careerbridge.wellness;

import org.springframework.stereotype.Service;

import java.util.*;

/** Minimal medicine / water context for the Health assistant (read-only). */
@Service
public class WellnessContextService {
    private final MedicationScheduleRepository schedules;
    private final DoseLogRepository doses;
    private final HydrationEntryRepository water;
    private final WellnessGoalRepository goals;

    public WellnessContextService(MedicationScheduleRepository schedules, DoseLogRepository doses,
                                  HydrationEntryRepository water, WellnessGoalRepository goals) {
        this.schedules = schedules;
        this.doses = doses;
        this.water = water;
        this.goals = goals;
    }

    public Map<String, Object> medications(String userId, String day) {
        Map<String, String> logged = new HashMap<>();
        for (DoseLog d : doses.findByUserIdAndDoseDate(userId, day)) logged.put(d.getScheduleId() + "|" + d.getDoseTime(), d.getStatus());
        List<Map<String, Object>> list = new ArrayList<>(), today = new ArrayList<>();
        for (MedicationSchedule s : schedules.findByUserIdOrderByCreatedAtAsc(userId)) {
            list.add(Map.of("name", s.getName(), "doseText", Objects.toString(s.getDoseText(), ""), "timesCsv", s.getTimesCsv(),
                    "active", s.getActive(), "source", s.getSource()));
            boolean onToday = Boolean.TRUE.equals(s.getActive()) && day.compareTo(s.getStartDate()) >= 0
                    && (s.getEndDate() == null || day.compareTo(s.getEndDate()) <= 0);
            if (onToday) for (String t : s.getTimesCsv().split(","))
                today.add(Map.of("name", s.getName(), "time", t, "status", logged.getOrDefault(s.getId() + "|" + t, "PENDING")));
        }
        return Map.of("schedules", list, "today", today);
    }

    public Map<String, Object> hydration(String userId, String day) {
        int total = water.findByUserIdAndEntryDateOrderByLoggedAtAsc(userId, day).stream().mapToInt(HydrationEntry::getAmountMl).sum();
        WellnessGoal g = goals.findById(userId).orElse(null);
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("totalMl", total);
        out.put("targetMl", g == null ? null : g.getHydrationTargetMl());
        out.put("targetSource", g == null ? null : g.getTargetSource());
        return out;
    }
}
