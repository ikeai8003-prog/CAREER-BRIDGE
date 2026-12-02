package com.careerbridge.training;

import com.careerbridge.common.JsonUtils;
import com.careerbridge.config.ApiException;
import com.careerbridge.profiles.ProfileRepository;
import com.careerbridge.security.SecurityUtils;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.time.Instant;
import java.util.*;

/**
 * From-scratch training: approved learning path -> lesson per module -> module quiz -> final exam.
 * Grading happens here in code; answer keys never leave the server before an attempt is submitted.
 */
@RestController
@RequestMapping("/api/training")
public class TrainingController {
    private final LearningPathRepository paths;
    private final LearningModuleRepository modules;
    private final ExamAttemptRepository attempts;
    private final TrainingContentClient content;
    private final ProfileRepository profiles;
    private final JsonUtils json;
    private final int passPercent;

    public TrainingController(LearningPathRepository paths, LearningModuleRepository modules, ExamAttemptRepository attempts,
                              TrainingContentClient content, ProfileRepository profiles, JsonUtils json,
                              @Value("${careerbridge.training.pass-percent:70}") int passPercent) {
        this.paths = paths;
        this.modules = modules;
        this.attempts = attempts;
        this.content = content;
        this.profiles = profiles;
        this.json = json;
        this.passPercent = passPercent;
    }

    @GetMapping("/paths")
    public Map<String, Object> myPaths() {
        String userId = me();
        List<Map<String, Object>> out = new ArrayList<>();
        for (LearningPath p : paths.findByUserIdOrderByCreatedAtDesc(userId)) out.add(view(p));
        return Map.of("paths", out, "passPercent", passPercent);
    }

    @PostMapping("/paths")
    @Transactional
    public Map<String, Object> createPath(@RequestBody Map<String, Object> body) {
        String userId = me();
        String title = text(body.get("title"), 160), role = text(body.get("targetRole"), 120);
        if (title == null || role == null) throw bad("Title and target role are required.");
        List<?> mods = body.get("modules") instanceof List<?> l ? l : List.of();
        if (mods.size() < 3 || mods.size() > 6) throw bad("A learning path needs 3 to 6 modules.");
        if (paths.findByUserIdOrderByCreatedAtDesc(userId).stream().filter(p -> "ACTIVE".equals(p.getStatus())).count() >= 3) {
            throw bad("You already have 3 active learning paths. Finish one first.");
        }
        LearningPath p = new LearningPath();
        p.setUserId(userId);
        p.setTitle(title);
        p.setTargetRole(role);
        p = paths.save(p);
        int pos = 0;
        for (Object o : mods) {
            if (!(o instanceof Map<?, ?> m)) throw bad("Each module needs a title and objectives.");
            String mt = text(m.get("title"), 160);
            List<String> objs = new ArrayList<>();
            if (m.get("objectives") instanceof List<?> ol) for (Object x : ol) { String t = text(x, 200); if (t != null) objs.add(t); }
            if (mt == null || objs.size() < 2) throw bad("Each module needs a title and at least 2 objectives.");
            LearningModule lm = new LearningModule();
            lm.setPathId(p.getId());
            lm.setPosition(pos);
            lm.setTitle(mt);
            lm.setObjectivesJson(json.toJson(objs.subList(0, Math.min(4, objs.size()))));
            lm.setStatus(pos == 0 ? "AVAILABLE" : "LOCKED");
            modules.save(lm);
            pos++;
        }
        return Map.of("path", view(p));
    }

    /** The lesson for a module, written once for her and then kept. */
    @PostMapping("/modules/{id}/lesson")
    @Transactional
    public Map<String, Object> lesson(@PathVariable String id) {
        LearningModule m = ownModule(id);
        if ("LOCKED".equals(m.getStatus())) throw bad("Finish the previous module first.");
        if (m.getLessonJson() == null) {
            LearningPath p = paths.findById(m.getPathId()).orElseThrow();
            Map<String, Object> lesson = content.lesson(p.getTargetRole(), m.getTitle(), objectives(m), background(p.getUserId()));
            lesson.remove("provider");
            m.setLessonJson(json.toJson(lesson));
            modules.save(m);
        }
        return Map.of("moduleId", m.getId(), "lesson", json.parseMap(m.getLessonJson()));
    }

    @PostMapping("/modules/{id}/quiz")
    @Transactional
    public Map<String, Object> moduleQuiz(@PathVariable String id) {
        LearningModule m = ownModule(id);
        if ("LOCKED".equals(m.getStatus())) throw bad("Finish the previous module first.");
        LearningPath p = paths.findById(m.getPathId()).orElseThrow();
        return startAttempt(p, m, "QUIZ", content.questions(p.getTargetRole(), m.getTitle(), objectives(m), 5));
    }

    @PostMapping("/paths/{id}/final-exam")
    @Transactional
    public Map<String, Object> finalExam(@PathVariable String id) {
        LearningPath p = paths.findByIdAndUserId(id, me()).orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Learning path not found"));
        List<LearningModule> list = modules.findByPathIdOrderByPositionAsc(p.getId());
        if (list.stream().anyMatch(m -> !"COMPLETED".equals(m.getStatus()))) throw bad("Pass every module quiz before the final exam.");
        List<String> all = new ArrayList<>();
        for (LearningModule m : list) all.addAll(objectives(m));
        String topics = String.join("; ", list.stream().map(LearningModule::getTitle).toList());
        return startAttempt(p, null, "FINAL", content.questions(p.getTargetRole(), topics, all, 10));
    }

    @PostMapping("/attempts/{id}/submit")
    @Transactional
    public Map<String, Object> submit(@PathVariable String id, @RequestBody Map<String, Object> body) {
        ExamAttempt a = attempts.findByIdAndUserId(id, me()).orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Attempt not found"));
        if (a.getSubmittedAt() != null) throw bad("This attempt was already submitted.");
        List<Object> qs = json.parseList(a.getQuestionsJson());
        List<?> answers = body.get("answers") instanceof List<?> l ? l : List.of();
        if (answers.size() != qs.size()) throw bad("Answer every question before submitting.");
        int score = 0;
        List<Map<String, Object>> review = new ArrayList<>();
        for (int i = 0; i < qs.size(); i++) {
            Map<?, ?> q = (Map<?, ?>) qs.get(i);
            int correct = ((Number) q.get("answerIndex")).intValue();
            int given = answers.get(i) instanceof Number n ? n.intValue() : -1;
            if (given == correct) score++;
            review.add(Map.of("correct", given == correct, "answerIndex", correct, "explanation", Objects.toString(q.get("explanation"), "")));
        }
        boolean passed = score * 100 >= passPercent * qs.size();
        a.setScore(score);
        a.setPassed(passed);
        a.setSubmittedAt(Instant.now());
        attempts.save(a);

        LearningPath p = paths.findById(a.getPathId()).orElseThrow();
        if ("QUIZ".equals(a.getKind())) {
            LearningModule m = modules.findById(a.getModuleId()).orElseThrow();
            if (m.getBestScore() == null || score > m.getBestScore()) { m.setBestScore(score); m.setBestTotal(qs.size()); }
            if (passed && !"COMPLETED".equals(m.getStatus())) {
                m.setStatus("COMPLETED");
                m.setCompletedAt(Instant.now());
                modules.findByPathIdOrderByPositionAsc(p.getId()).stream()
                        .filter(n -> n.getPosition() == m.getPosition() + 1 && "LOCKED".equals(n.getStatus()))
                        .findFirst().ifPresent(n -> { n.setStatus("AVAILABLE"); modules.save(n); });
            }
            modules.save(m);
        } else if (passed && !"COMPLETED".equals(p.getStatus())) {
            p.setStatus("COMPLETED");
            p.setFinalScore(score);
            p.setFinalTotal(qs.size());
            p.setPassedAt(Instant.now());
            paths.save(p);
        } else if (!passed && (p.getFinalScore() == null || score > p.getFinalScore()) && !"COMPLETED".equals(p.getStatus())) {
            p.setFinalScore(score);
            p.setFinalTotal(qs.size());
            paths.save(p);
        }
        return Map.of("score", score, "total", qs.size(), "passed", passed, "passPercent", passPercent, "review", review, "path", view(p));
    }

    // ------------------------------------------------------------------ helpers

    private Map<String, Object> startAttempt(LearningPath p, LearningModule m, String kind, List<Map<String, Object>> questions) {
        List<Map<String, Object>> clean = new ArrayList<>(), forApp = new ArrayList<>();
        for (Map<String, Object> q : questions) {
            Object idx = q.get("answerIndex");
            if (!(q.get("options") instanceof List<?> opts) || opts.size() != 4 || !(idx instanceof Number n) || n.intValue() < 0 || n.intValue() > 3) continue;
            clean.add(Map.of("question", Objects.toString(q.get("question"), ""), "options", opts, "answerIndex", n.intValue(),
                    "explanation", Objects.toString(q.get("explanation"), "")));
            forApp.add(Map.of("question", Objects.toString(q.get("question"), ""), "options", opts));
        }
        if (clean.size() < 3) throw new ApiException(HttpStatus.BAD_GATEWAY, "Could not prepare questions. Please try again.");
        ExamAttempt a = new ExamAttempt();
        a.setUserId(p.getUserId());
        a.setPathId(p.getId());
        a.setModuleId(m == null ? null : m.getId());
        a.setKind(kind);
        a.setQuestionsJson(json.toJson(clean));
        a.setSource(content.questionSource());
        a.setTotal(clean.size());
        a = attempts.save(a);
        return Map.of("attemptId", a.getId(), "kind", kind, "questions", forApp, "passPercent", passPercent);
    }

    private Map<String, Object> view(LearningPath p) {
        List<Map<String, Object>> ms = new ArrayList<>();
        for (LearningModule m : modules.findByPathIdOrderByPositionAsc(p.getId())) {
            Map<String, Object> v = new LinkedHashMap<>();
            v.put("id", m.getId());
            v.put("position", m.getPosition());
            v.put("title", m.getTitle());
            v.put("objectives", objectives(m));
            v.put("status", m.getStatus());
            v.put("hasLesson", m.getLessonJson() != null);
            v.put("bestScore", m.getBestScore());
            v.put("bestTotal", m.getBestTotal());
            v.put("completedAt", m.getCompletedAt());
            ms.add(v);
        }
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("id", p.getId());
        out.put("title", p.getTitle());
        out.put("targetRole", p.getTargetRole());
        out.put("status", p.getStatus());
        out.put("finalScore", p.getFinalScore());
        out.put("finalTotal", p.getFinalTotal());
        out.put("passedAt", p.getPassedAt());
        out.put("createdAt", p.getCreatedAt());
        out.put("modules", ms);
        out.put("completedModules", ms.stream().filter(x -> "COMPLETED".equals(x.get("status"))).count());
        return out;
    }

    private LearningModule ownModule(String id) {
        LearningModule m = modules.findById(id).orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Module not found"));
        paths.findByIdAndUserId(m.getPathId(), me()).orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Module not found"));
        return m;
    }

    private List<String> objectives(LearningModule m) { return json.parseStringList(m.getObjectivesJson()); }

    private String background(String userId) {
        return profiles.findByUserId(userId).map(pr -> String.join("; ", List.of(
                "previous role: " + Objects.toString(pr.getPreviousRole(), "not given"),
                "break: " + Objects.toString(pr.getBreakDuration(), "not given"),
                "skills: " + Objects.toString(pr.getSkills(), "not given")))).orElse("not given");
    }

    private static String me() { return SecurityUtils.requireCurrentUser().getId(); }
    private static ApiException bad(String m) { return new ApiException(HttpStatus.BAD_REQUEST, m); }
    private static String text(Object o, int max) {
        if (o == null) return null;
        String s = o.toString().trim();
        return s.isEmpty() ? null : (s.length() > max ? s.substring(0, max) : s);
    }
}
