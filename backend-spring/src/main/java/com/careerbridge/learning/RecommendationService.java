package com.careerbridge.learning;

import com.careerbridge.profiles.CareerGapPassportEntry;
import com.careerbridge.profiles.PassportRepository;
import com.careerbridge.profiles.Profile;
import com.careerbridge.profiles.ProfileRepository;
import org.springframework.stereotype.Service;

import java.util.*;
import java.util.stream.Collectors;

/**
 * Personalised learning recommendations from her own data only:
 * weak quiz topics (strongest), target role, her approved plan (Passport career goals), then her skills.
 * Every result carries the plain reason it was recommended. Nothing is scored without a real match.
 */
@Service
public class RecommendationService {
    private static final Set<String> STOP = Set.of("and", "the", "for", "with", "your", "you", "from", "into", "that", "this", "days",
            "day", "week", "weeks", "plan", "career", "return", "returning", "back", "job", "jobs", "role", "roles", "new", "get",
            "apply", "update", "refresh", "build", "learn", "course", "courses", "practice", "goal", "skills", "skill", "work",
            "phase", "month", "months", "start", "complete", "prepare", "using", "use", "basic", "basics", "online", "free",
            "are", "was", "will", "can", "have", "has", "had", "each", "per", "least", "more", "most", "also", "them", "they",
            "their", "our", "via", "any", "all", "one", "two", "three", "track", "tools", "team", "follow", "settle", "ready",
            "approval", "review", "weekly", "daily", "hours", "time", "first", "next", "help", "make", "keep", "set", "add");

    private final ProfileRepository profiles;
    private final PassportRepository passport;
    private final SkillAssessmentRepository assessments;
    private final CourseRepository courses;
    private final LearningResourceRepository resources;
    private final LearningProgressRepository progress;

    public RecommendationService(ProfileRepository profiles, PassportRepository passport, SkillAssessmentRepository assessments,
                                 CourseRepository courses, LearningResourceRepository resources, LearningProgressRepository progress) {
        this.profiles = profiles;
        this.passport = passport;
        this.assessments = assessments;
        this.courses = courses;
        this.resources = resources;
        this.progress = progress;
    }

    /** What we know about her interests, from her own records. */
    public record Signals(List<String> weakSkills, String targetRole, Set<String> planTerms, Set<String> skills) {
        boolean isEmpty() { return weakSkills.isEmpty() && (targetRole == null || targetRole.isBlank()) && planTerms.isEmpty() && skills.isEmpty(); }
    }

    public Signals signals(String userId) {
        Profile p = profiles.findByUserId(userId).orElse(null);
        List<String> weak = assessments.findTop20ByUserIdOrderByCreatedAtDesc(userId).stream()
                .filter(a -> a.getTotal() != null && a.getTotal() > 0 && a.getScore() * 1.0 / a.getTotal() < 0.6)
                .map(SkillAssessment::getSkill).filter(Objects::nonNull).distinct().limit(5).toList();
        Set<String> plan = new LinkedHashSet<>();
        for (CareerGapPassportEntry e : passport.findByUserIdOrderBySortOrderAscCreatedAtDesc(userId)) {
            if ("CAREER_GOAL".equalsIgnoreCase(e.getCategory())) plan.addAll(terms(e.getTitle() + " " + e.getDescription()));
        }
        Set<String> skills = new LinkedHashSet<>();
        if (p != null && p.getSkills() != null) {
            for (String s : p.getSkills().split("[,;|]")) if (s.trim().length() > 1) skills.add(s.trim().toLowerCase());
        }
        String target = p == null ? null : (p.getTargetRole() != null && !p.getTargetRole().isBlank() ? p.getTargetRole() : p.getPreviousRole());
        return new Signals(weak, target, plan, skills);
    }

    public List<Map<String, Object>> recommendCourses(String userId, int limit) {
        Signals s = signals(userId);
        Set<String> enrolled = progress.findByUserId(userId).stream().map(LearningProgress::getCourseId).collect(Collectors.toSet());
        List<Map<String, Object>> out = new ArrayList<>();
        for (Course c : courses.findAllByOrderByCreatedAtDesc()) {
            if (enrolled.contains(c.getId())) continue;
            Scored sc = score(s, c.getTitle() + " " + c.getTags(), c.getTargetRoles(), c.getDescription());
            if (sc.points > 0) out.add(item(c, sc));
        }
        out.sort((a, b) -> Integer.compare((int) b.get("matchPoints"), (int) a.get("matchPoints")));
        if (out.isEmpty()) {   // nothing matches yet: say so honestly
            for (Course c : courses.findAllByOrderByCreatedAtDesc()) {
                if (enrolled.contains(c.getId()) || out.size() >= limit) continue;
                Map<String, Object> m = item(c, new Scored(0, List.of(s.isEmpty()
                        ? "New on CareerBridge. Add your skills or target role to get personal picks."
                        : "New on CareerBridge (no direct match with your goals yet).")));
                out.add(m);
            }
        }
        return out.stream().limit(limit).toList();
    }

    public List<Map<String, Object>> recommendResources(String userId, int limit) {
        Signals s = signals(userId);
        List<Map<String, Object>> out = new ArrayList<>();
        for (LearningResource r : resources.findAllByOrderByCreatedAtDesc()) {
            Scored sc = score(s, r.getTitle() + " " + r.getSkill(), r.getCategory(), r.getDescription());
            if (sc.points == 0) continue;
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("id", r.getId());
            m.put("title", r.getTitle());
            m.put("skill", r.getSkill());
            m.put("resourceType", r.getResourceType());
            m.put("platform", r.getPlatform());
            m.put("url", r.getResourceUrl());
            m.put("matchPoints", sc.points);
            m.put("reasons", sc.reasons);
            out.add(m);
        }
        out.sort((a, b) -> Integer.compare((int) b.get("matchPoints"), (int) a.get("matchPoints")));
        return out.stream().limit(limit).toList();
    }

    // ------------------------------------------------------------------ scoring

    record Scored(int points, List<String> reasons) {}

    static Scored score(Signals s, String titleAndTags, String roles, String description) {
        String head = lower(titleAndTags), roleText = lower(roles), body = lower(description);
        int pts = 0;
        List<String> why = new ArrayList<>();
        for (String w : s.weakSkills()) {
            if (containsPhrase(head + " " + body, w)) { pts += 5; why.add("Your quiz showed " + w + " needs practice"); }
        }
        if (s.targetRole() != null && !s.targetRole().isBlank()) {
            Set<String> roleTerms = terms(s.targetRole());
            long hits = roleTerms.stream().filter(t -> roleText.contains(t) || head.contains(t)).count();
            if (!roleTerms.isEmpty() && hits * 2 >= roleTerms.size()) { pts += 3; why.add("Fits your goal: " + s.targetRole()); }
        }
        // Whole words only, and at least two shared words, so one common word is not called a match.
        List<String> planHits = s.planTerms().stream().filter(t -> containsPhrase(head, t)).limit(4).toList();
        if (planHits.size() >= 2) { pts += 2 * planHits.size(); why.add("Part of your saved plan (" + String.join(", ", planHits) + ")"); }
        List<String> skillHits = s.skills().stream().filter(k -> containsPhrase(head, k)).limit(3).toList();
        if (!skillHits.isEmpty()) { pts += skillHits.size(); why.add("Builds on your skills: " + String.join(", ", skillHits)); }
        return new Scored(pts, why);
    }

    private static Map<String, Object> item(Course c, Scored sc) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", c.getId());
        m.put("title", c.getTitle());
        m.put("description", c.getDescription());
        m.put("category", c.getCategory());
        m.put("difficulty", c.getDifficulty());
        m.put("duration", c.getDuration());
        m.put("provider", c.getProvider());
        m.put("isFree", c.getIsFree());
        m.put("url", c.getUrl());
        m.put("tags", c.getTags());
        m.put("matchPoints", sc.points);
        m.put("reasons", sc.reasons);
        return m;
    }

    static Set<String> terms(String text) {
        Set<String> out = new LinkedHashSet<>();
        for (String w : lower(text).split("[^a-z0-9+#.]+")) {
            String t = w.replaceAll("^[.]+|[.]+$", "");
            if (t.length() >= 3 && !STOP.contains(t) && !t.chars().allMatch(Character::isDigit)) out.add(t);
        }
        return out;
    }

    private static boolean containsPhrase(String text, String phrase) {
        String p = lower(phrase).trim();
        return !p.isEmpty() && (" " + text + " ").matches("(?s).*[^a-z0-9]" + java.util.regex.Pattern.quote(p) + "[^a-z0-9].*");
    }

    private static String lower(String s) { return s == null ? "" : s.toLowerCase(Locale.ROOT); }
}
