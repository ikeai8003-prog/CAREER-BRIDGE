package com.careerbridge.badges;

import com.careerbridge.applications.JobApplication;
import com.careerbridge.applications.JobApplicationRepository;
import com.careerbridge.common.JsonUtils;
import com.careerbridge.config.ApiException;
import com.careerbridge.config.AppProperties;
import com.careerbridge.jobs.JobRepository;
import com.careerbridge.profiles.CareerGapPassportEntry;
import com.careerbridge.profiles.PassportRepository;
import com.careerbridge.profiles.Profile;
import com.careerbridge.profiles.ProfileRepository;
import com.careerbridge.security.SecurityUtils;
import com.careerbridge.training.TrainingSummaryService;
import com.careerbridge.users.UserRepository;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Instant;
import java.util.*;

/**
 * Career Gap Passport journey (from her real records) and the signed CareerBridge job-ready badge.
 * Job-ready rule (in code): she passed the final exam of a learning path.
 * Badge = exact JSON payload + HMAC-SHA256 signature by the server; anyone can verify it at a public link.
 */
@RestController
public class BadgeController {
    private final UserRepository users;
    private final ProfileRepository profiles;
    private final PassportRepository passport;
    private final JobApplicationRepository applications;
    private final JobRepository jobs;
    private final TrainingSummaryService training;
    private final PassportBadgeRepository badges;
    private final JsonUtils json;
    private final byte[] key;

    public BadgeController(UserRepository users, ProfileRepository profiles, PassportRepository passport,
                           JobApplicationRepository applications, JobRepository jobs, TrainingSummaryService training,
                           PassportBadgeRepository badges, JsonUtils json, AppProperties props,
                           @Value("${careerbridge.badge.secret:}") String badgeSecret) {
        this.users = users;
        this.profiles = profiles;
        this.passport = passport;
        this.applications = applications;
        this.jobs = jobs;
        this.training = training;
        this.badges = badges;
        this.json = json;
        String secret = badgeSecret != null && !badgeSecret.isBlank() ? badgeSecret : props.getJwt().getSecret();
        // separate key for badges even when it falls back to the sign-in secret
        this.key = secret == null || secret.length() < 16 ? null : ("careerbridge-badge-v1:" + secret).getBytes(StandardCharsets.UTF_8);
    }

    @GetMapping("/api/passport/journey")
    public Map<String, Object> journey() {
        String userId = SecurityUtils.requireCurrentUser().getId();
        Profile profile = profiles.findByUserId(userId).orElse(null);
        List<Map<String, Object>> events = new ArrayList<>();
        users.findById(userId).ifPresent(u -> event(events, u.getCreatedAt(), "JOINED", "Joined CareerBridge", null));
        if (profile != null && profile.getBreakDuration() != null && !profile.getBreakDuration().isBlank()) {
            event(events, null, "BREAK", "Career break: " + profile.getBreakDuration(), profile.getBreakReason());
        }
        boolean planSaved = false;
        for (CareerGapPassportEntry e : passport.findByUserIdOrderBySortOrderAscCreatedAtDesc(userId)) {
            boolean goal = "CAREER_GOAL".equalsIgnoreCase(e.getCategory());
            planSaved |= goal;
            event(events, e.getCreatedAt(), goal ? "PLAN" : "PASSPORT", (goal ? "Saved career plan: " : "Added to Passport: ") + e.getTitle(), null);
        }
        List<Map<String, Object>> paths = training.summaries(userId);
        Map<String, Object> passedPath = null;
        int modulesDone = 0, modulesTotal = 0;
        for (Map<String, Object> p : paths) {
            event(events, (Instant) p.get("createdAt"), "PATH", "Started learning path: " + p.get("title"), "For " + p.get("targetRole"));
            @SuppressWarnings("unchecked") List<Map<String, Object>> done = (List<Map<String, Object>>) p.get("completedModules");
            modulesDone += done.size();
            modulesTotal += (int) p.get("moduleCount");
            for (Map<String, Object> m : done) {
                event(events, (Instant) m.get("completedAt"), "MODULE", "Passed module: " + m.get("title"), score(m.get("score"), m.get("total")));
            }
            if (p.get("passedAt") != null) {
                event(events, (Instant) p.get("passedAt"), "EXAM", "Passed final exam: " + p.get("title"), score(p.get("finalScore"), p.get("finalTotal")));
                if (passedPath == null) passedPath = p;
            }
        }
        List<JobApplication> apps = applications.findByUserIdOrderByAppliedAtDesc(userId);
        Map<String, String> titles = new HashMap<>();
        jobs.findAllById(apps.stream().map(JobApplication::getJobId).toList()).forEach(j -> titles.put(j.getId(), j.getTitle()));
        for (JobApplication a : apps) event(events, a.getAppliedAt(), "APPLIED", "Applied: " + titles.getOrDefault(a.getJobId(), "a job"), a.getStatus());
        List<Map<String, Object>> myBadges = new ArrayList<>();
        for (PassportBadge b : badges.findByUserIdOrderByIssuedAtDesc(userId)) {
            if (Boolean.TRUE.equals(b.getRevoked())) continue;
            event(events, b.getIssuedAt(), "BADGE", "Received the CareerBridge Job-Ready badge", null);
            myBadges.add(Map.of("id", b.getId(), "issuedAt", b.getIssuedAt(), "payload", json.parseMap(b.getPayloadJson())));
        }
        events.sort(Comparator.comparing((Map<String, Object> e) -> e.get("at") == null ? Instant.EPOCH : (Instant) e.get("at")));

        Map<String, Object> checklist = new LinkedHashMap<>();
        checklist.put("planSaved", planSaved);
        checklist.put("modulesCompleted", modulesDone);
        checklist.put("modulesTotal", modulesTotal);
        checklist.put("finalExamPassed", passedPath != null);
        checklist.put("applications", apps.size());
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("name", profile == null ? null : profile.getFullName());
        out.put("events", events);
        out.put("checklist", checklist);
        out.put("jobReady", passedPath != null);
        out.put("readyAt", passedPath == null ? null : passedPath.get("passedAt"));
        out.put("readyFor", passedPath == null ? null : passedPath.get("targetRole"));
        out.put("badges", myBadges);
        out.put("rule", "Job-ready when you pass the final exam of a learning path.");
        return out;
    }

    @PostMapping("/api/passport/badge")
    @Transactional
    public Map<String, Object> issue() {
        String userId = SecurityUtils.requireCurrentUser().getId();
        if (key == null) throw new ApiException(HttpStatus.SERVICE_UNAVAILABLE, "Badges are not set up on this server yet.");
        Map<String, Object> passed = training.summaries(userId).stream().filter(p -> p.get("passedAt") != null).findFirst()
                .orElseThrow(() -> new ApiException(HttpStatus.BAD_REQUEST, "Pass the final exam of a learning path to receive your badge."));
        for (PassportBadge b : badges.findByUserIdOrderByIssuedAtDesc(userId)) {   // one badge per passed path
            if (!Boolean.TRUE.equals(b.getRevoked()) && passed.get("id").equals(json.parseMap(b.getPayloadJson()).get("pathId"))) {
                return Map.of("badge", view(b));
            }
        }
        Profile profile = profiles.findByUserId(userId).orElse(null);
        @SuppressWarnings("unchecked") List<Map<String, Object>> done = (List<Map<String, Object>>) passed.get("completedModules");
        String id = UUID.randomUUID().toString();
        Instant now = Instant.now();
        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("badgeId", id);
        payload.put("issuer", "CareerBridge");
        payload.put("type", "JOB_READY");
        payload.put("name", profile == null || profile.getFullName() == null ? "CareerBridge member" : profile.getFullName());
        payload.put("targetRole", passed.get("targetRole"));
        payload.put("pathId", passed.get("id"));
        payload.put("pathTitle", passed.get("title"));
        payload.put("modulesPassed", done.stream().map(m -> m.get("title")).toList());
        payload.put("finalScore", passed.get("finalScore"));
        payload.put("finalTotal", passed.get("finalTotal"));
        payload.put("readyAt", String.valueOf(passed.get("passedAt")));
        payload.put("issuedAt", now.toString());
        String payloadJson = json.toJson(payload);
        PassportBadge b = new PassportBadge();
        b.setId(id);
        b.setUserId(userId);
        b.setPayloadJson(payloadJson);
        b.setSignature(sign(payloadJson));
        b.setIssuedAt(now);
        return Map.of("badge", view(badges.save(b)));
    }

    /** Public check: anyone with the link can confirm the badge is genuine and unchanged. Shows no contact details. */
    @GetMapping("/api/public/badges/{id}")
    public Map<String, Object> verify(@PathVariable String id) {
        PassportBadge b = badges.findById(id).orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Badge not found"));
        boolean valid = key != null && MessageDigest.isEqual(sign(b.getPayloadJson()).getBytes(StandardCharsets.UTF_8),
                b.getSignature().getBytes(StandardCharsets.UTF_8));
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("valid", valid && !Boolean.TRUE.equals(b.getRevoked()));
        out.put("revoked", Boolean.TRUE.equals(b.getRevoked()));
        out.put("payload", json.parseMap(b.getPayloadJson()));
        out.put("signature", b.getSignature());
        out.put("algorithm", "HMAC-SHA256");
        return out;
    }

    private Map<String, Object> view(PassportBadge b) {
        return Map.of("id", b.getId(), "issuedAt", b.getIssuedAt(), "signature", b.getSignature(),
                "payload", json.parseMap(b.getPayloadJson()), "verifyPath", "/verify/" + b.getId());
    }

    String sign(String payloadJson) {
        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(new SecretKeySpec(key, "HmacSHA256"));
            return HexFormat.of().formatHex(mac.doFinal(payloadJson.getBytes(StandardCharsets.UTF_8)));
        } catch (Exception e) {
            throw new ApiException(HttpStatus.INTERNAL_SERVER_ERROR, "Could not sign the badge.");
        }
    }

    private static void event(List<Map<String, Object>> list, Instant at, String type, String title, String detail) {
        Map<String, Object> e = new LinkedHashMap<>();
        e.put("at", at);
        e.put("type", type);
        e.put("title", title);
        e.put("detail", detail);
        list.add(e);
    }

    private static String score(Object s, Object t) { return s == null || t == null ? null : s + " / " + t; }
}
