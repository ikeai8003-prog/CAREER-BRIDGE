package com.careerbridge.readiness;

import com.careerbridge.common.JsonUtils;
import com.careerbridge.config.ApiException;
import com.careerbridge.profiles.ProfileRepository;
import com.careerbridge.security.SecurityUtils;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.time.Duration;
import java.time.Instant;
import java.util.*;

/**
 * Job-readiness assessment: the AI agent writes a paper for her target role, she answers it against a server-side clock,
 * and gets a 0-100 readiness score with a level per skill. Choice questions are graded here; written ones by the agent's rubric.
 * Start and submit are not @Transactional: calls to the agent can take a minute and must not hold a database transaction open.
 */
@RestController
@RequestMapping("/api/readiness")
public class ReadinessController {
    private static final Set<String> LEVELS = Set.of("Beginner", "Intermediate", "Experienced");
    private static final int GRACE_SECONDS = 15, GAP_BELOW = 60, MAX_ANSWER = 3000, EXTRA_MINUTES_CODING = 15;

    private final ReadinessAssessmentRepository repo;
    private final ReadinessAgentClient agent;
    private final ProfileRepository profiles;
    private final JsonUtils json;
    private final int minutes, dailyLimit;

    public ReadinessController(ReadinessAssessmentRepository repo, ReadinessAgentClient agent, ProfileRepository profiles, JsonUtils json,
                               @Value("${careerbridge.readiness.minutes:20}") int minutes,
                               @Value("${careerbridge.readiness.daily-limit:5}") int dailyLimit) {
        this.repo = repo;
        this.agent = agent;
        this.profiles = profiles;
        this.json = json;
        this.minutes = minutes;
        this.dailyLimit = dailyLimit;
    }

    @GetMapping
    public Map<String, Object> overview() {
        String userId = me();
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("minutes", minutes);
        out.put("codingMinutes", minutes + EXTRA_MINUTES_CODING);
        out.put("suggestedRole", profiles.findByUserId(userId).map(p -> Objects.toString(p.getTargetRole(), "")).orElse(""));
        out.put("open", repo.findFirstByUserIdAndSubmittedAtIsNullOrderByCreatedAtDesc(userId).map(this::paperView).orElse(null));
        out.put("history", repo.findTop10ByUserIdAndSubmittedAtIsNotNullOrderByCreatedAtDesc(userId).stream().map(this::summary).toList());
        return out;
    }

    /** Starts a new assessment, or returns the unfinished one. */
    @PostMapping
    public Map<String, Object> start(@RequestBody Map<String, Object> body) {
        String userId = me();
        Optional<ReadinessAssessment> open = repo.findFirstByUserIdAndSubmittedAtIsNullOrderByCreatedAtDesc(userId);
        if (open.isPresent()) {
            ReadinessAssessment a = open.get();
            if (secondsLeft(a) > 0) { record(a, "page_reload", 0); a = repo.save(a); }   // seen by the server, so it cannot be skipped
            return paperView(a);
        }
        String role = Objects.toString(body.get("targetRole"), "").trim(), level = Objects.toString(body.get("level"), "Beginner");
        if (role.length() < 2 || role.length() > 120) throw bad("Enter the job role you want to be assessed for.");
        if (!LEVELS.contains(level)) throw bad("Choose Beginner, Intermediate or Experienced.");
        String mode = Objects.toString(body.get("mode"), "PRACTICE");
        if (!ExamRules.MODES.contains(mode)) throw bad("Choose Practice, Standard or Verified.");
        if ("VERIFIED".equals(mode) && !Boolean.TRUE.equals(body.get("consent"))) throw bad("Please agree to the camera and microphone checks first.");
        if (repo.countByUserIdAndCreatedAtAfter(userId, Instant.now().minus(Duration.ofDays(1))) >= dailyLimit) {
            throw new ApiException(HttpStatus.TOO_MANY_REQUESTS, "You can take " + dailyLimit + " assessments a day. Please come back tomorrow.");
        }
        Map<String, Object> paper = agent.generate(role, level, background(userId));
        if (!(paper.get("questions") instanceof List<?> qs) || qs.size() < 4 || !(paper.get("skills") instanceof List<?>)) {
            throw new ApiException(HttpStatus.BAD_GATEWAY, "Could not prepare the assessment. Please try again.");
        }
        ReadinessAssessment a = new ReadinessAssessment();
        a.setUserId(userId);
        a.setTargetRole(role);
        a.setLevel(level);
        a.setMode(mode);
        if (ExamRules.enforced(mode)) a.setIntegrity(100);
        a.setPaperJson(json.toJson(paper));
        boolean coding = qs.stream().anyMatch(q -> "code".equals(((Map<?, ?>) q).get("type")));
        a.setDeadlineAt(Instant.now().plus(Duration.ofMinutes(minutes + (coding ? EXTRA_MINUTES_CODING : 0))));
        return paperView(repo.save(a));
    }

    @GetMapping("/{id}")
    public Map<String, Object> result(@PathVariable String id) {
        ReadinessAssessment a = own(id);
        return a.getSubmittedAt() == null ? paperView(a) : resultView(a);
    }

    @PutMapping("/{id}/answers")
    @Transactional
    public Map<String, Object> autosave(@PathVariable String id, @RequestBody Map<String, Object> body) {
        ReadinessAssessment a = ownLocked(id);
        if (a.getSubmittedAt() != null) throw bad("This assessment was already submitted.");
        return Map.of("saved", saveAnswers(a, body), "secondsLeft", secondsLeft(a));
    }

    /** One detected event, with her latest answers so nothing is lost if this one ends the exam. */
    @PostMapping("/{id}/events")
    @Transactional
    public Map<String, Object> event(@PathVariable String id, @RequestBody Map<String, Object> body) {
        ReadinessAssessment a = ownLocked(id);
        String type = Objects.toString(body.get("type"), "");
        ExamRules.Rule rule = ExamRules.EVENTS.get(type);
        // page_reload is recorded by the server only; camera events only mean something in Verified mode
        if (rule == null || "page_reload".equals(type) || (rule.camera() && !"VERIFIED".equals(a.getMode()))) throw bad("Unknown exam event.");
        if (a.getSubmittedAt() == null && secondsLeft(a) > 0) {
            saveAnswers(a, body);
            record(a, type, body.get("durationMs") instanceof Number n ? Math.max(0, Math.min(3_600_000, n.longValue())) : 0);
            repo.save(a);
        }
        return Map.of("counted", rule.counted() && ExamRules.enforced(a.getMode()), "violations", a.getViolations(),
                "maxViolations", ExamRules.MAX_VIOLATIONS, "ended", secondsLeft(a) == 0);
    }

    /** After the deadline the last autosaved answers are graded, whatever the app sends. */
    @PostMapping("/{id}/submit")
    public Map<String, Object> submit(@PathVariable String id, @RequestBody Map<String, Object> body) {
        ReadinessAssessment a = own(id);
        if (a.getSubmittedAt() != null) return resultView(a);   // double click or a retry after a lost response
        if (a.getEndReason() == null) a.setEndReason(secondsLeft(a) > 0 ? "SUBMITTED" : "TIME_UP");
        saveAnswers(a, body);
        grade(a);
        return resultView(repo.save(a));
    }

    // ------------------------------------------------------------------ grading

    private void grade(ReadinessAssessment a) {
        Map<String, Object> paper = json.parseMap(a.getPaperJson());
        List<?> qs = (List<?>) paper.get("questions");
        List<Object> answers = json.parseList(a.getAnswersJson());
        Map<String, double[]> bySkill = new LinkedHashMap<>();   // skill -> {marks, max}
        List<Map<String, Object>> review = new ArrayList<>();
        for (int i = 0; i < qs.size(); i++) {
            Map<?, ?> q = (Map<?, ?>) qs.get(i);
            Object given = i < answers.size() ? answers.get(i) : null;
            double max = ((Number) q.get("marks")).doubleValue(), marks;
            Map<String, Object> r = new LinkedHashMap<>();
            r.put("type", q.get("type"));
            r.put("skill", q.get("skill"));
            r.put("question", q.get("question"));
            r.put("answer", given);
            if (typed(q)) {
                Map<String, Object> g = agent.grade(a.getTargetRole(), q, Objects.toString(given, ""));
                marks = g.get("marks") instanceof Number n ? Math.max(0, Math.min(max, n.doubleValue())) : 0;
                r.put("modelAnswer", q.get("modelAnswer"));
                if (q.get("language") != null) r.put("language", q.get("language"));
                for (String k : List.of("points", "feedback", "flags", "gradedBy")) r.put(k, g.get(k));
            } else {
                int key = ((Number) q.get("answerIndex")).intValue();
                marks = given instanceof Number n && n.intValue() == key ? max : 0;
                r.put("options", q.get("options"));
                r.put("answerIndex", key);
                r.put("explanation", q.get("explanation"));
            }
            r.put("marks", marks);
            r.put("maxMarks", max);
            review.add(r);
            double[] t = bySkill.computeIfAbsent(Objects.toString(q.get("skill")), k -> new double[2]);
            t[0] += marks;
            t[1] += max;
        }
        double got = 0, total = 0;
        List<Map<String, Object>> skills = new ArrayList<>();
        for (Object o : (List<?>) paper.get("skills")) {
            Map<?, ?> s = (Map<?, ?>) o;
            double[] t = bySkill.get(Objects.toString(s.get("name")));
            if (t == null) continue;
            int pct = percent(t[0], t[1]);
            skills.add(Map.of("name", s.get("name"), "objectives", s.get("objectives"), "percent", pct, "gap", pct < GAP_BELOW));
        }
        for (double[] t : bySkill.values()) { got += t[0]; total += t[1]; }
        skills.sort(Comparator.comparingInt(s -> (Integer) s.get("percent")));   // weakest first: the order to study in
        int score = percent(got, total);
        a.setScore(score);
        a.setBand(score >= 80 ? "READY" : score >= 60 ? "ALMOST_READY" : score >= 40 ? "BUILDING" : "STARTING");
        a.setResultJson(json.toJson(Map.of("skills", skills, "review", review, "marks", Math.round(got * 100) / 100.0, "maxMarks", total)));
        a.setSubmittedAt(Instant.now());
    }

    private static int percent(double got, double max) { return max <= 0 ? 0 : (int) Math.round(got * 100 / max); }

    // ------------------------------------------------------------------ exam rules

    private void record(ReadinessAssessment a, String type, long durationMs) {
        ExamRules.Rule rule = ExamRules.EVENTS.get(type);
        List<Object> log = new ArrayList<>(a.getEventsJson() == null ? List.of() : json.parseList(a.getEventsJson()));
        if (log.size() < ExamRules.MAX_EVENTS) log.add(Map.of("type", type, "at", Instant.now().toString(), "durationMs", durationMs));
        a.setEventsJson(json.toJson(log));
        if ("tab_switch".equals(type)) a.setTabSwitches(a.getTabSwitches() + 1);
        if (!ExamRules.enforced(a.getMode())) return;
        a.setIntegrity(Math.max(0, a.getIntegrity() - rule.weight()));
        if (!rule.counted()) return;
        a.setViolations(a.getViolations() + 1);
        if (a.getViolations() >= ExamRules.MAX_VIOLATIONS) {   // close it now, past the grace time: only saved answers are graded
            a.setEndReason("VIOLATIONS");
            a.setDeadlineAt(Instant.now().minusSeconds(GRACE_SECONDS + 1));
        }
    }

    /** Events grouped for reading: [{type, label, count}]. */
    static List<Map<String, Object>> eventSummary(ReadinessAssessment a, JsonUtils json) {
        Map<String, Integer> counts = new LinkedHashMap<>();
        if (a.getEventsJson() != null) for (Object o : json.parseList(a.getEventsJson())) counts.merge(Objects.toString(((Map<?, ?>) o).get("type")), 1, Integer::sum);
        List<Map<String, Object>> out = new ArrayList<>();
        counts.forEach((t, n) -> out.add(Map.of("type", t, "label", ExamRules.EVENTS.get(t).label(), "count", n)));
        return out;
    }

    // ------------------------------------------------------------------ helpers

    private boolean saveAnswers(ReadinessAssessment a, Map<String, Object> body) {
        if (Instant.now().isAfter(a.getDeadlineAt().plusSeconds(GRACE_SECONDS)) || !(body.get("answers") instanceof List<?> in)) return false;
        List<?> qs = (List<?>) json.parseMap(a.getPaperJson()).get("questions");
        List<Object> clean = new ArrayList<>();
        for (int i = 0; i < qs.size(); i++) {
            Object v = i < in.size() ? in.get(i) : null;
            if (typed((Map<?, ?>) qs.get(i))) clean.add(v instanceof String s ? s.substring(0, Math.min(MAX_ANSWER, s.length())) : "");
            else clean.add(v instanceof Number n && n.intValue() >= 0 && n.intValue() <= 3 ? n.intValue() : null);
        }
        a.setAnswersJson(json.toJson(clean));
        repo.save(a);
        return true;
    }

    /** The paper without answer key, explanations, model answers or rubrics. */
    private Map<String, Object> paperView(ReadinessAssessment a) {
        List<Map<String, Object>> qs = new ArrayList<>();
        for (Object o : (List<?>) json.parseMap(a.getPaperJson()).get("questions")) {
            Map<?, ?> q = (Map<?, ?>) o;
            Map<String, Object> v = new LinkedHashMap<>();
            for (String k : List.of("type", "skill", "question", "marks", "options", "language", "starterCode", "examples")) if (q.get(k) != null) v.put(k, q.get(k));
            qs.add(v);
        }
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("id", a.getId());
        out.put("status", "OPEN");
        out.put("targetRole", a.getTargetRole());
        out.put("level", a.getLevel());
        out.put("questions", qs);
        out.put("answers", a.getAnswersJson() == null ? List.of() : json.parseList(a.getAnswersJson()));
        out.put("mode", a.getMode());
        out.put("violations", a.getViolations());
        out.put("maxViolations", ExamRules.MAX_VIOLATIONS);
        out.put("secondsLeft", secondsLeft(a));
        return out;
    }

    private Map<String, Object> summary(ReadinessAssessment a) {
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("id", a.getId());
        out.put("status", "SUBMITTED");
        out.put("targetRole", a.getTargetRole());
        out.put("level", a.getLevel());
        out.put("score", a.getScore());
        out.put("band", a.getBand());
        out.put("submittedAt", a.getSubmittedAt());
        out.put("mode", a.getMode());
        out.put("integrity", a.getIntegrity());
        return out;
    }

    private Map<String, Object> resultView(ReadinessAssessment a) {
        Map<String, Object> out = summary(a);
        out.put("endReason", a.getEndReason());
        out.put("events", eventSummary(a, json));
        out.putAll(json.parseMap(a.getResultJson()));
        return out;
    }

    /** Answered by typing (written or code) and scored by the agent, not by option number. */
    private static boolean typed(Map<?, ?> q) { return "written".equals(q.get("type")) || "code".equals(q.get("type")); }

    private static long secondsLeft(ReadinessAssessment a) { return Math.max(0, Duration.between(Instant.now(), a.getDeadlineAt()).toSeconds()); }

    private ReadinessAssessment own(String id) {
        return repo.findByIdAndUserId(id, me()).orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Assessment not found"));
    }

    private ReadinessAssessment ownLocked(String id) {
        return repo.lockByIdAndUserId(id, me()).orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Assessment not found"));
    }

    private String background(String userId) {
        String s = profiles.findByUserId(userId).map(p -> "previous role: " + Objects.toString(p.getPreviousRole(), "not given")
                + "; years of experience: " + Objects.toString(p.getYearsExperience(), "not given")
                + "; skills: " + Objects.toString(p.getSkills(), "not given")).orElse("not given");
        return s.length() > 1000 ? s.substring(0, 1000) : s;
    }

    private static String me() { return SecurityUtils.requireCurrentUser().getId(); }
    private static ApiException bad(String m) { return new ApiException(HttpStatus.BAD_REQUEST, m); }
}
