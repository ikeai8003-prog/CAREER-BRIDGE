package com.careerbridge.readiness;

import com.careerbridge.common.JsonUtils;
import com.careerbridge.users.User;
import com.careerbridge.users.UserRepository;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.*;
import java.util.stream.Collectors;

/** Read-only integrity list for admins (role enforced for /api/admin/**). Practice attempts and answers are never shown. */
@RestController
@RequestMapping("/api/admin/readiness")
public class ReadinessAdminController {
    private final ReadinessAssessmentRepository repo;
    private final UserRepository users;
    private final JsonUtils json;

    public ReadinessAdminController(ReadinessAssessmentRepository repo, UserRepository users, JsonUtils json) {
        this.repo = repo;
        this.users = users;
        this.json = json;
    }

    @GetMapping
    public Map<String, Object> latest() {
        List<ReadinessAssessment> list = repo.findTop100BySubmittedAtIsNotNullAndModeNotOrderBySubmittedAtDesc("PRACTICE");
        Map<String, String> emails = users.findAllById(list.stream().map(ReadinessAssessment::getUserId).distinct().toList()).stream()
                .collect(Collectors.toMap(User::getId, u -> Objects.toString(u.getEmail(), "")));
        List<Map<String, Object>> out = new ArrayList<>();
        for (ReadinessAssessment a : list) {
            Map<String, Object> v = new LinkedHashMap<>();
            v.put("id", a.getId());
            v.put("email", emails.getOrDefault(a.getUserId(), ""));
            v.put("targetRole", a.getTargetRole());
            v.put("level", a.getLevel());
            v.put("mode", a.getMode());
            v.put("score", a.getScore());
            v.put("integrity", a.getIntegrity());
            v.put("violations", a.getViolations());
            v.put("endReason", a.getEndReason());
            v.put("events", ReadinessController.eventSummary(a, json));
            v.put("submittedAt", a.getSubmittedAt());
            out.add(v);
        }
        return Map.of("assessments", out);
    }
}
