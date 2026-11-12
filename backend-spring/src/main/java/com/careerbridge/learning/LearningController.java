package com.careerbridge.learning;

import com.careerbridge.config.ApiException;
import com.careerbridge.profiles.Profile;
import com.careerbridge.profiles.ProfileRepository;
import com.careerbridge.security.AuthenticatedUser;
import com.careerbridge.security.SecurityUtils;
import org.springframework.http.HttpStatus;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.time.Instant;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

@RestController
@RequestMapping("/api/learning")
public class LearningController {

    private final CourseRepository courseRepository;
    private final LearningResourceRepository learningResourceRepository;
    private final LearningProgressRepository learningProgressRepository;
    private final ProfileRepository profileRepository;

    public LearningController(
            CourseRepository courseRepository,
            LearningResourceRepository learningResourceRepository,
            LearningProgressRepository learningProgressRepository,
            ProfileRepository profileRepository
    ) {
        this.courseRepository = courseRepository;
        this.learningResourceRepository = learningResourceRepository;
        this.learningProgressRepository = learningProgressRepository;
        this.profileRepository = profileRepository;
    }

    @GetMapping("/courses")
    public Map<String, Object> listCourses(
            @RequestParam(required = false) String category,
            @RequestParam(required = false) String difficulty,
            @RequestParam(required = false) String search
    ) {
        AuthenticatedUser current = SecurityUtils.getOptionalCurrentUser();
        List<Course> all = courseRepository.findAllByOrderByCreatedAtDesc();
        String q = search != null ? search.trim().toLowerCase() : "";

        List<Course> filtered = all.stream().filter(c -> {
            if (category != null && !category.isBlank() && !"ALL".equalsIgnoreCase(category)
                    && !category.equalsIgnoreCase(c.getCategory())) {
                return false;
            }
            if (difficulty != null && !difficulty.isBlank() && !"ALL".equalsIgnoreCase(difficulty)
                    && !difficulty.equalsIgnoreCase(c.getDifficulty())) {
                return false;
            }
            if (!q.isEmpty()) {
                boolean match = contains(c.getTitle(), q) || contains(c.getDescription(), q)
                        || contains(c.getTags(), q) || contains(c.getTargetRoles(), q);
                if (!match) return false;
            }
            return true;
        }).toList();

        Map<String, LearningProgress> progressMap = current == null ? Map.of()
                : learningProgressRepository.findByUserId(current.getId())
                .stream().collect(Collectors.toMap(LearningProgress::getCourseId, p -> p, (a, b) -> a));

        List<Map<String, Object>> result = new ArrayList<>();
        for (Course c : filtered) {
            Map<String, Object> item = new LinkedHashMap<>();
            item.put("id", c.getId());
            item.put("title", c.getTitle());
            item.put("description", c.getDescription());
            item.put("category", c.getCategory());
            item.put("difficulty", c.getDifficulty());
            item.put("duration", c.getDuration());
            item.put("provider", c.getProvider());
            item.put("isFree", c.getIsFree());
            item.put("url", c.getUrl());
            item.put("targetRoles", c.getTargetRoles());
            item.put("tags", c.getTags());
            item.put("createdAt", c.getCreatedAt());
            item.put("updatedAt", c.getUpdatedAt());
            LearningProgress p = progressMap.get(c.getId());
            item.put("userProgress", p);
            result.add(item);
        }
        return Map.of("courses", result);
    }

    @GetMapping("/resources")
    public Map<String, Object> listResources(
            @RequestParam(required = false) String skill,
            @RequestParam(required = false) String category,
            @RequestParam(required = false) String search,
            @RequestParam(required = false) String difficulty
    ) {
        List<LearningResource> all = learningResourceRepository.findAllByOrderByCreatedAtDesc();
        String q = search != null ? search.trim().toLowerCase() : "";
        String sk = skill != null ? skill.trim().toLowerCase() : "";

        List<LearningResource> filtered = all.stream().filter(r -> {
            if (!sk.isEmpty() && !"all".equals(sk) && !contains(r.getSkill(), sk) && !contains(r.getTitle(), sk)) {
                return false;
            }
            if (category != null && !category.isBlank() && !"ALL".equalsIgnoreCase(category)
                    && !category.equalsIgnoreCase(r.getCategory())) {
                return false;
            }
            if (difficulty != null && !difficulty.isBlank() && !"ALL".equalsIgnoreCase(difficulty)
                    && !difficulty.equalsIgnoreCase(r.getDifficulty())) {
                return false;
            }
            if (!q.isEmpty()) {
                boolean match = contains(r.getTitle(), q) || contains(r.getDescription(), q)
                        || contains(r.getSkill(), q) || contains(r.getPlatform(), q);
                if (!match) return false;
            }
            return true;
        }).toList();

        return Map.of("resources", filtered);
    }

    @GetMapping("/progress")
    public Map<String, Object> getProgress() {
        AuthenticatedUser current = SecurityUtils.requireCurrentUser();
        List<LearningProgress> items = learningProgressRepository.findByUserId(current.getId());
        long completed = items.stream().filter(i -> "COMPLETED".equalsIgnoreCase(i.getStatus())).count();
        long inProgress = items.stream().filter(i -> "IN_PROGRESS".equalsIgnoreCase(i.getStatus())).count();
        return Map.of(
                "progress", items,
                "stats", Map.of(
                        "total", items.size(),
                        "completed", completed,
                        "inProgress", inProgress
                )
        );
    }

    @PostMapping("/progress")
    @Transactional
    public Map<String, Object> upsertProgress(@RequestBody Map<String, Object> body) {
        AuthenticatedUser current = SecurityUtils.requireCurrentUser();
        String courseId = body.get("courseId") != null ? body.get("courseId").toString().trim() : null;
        if (courseId == null || courseId.isBlank()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "courseId is required.");
        }

        LearningProgress progress = learningProgressRepository.findByUserIdAndCourseId(current.getId(), courseId)
                .orElseGet(() -> {
                    LearningProgress p = new LearningProgress();
                    p.setUserId(current.getId());
                    p.setCourseId(courseId);
                    return p;
                });

        if (body.get("progressPercent") instanceof Number n) {
            int pct = Math.max(0, Math.min(100, n.intValue()));
            progress.setProgressPercent(pct);
            if (pct == 100) {
                progress.setStatus("COMPLETED");
                progress.setCompletedAt(Instant.now());
            } else if (pct > 0 && "NOT_STARTED".equals(progress.getStatus())) {
                progress.setStatus("IN_PROGRESS");
            }
        }
        if (body.get("status") != null && !body.get("status").toString().isBlank()) {
            String st = body.get("status").toString().trim().toUpperCase();
            progress.setStatus(st);
            if ("COMPLETED".equals(st)) {
                progress.setProgressPercent(100);
                if (progress.getCompletedAt() == null) progress.setCompletedAt(Instant.now());
            }
        }
        if (body.get("completedLessons") instanceof Number n) progress.setCompletedLessons(n.intValue());
        if (body.get("totalLessons") instanceof Number n) progress.setTotalLessons(n.intValue());
        if (body.containsKey("notes")) progress.setNotes(body.get("notes") != null ? body.get("notes").toString() : null);

        learningProgressRepository.save(progress);

        Profile p = profileRepository.findByUserId(current.getId()).orElse(null);
        if (p != null && "COMPLETED".equals(progress.getStatus())) {
            p.setReadinessScore(Math.min(100, (p.getReadinessScore() != null ? p.getReadinessScore() : 65) + 5));
            profileRepository.save(p);
        }

        return Map.of("message", "Progress updated", "progress", progress);
    }

    private boolean contains(String field, String needle) {
        return field != null && field.toLowerCase().contains(needle);
    }
}

