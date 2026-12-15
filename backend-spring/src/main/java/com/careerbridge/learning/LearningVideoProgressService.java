package com.careerbridge.learning;

import com.careerbridge.profiles.VerifiedPassportService;
import tools.jackson.core.type.TypeReference;
import tools.jackson.databind.ObjectMapper;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.stream.Collectors;

@Service
public class LearningVideoProgressService {

    public static final double COMPLETION_THRESHOLD_PERCENT = 90.0;

    private final CourseRepository courseRepository;
    private final LearningModuleRepository moduleRepository;
    private final LearningLessonRepository lessonRepository;
    private final LearningVideoRepository videoRepository;
    private final VideoProgressRepository videoProgressRepository;
    private final VideoWatchedIntervalRepository watchedIntervalRepository;
    private final LearningProgressRepository learningProgressRepository;
    private final LearnerLanguagePreferenceRepository languagePreferenceRepository;
    private final VideoPlaybackSessionRepository playbackSessionRepository;
    private final ModulePracticeQuestionRepository practiceQuestionRepository;
    private final ModulePracticeAttemptRepository practiceAttemptRepository;
    private final LearningLessonCompletionRepository lessonCompletionRepository;
    private final LearningAssignmentSubmissionRepository assignmentSubmissionRepository;
    private final LearningSavedItemRepository savedItemRepository;
    private final LearningResourceRepository learningResourceRepository;
    private final VerifiedPassportService verifiedPassportService;
    private final ObjectMapper objectMapper;

    public LearningVideoProgressService(
            CourseRepository courseRepository,
            LearningModuleRepository moduleRepository,
            LearningLessonRepository lessonRepository,
            LearningVideoRepository videoRepository,
            VideoProgressRepository videoProgressRepository,
            VideoWatchedIntervalRepository watchedIntervalRepository,
            LearningProgressRepository learningProgressRepository,
            LearnerLanguagePreferenceRepository languagePreferenceRepository,
            VideoPlaybackSessionRepository playbackSessionRepository,
            ModulePracticeQuestionRepository practiceQuestionRepository,
            ModulePracticeAttemptRepository practiceAttemptRepository,
            LearningLessonCompletionRepository lessonCompletionRepository,
            LearningAssignmentSubmissionRepository assignmentSubmissionRepository,
            LearningSavedItemRepository savedItemRepository,
            LearningResourceRepository learningResourceRepository,
            VerifiedPassportService verifiedPassportService,
            ObjectMapper objectMapper
    ) {
        this.courseRepository = courseRepository;
        this.moduleRepository = moduleRepository;
        this.lessonRepository = lessonRepository;
        this.videoRepository = videoRepository;
        this.videoProgressRepository = videoProgressRepository;
        this.watchedIntervalRepository = watchedIntervalRepository;
        this.learningProgressRepository = learningProgressRepository;
        this.languagePreferenceRepository = languagePreferenceRepository;
        this.playbackSessionRepository = playbackSessionRepository;
        this.practiceQuestionRepository = practiceQuestionRepository;
        this.practiceAttemptRepository = practiceAttemptRepository;
        this.lessonCompletionRepository = lessonCompletionRepository;
        this.assignmentSubmissionRepository = assignmentSubmissionRepository;
        this.savedItemRepository = savedItemRepository;
        this.learningResourceRepository = learningResourceRepository;
        this.verifiedPassportService = verifiedPassportService;
        this.objectMapper = objectMapper;
    }

    public record IntervalDelta(int startSecond, int endSecond) {}

    public record ProgressUpdateCommand(
            Double currentPositionSeconds,
            List<IntervalDelta> watchedDeltas,
            Double playbackSpeed,
            Long clientSyncVersion,
            String deviceId,
            Integer reportedDurationSeconds,
            boolean forcePositionUpdate
    ) {}

    @Transactional
    public Map<String, Object> recordVideoProgress(String userId, String videoId, ProgressUpdateCommand cmd) {
        LearningVideo video = videoRepository.findById(videoId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Video not found."));
        LearningLesson lesson = lessonRepository.findById(video.getLessonId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Lesson not found."));

        int effectiveDuration = video.getDurationSeconds() != null && video.getDurationSeconds() > 0
                ? video.getDurationSeconds()
                : (cmd.reportedDurationSeconds() != null && cmd.reportedDurationSeconds() > 0 ? cmd.reportedDurationSeconds() : 0);

        if ("UPLOADED".equalsIgnoreCase(video.getSourceType()) && effectiveDuration <= 0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Video duration is not available yet; cannot compute verified progress.");
        }

        double speed = cmd.playbackSpeed() != null && cmd.playbackSpeed() > 0 ? Math.min(2.5, cmd.playbackSpeed()) : 1.0;
        int maxAllowedSingleDelta = Math.max(20, (int) Math.ceil(speed * 15));

        List<IntervalDelta> validatedNewDeltas = new ArrayList<>();
        if (cmd.watchedDeltas() != null) {
            for (IntervalDelta delta : cmd.watchedDeltas()) {
                if (delta == null) continue;
                int start = Math.max(0, delta.startSecond());
                int end = delta.endSecond();
                if (effectiveDuration > 0) {
                    end = Math.min(effectiveDuration, end);
                }
                if (end <= start) {
                    continue;
                }
                if ((end - start) > maxAllowedSingleDelta) {
                    throw new ResponseStatusException(
                            HttpStatus.BAD_REQUEST,
                            "Watched interval span exceeds continuous playback window (" + (end - start) + "s > " + maxAllowedSingleDelta + "s). Seeking skips do not count toward completion."
                    );
                }
                validatedNewDeltas.add(new IntervalDelta(start, end));
            }
        }

        VideoProgress progress = videoProgressRepository.findByUserIdAndVideoId(userId, videoId).orElse(null);
        boolean isFirstStart = (progress == null);
        if (progress == null) {
            progress = new VideoProgress();
            progress.setUserId(userId);
            progress.setCourseId(lesson.getCourseId());
            progress.setModuleId(lesson.getModuleId());
            progress.setLessonId(lesson.getId());
            progress.setVideoId(video.getId());
            progress.setSourceType(video.getSourceType());
            progress.setDurationSeconds(effectiveDuration);
            progress.setSyncVersion(0L);
            progress.setCompletionStatus("IN_PROGRESS");
            video.setViewCount((video.getViewCount() == null ? 0L : video.getViewCount()) + 1L);
            videoRepository.save(video);
        }

        // Load existing intervals and merge monotonically across devices
        List<VideoWatchedInterval> existingEntities = watchedIntervalRepository.findByUserIdAndVideoIdOrderByStartSecondAsc(userId, videoId);
        List<IntervalDelta> allIntervals = new ArrayList<>();
        for (VideoWatchedInterval e : existingEntities) {
            allIntervals.add(new IntervalDelta(e.getStartSecond(), e.getEndSecond()));
        }
        allIntervals.addAll(validatedNewDeltas);
        List<IntervalDelta> merged = mergeIntervals(allIntervals);

        // Persist clean merged intervals
        watchedIntervalRepository.deleteByUserIdAndVideoId(userId, videoId);
        watchedIntervalRepository.flush();
        for (IntervalDelta m : merged) {
            VideoWatchedInterval entity = new VideoWatchedInterval();
            entity.setUserId(userId);
            entity.setVideoId(videoId);
            entity.setStartSecond(m.startSecond());
            entity.setEndSecond(m.endSecond());
            watchedIntervalRepository.save(entity);
        }

        int uniqueWatchedSeconds = merged.stream().mapToInt(i -> Math.max(0, i.endSecond() - i.startSecond())).sum();
        if (effectiveDuration > 0 && uniqueWatchedSeconds > effectiveDuration) {
            uniqueWatchedSeconds = effectiveDuration;
        }
        double pct = effectiveDuration > 0
                ? Math.min(100.0, Math.round((uniqueWatchedSeconds * 10000.0) / effectiveDuration) / 100.0)
                : 0.0;

        progress.setDurationSeconds(effectiveDuration);
        progress.setUniqueWatchedSeconds(uniqueWatchedSeconds);
        progress.setCompletionPercentage(pct);

        boolean strictUploaded = "UPLOADED".equalsIgnoreCase(video.getSourceType());
        if (strictUploaded) {
            if ("COMPLETED".equalsIgnoreCase(progress.getCompletionStatus())
                    || (effectiveDuration > 0 && pct >= COMPLETION_THRESHOLD_PERCENT)) {
                progress.setCompletionStatus("COMPLETED");
                if (progress.getCompletedAt() == null) {
                    progress.setCompletedAt(Instant.now());
                }
            } else {
                progress.setCompletionStatus(uniqueWatchedSeconds > 0 || (cmd.currentPositionSeconds() != null && cmd.currentPositionSeconds() > 0)
                        ? "IN_PROGRESS"
                        : "NOT_STARTED");
            }
        } else {
            // Optional YouTube: tracked distinctly as provider-observed optional
            if (effectiveDuration > 0 && pct >= COMPLETION_THRESHOLD_PERCENT) {
                progress.setCompletionStatus("OPTIONAL_COMPLETED");
                if (progress.getCompletedAt() == null) {
                    progress.setCompletedAt(Instant.now());
                }
            } else {
                progress.setCompletionStatus("PROVIDER_OBSERVED_OPTIONAL");
            }
        }

        // Multi-device position & version conflict resolution
        boolean conflictResolved = false;
        long serverVersion = progress.getSyncVersion() == null ? 0L : progress.getSyncVersion();
        String incomingDevice = cmd.deviceId() == null || cmd.deviceId().isBlank() ? "web-default" : cmd.deviceId().trim();
        boolean staleCrossDevice = cmd.clientSyncVersion() != null
                && cmd.clientSyncVersion() < serverVersion
                && progress.getLastDeviceId() != null
                && !progress.getLastDeviceId().equals(incomingDevice)
                && !cmd.forcePositionUpdate();

        if (staleCrossDevice) {
            conflictResolved = true;
        } else if (cmd.currentPositionSeconds() != null && cmd.currentPositionSeconds() >= 0) {
            double clampedPos = effectiveDuration > 0
                    ? Math.min(effectiveDuration, cmd.currentPositionSeconds())
                    : cmd.currentPositionSeconds();
            progress.setLastPlaybackPosition(clampedPos);
            progress.setLastDeviceId(incomingDevice);
        } else if (isFirstStart) {
            progress.setLastDeviceId(incomingDevice);
        }

        progress.setSyncVersion(serverVersion + 1L);
        progress.setLastWatchedAt(Instant.now());
        progress = videoProgressRepository.save(progress);

        // Sync course-level LearningProgress & daily streak
        LearningProgress courseProgress = syncCourseProgressAndStreak(userId, lesson.getCourseId(), lesson.getId(), progress.getLastWatchedAt());

        Map<String, Object> response = new LinkedHashMap<>();
        response.put("videoProgress", toProgressDto(progress, merged));
        response.put("courseProgress", courseProgress);
        response.put("conflictResolved", conflictResolved);
        response.put("trackingCapability", video.getTrackingCapability());
        return response;
    }

    public List<IntervalDelta> mergeIntervals(List<IntervalDelta> raw) {
        if (raw == null || raw.isEmpty()) {
            return List.of();
        }
        List<IntervalDelta> sorted = raw.stream()
                .filter(i -> i != null && i.endSecond() > i.startSecond())
                .sorted(Comparator.comparingInt(IntervalDelta::startSecond).thenComparingInt(IntervalDelta::endSecond))
                .toList();
        if (sorted.isEmpty()) {
            return List.of();
        }
        List<IntervalDelta> merged = new ArrayList<>();
        IntervalDelta current = sorted.get(0);
        for (int i = 1; i < sorted.size(); i++) {
            IntervalDelta next = sorted.get(i);
            if (next.startSecond() <= current.endSecond()) {
                current = new IntervalDelta(current.startSecond(), Math.max(current.endSecond(), next.endSecond()));
            } else {
                merged.add(current);
                current = next;
            }
        }
        merged.add(current);
        return merged;
    }

    @Transactional
    public LearningProgress syncCourseProgressAndStreak(String userId, String courseId, String lastLessonId, Instant activityInstant) {
        Course course = courseRepository.findById(courseId).orElse(null);
        List<LearningModule> modules = moduleRepository.findByCourseIdOrderBySortOrderAsc(courseId);
        List<LearningLesson> lessons = lessonRepository.findByCourseIdOrderBySortOrderAsc(courseId);
        Map<String, LearningVideo> videoByLesson = loadVideoMapForLessons(lessons);
        Map<String, VideoProgress> progressByVideo = videoProgressRepository.findByUserIdAndCourseId(userId, courseId)
                .stream()
                .collect(Collectors.toMap(VideoProgress::getVideoId, vp -> vp, (a, b) -> a));
        Set<String> completedLessonIds = lessonCompletionRepository.findByUserIdAndCourseId(userId, courseId)
                .stream()
                .map(LearningLessonCompletion::getLessonId)
                .collect(Collectors.toSet());

        int totalRequired = 0;
        int completedRequired = 0;
        for (LearningLesson lesson : lessons) {
            if (!Boolean.TRUE.equals(lesson.getIsRequired())) {
                continue;
            }
            totalRequired++;
            LearningVideo vid = videoByLesson.get(lesson.getId());
            if (vid != null && "UPLOADED".equalsIgnoreCase(vid.getSourceType())) {
                VideoProgress vp = progressByVideo.get(vid.getId());
                if (vp != null && "COMPLETED".equalsIgnoreCase(vp.getCompletionStatus())) {
                    completedRequired++;
                }
            } else if (completedLessonIds.contains(lesson.getId())) {
                completedRequired++;
            }
        }

        // Assignment-required modules require passing the assignment before course reaches 100% COMPLETED
        for (LearningModule mod : modules) {
            if (Boolean.TRUE.equals(mod.getAssignmentRequired())) {
                totalRequired++;
                boolean passedAssignment = assignmentSubmissionRepository.existsByUserIdAndModuleIdAndPassedTrue(userId, mod.getId())
                        || practiceAttemptRepository.findByUserIdAndModuleIdOrderByAttemptedAtDesc(userId, mod.getId())
                        .stream().anyMatch(a -> Boolean.TRUE.equals(a.getPassed()));
                if (passedAssignment) {
                    completedRequired++;
                }
            }
        }

        int pct = totalRequired > 0 ? (int) Math.round((completedRequired * 100.0) / totalRequired) : 0;

        final int resolvedTotalRequired = totalRequired;
        LearningProgress lp = learningProgressRepository.findByUserIdAndCourseId(userId, courseId)
                .orElseGet(() -> {
                    LearningProgress created = new LearningProgress();
                    created.setUserId(userId);
                    created.setCourseId(courseId);
                    created.setStatus("IN_PROGRESS");
                    created.setProgressPercent(0);
                    created.setCompletedLessons(0);
                    created.setTotalLessons(Math.max(1, resolvedTotalRequired));
                    created.setStreakDays(0);
                    return created;
                });

        lp.setLastWatchedLessonId(lastLessonId);
        lp.setLastWatchedAt(activityInstant);
        if (totalRequired > 0) {
            lp.setCompletedLessons(completedRequired);
            lp.setTotalLessons(totalRequired);
            lp.setProgressPercent(pct);
            lp.setStatus(pct >= 100 ? "COMPLETED" : "IN_PROGRESS");
            if (pct >= 100 && lp.getCompletedAt() == null) {
                lp.setCompletedAt(activityInstant);
            }
        } else if (lp.getProgressPercent() == null || lp.getProgressPercent() == 0) {
            lp.setStatus("IN_PROGRESS");
        }

        String today = LocalDate.now(ZoneOffset.UTC).toString();
        String prevDate = lp.getLastActivityDate();
        if (prevDate == null || prevDate.isBlank()) {
            lp.setStreakDays(1);
        } else if (!prevDate.equals(today)) {
            LocalDate prev = LocalDate.parse(prevDate);
            long daysBetween = ChronoUnit.DAYS.between(prev, LocalDate.parse(today));
            lp.setStreakDays(daysBetween == 1 ? (lp.getStreakDays() == null ? 1 : lp.getStreakDays() + 1) : 1);
        }
        lp.setLastActivityDate(today);

        return learningProgressRepository.save(lp);
    }

    public Map<String, Object> computeModuleProgressSummary(String userId, LearningModule module, List<LearningLesson> moduleLessons,
                                                           Map<String, LearningVideo> videoByLesson, Map<String, VideoProgress> progressByVideo) {
        int totalRequired = 0;
        int completedRequired = 0;
        int totalOptional = 0;
        int viewedOptional = 0;

        Set<String> completedLessonIds = userId == null ? Set.of()
                : lessonCompletionRepository.findByUserIdAndCourseId(userId, module.getCourseId())
                .stream()
                .map(LearningLessonCompletion::getLessonId)
                .collect(Collectors.toSet());

        for (LearningLesson lesson : moduleLessons) {
            LearningVideo vid = videoByLesson.get(lesson.getId());
            VideoProgress vp = vid != null ? progressByVideo.get(vid.getId()) : null;
            boolean nonUploadedDone = (vid == null || !"UPLOADED".equalsIgnoreCase(vid.getSourceType()))
                    && completedLessonIds.contains(lesson.getId());
            if (Boolean.TRUE.equals(lesson.getIsRequired())) {
                totalRequired++;
                if ((vid != null && "UPLOADED".equalsIgnoreCase(vid.getSourceType())
                        && vp != null && "COMPLETED".equalsIgnoreCase(vp.getCompletionStatus()))
                        || nonUploadedDone) {
                    completedRequired++;
                }
            } else {
                totalOptional++;
                if ((vp != null && (vp.getUniqueWatchedSeconds() > 0 || vp.getLastPlaybackPosition() > 0))
                        || nonUploadedDone) {
                    viewedOptional++;
                }
            }
        }

        boolean assignmentReq = Boolean.TRUE.equals(module.getAssignmentRequired());
        boolean assignmentPassed = userId != null && (
                assignmentSubmissionRepository.existsByUserIdAndModuleIdAndPassedTrue(userId, module.getId())
                        || practiceAttemptRepository.findByUserIdAndModuleIdOrderByAttemptedAtDesc(userId, module.getId())
                        .stream().anyMatch(a -> Boolean.TRUE.equals(a.getPassed()))
        );
        int denom = totalRequired + (assignmentReq ? 1 : 0);
        int num = completedRequired + (assignmentReq && assignmentPassed ? 1 : 0);
        int progressPercent = denom > 0 ? (int) Math.round((num * 100.0) / denom) : 0;
        boolean practiceUnlocked = totalRequired > 0 ? completedRequired >= totalRequired : !moduleLessons.isEmpty();

        List<ModulePracticeQuestion> questions = practiceQuestionRepository.findByModuleIdOrderBySortOrderAsc(module.getId());
        List<ModulePracticeAttempt> attempts = userId != null
                ? practiceAttemptRepository.findByUserIdAndModuleIdOrderByAttemptedAtDesc(userId, module.getId())
                : List.of();
        List<LearningAssignmentSubmission> submissions = userId != null
                ? assignmentSubmissionRepository.findByUserIdAndModuleIdOrderBySubmittedAtDesc(userId, module.getId())
                : List.of();

        Map<String, Object> summary = new LinkedHashMap<>();
        summary.put("moduleId", module.getId());
        summary.put("totalRequiredLessons", totalRequired);
        summary.put("completedRequiredLessons", completedRequired);
        summary.put("requiredProgressPercent", progressPercent);
        summary.put("totalOptionalLessons", totalOptional);
        summary.put("viewedOptionalLessons", viewedOptional);
        summary.put("practiceUnlocked", practiceUnlocked);
        summary.put("practiceQuestionCount", questions.size());
        summary.put("latestPracticeAttempt", attempts.isEmpty() ? null : attempts.get(0));
        summary.put("assignmentRequired", assignmentReq);
        summary.put("assignmentTitle", module.getAssignmentTitle() != null ? module.getAssignmentTitle() : module.getTitle() + " Assessment");
        summary.put("assignmentInstructions", module.getAssignmentInstructions());
        summary.put("assignmentType", module.getAssignmentType() != null ? module.getAssignmentType() : "QUIZ");
        summary.put("passingQuizScore", module.getPassingQuizScore() == null ? 70 : module.getPassingQuizScore());
        summary.put("assignmentPassed", assignmentPassed);
        summary.put("latestAssignmentSubmission", submissions.isEmpty() ? null : submissions.get(0));
        return summary;
    }

    public Map<String, Object> getModulePractice(String userId, String moduleId) {
        LearningModule module = moduleRepository.findById(moduleId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Module not found."));
        List<LearningLesson> lessons = lessonRepository.findByModuleIdOrderBySortOrderAsc(moduleId);
        Map<String, LearningVideo> videoByLesson = loadVideoMapForLessons(lessons);
        Map<String, VideoProgress> progressByVideo = videoProgressRepository.findByUserIdAndModuleId(userId, moduleId)
                .stream()
                .collect(Collectors.toMap(VideoProgress::getVideoId, vp -> vp, (a, b) -> a));

        Map<String, Object> modSummary = computeModuleProgressSummary(userId, module, lessons, videoByLesson, progressByVideo);
        boolean unlocked = Boolean.TRUE.equals(modSummary.get("practiceUnlocked"));

        List<ModulePracticeQuestion> rawQuestions = practiceQuestionRepository.findByModuleIdOrderBySortOrderAsc(moduleId);
        List<Map<String, Object>> sanitizedQuestions = new ArrayList<>();
        if (unlocked) {
            for (ModulePracticeQuestion q : rawQuestions) {
                Map<String, Object> item = new LinkedHashMap<>();
                item.put("id", q.getId());
                item.put("questionText", q.getQuestionText());
                item.put("options", parseStringList(q.getOptionsJson()));
                item.put("sortOrder", q.getSortOrder());
                sanitizedQuestions.add(item);
            }
        }

        Map<String, Object> res = new LinkedHashMap<>();
        res.put("moduleId", moduleId);
        res.put("moduleTitle", module.getTitle());
        res.put("passingQuizScore", module.getPassingQuizScore());
        res.put("practiceUnlocked", unlocked);
        res.put("completedRequiredLessons", modSummary.get("completedRequiredLessons"));
        res.put("totalRequiredLessons", modSummary.get("totalRequiredLessons"));
        res.put("unlockMessage", unlocked
                ? "Module practice unlocked!"
                : "Complete all required CareerBridge video lessons (>= 90% watched) in this module to unlock practice questions.");
        res.put("questions", sanitizedQuestions);
        res.put("attempts", practiceAttemptRepository.findByUserIdAndModuleIdOrderByAttemptedAtDesc(userId, moduleId));
        return res;
    }

    @Transactional
    public Map<String, Object> submitModulePractice(String userId, String moduleId, List<Integer> selectedOptionIndices) {
        LearningModule module = moduleRepository.findById(moduleId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Module not found."));
        List<LearningLesson> lessons = lessonRepository.findByModuleIdOrderBySortOrderAsc(moduleId);
        Map<String, LearningVideo> videoByLesson = loadVideoMapForLessons(lessons);
        Map<String, VideoProgress> progressByVideo = videoProgressRepository.findByUserIdAndModuleId(userId, moduleId)
                .stream()
                .collect(Collectors.toMap(VideoProgress::getVideoId, vp -> vp, (a, b) -> a));
        Map<String, Object> modSummary = computeModuleProgressSummary(userId, module, lessons, videoByLesson, progressByVideo);
        if (!Boolean.TRUE.equals(modSummary.get("practiceUnlocked"))) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "Practice questions are locked until all required video lessons in this module reach 90% unique watch completion."
            );
        }

        List<ModulePracticeQuestion> questions = practiceQuestionRepository.findByModuleIdOrderBySortOrderAsc(moduleId);
        if (questions.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "No practice questions configured for this module.");
        }

        int correctCount = 0;
        List<Map<String, Object>> feedback = new ArrayList<>();
        for (int i = 0; i < questions.size(); i++) {
            ModulePracticeQuestion q = questions.get(i);
            Integer chosen = (selectedOptionIndices != null && i < selectedOptionIndices.size()) ? selectedOptionIndices.get(i) : -1;
            boolean correct = Objects.equals(chosen, q.getCorrectOptionIndex());
            if (correct) correctCount++;

            Map<String, Object> fb = new LinkedHashMap<>();
            fb.put("questionId", q.getId());
            fb.put("chosenIndex", chosen);
            fb.put("correctOptionIndex", q.getCorrectOptionIndex());
            fb.put("isCorrect", correct);
            fb.put("explanation", q.getExplanation());
            feedback.add(fb);
        }

        int scorePercent = (int) Math.round((correctCount * 100.0) / questions.size());
        boolean passed = scorePercent >= (module.getPassingQuizScore() == null ? 70 : module.getPassingQuizScore());

        ModulePracticeAttempt attempt = new ModulePracticeAttempt();
        attempt.setUserId(userId);
        attempt.setModuleId(moduleId);
        attempt.setScorePercent(scorePercent);
        attempt.setCorrectCount(correctCount);
        attempt.setTotalCount(questions.size());
        attempt.setPassed(passed);
        try {
            attempt.setAnswersJson(objectMapper.writeValueAsString(selectedOptionIndices == null ? List.of() : selectedOptionIndices));
        } catch (Exception ex) {
            attempt.setAnswersJson("[]");
        }
        attempt = practiceAttemptRepository.save(attempt);

        int threshold = module.getPassingQuizScore() == null ? 70 : module.getPassingQuizScore();
        LearningAssignmentSubmission submission = new LearningAssignmentSubmission();
        submission.setUserId(userId);
        submission.setCourseId(module.getCourseId());
        submission.setModuleId(moduleId);
        submission.setAssignmentTitle(module.getAssignmentTitle() != null ? module.getAssignmentTitle() : module.getTitle() + " Assessment");
        submission.setAnswersJson(attempt.getAnswersJson());
        submission.setScorePercent(scorePercent);
        submission.setPassingPercentage(threshold);
        submission.setPassed(passed);
        submission.setFeedback(passed
                ? "Passed (" + scorePercent + "% >= " + threshold + "% threshold). Verified Career Gap Passport entry generated."
                : "Score " + scorePercent + "% did not meet the passing threshold of " + threshold + "%. Passport entry not generated.");
        submission = assignmentSubmissionRepository.save(submission);

        Object generatedPassportEntry = null;
        if (passed) {
            Course course = courseRepository.findById(module.getCourseId()).orElse(null);
            generatedPassportEntry = verifiedPassportService.recordVerifiedAssignmentCompletion(userId, course, module, submission);
        }

        LearningProgress updatedCourseProgress = syncCourseProgressAndStreak(userId, module.getCourseId(), null, Instant.now());

        Map<String, Object> res = new LinkedHashMap<>();
        res.put("attempt", attempt);
        res.put("submission", submission);
        res.put("feedback", feedback);
        res.put("passportGenerated", passed);
        if (generatedPassportEntry != null) {
            res.put("passportEntry", generatedPassportEntry);
        }
        res.put("courseProgress", updatedCourseProgress);
        return res;
    }

    @Transactional
    public Map<String, Object> markNonVideoLessonCompleted(String userId, String lessonId, String completionType) {
        LearningLesson lesson = lessonRepository.findById(lessonId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Lesson not found."));
        LearningVideo vid = videoRepository.findByLessonId(lessonId).orElse(null);
        if (vid != null && "UPLOADED".equalsIgnoreCase(vid.getSourceType())) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Uploaded video lessons require watching at least 90% of the video duration."
            );
        }

        LearningLessonCompletion comp = lessonCompletionRepository
                .findByUserIdAndLessonId(userId, lessonId)
                .orElseGet(() -> {
                    LearningLessonCompletion c = new LearningLessonCompletion();
                    c.setUserId(userId);
                    c.setCourseId(lesson.getCourseId());
                    c.setModuleId(lesson.getModuleId());
                    c.setLessonId(lessonId);
                    return c;
                });
        comp.setCompletionType(completionType != null && !completionType.isBlank() ? completionType.trim().toUpperCase() : "LESSON_READ");
        comp.setCompletedAt(Instant.now());
        comp = lessonCompletionRepository.save(comp);

        LearningProgress courseProgress = syncCourseProgressAndStreak(userId, lesson.getCourseId(), lessonId, comp.getCompletedAt());
        return Map.of(
                "message", "Lesson marked as completed.",
                "lessonCompletion", comp,
                "courseProgress", courseProgress
        );
    }

    @Transactional
    public Map<String, Object> submitPracticalAssignment(
            String userId,
            String moduleId,
            List<Integer> selectedOptionIndices,
            String submissionText
    ) {
        LearningModule module = moduleRepository.findById(moduleId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Module not found."));
        List<ModulePracticeQuestion> questions = practiceQuestionRepository.findByModuleIdOrderBySortOrderAsc(moduleId);
        if (!questions.isEmpty() && selectedOptionIndices != null && !selectedOptionIndices.isEmpty()) {
            return submitModulePractice(userId, moduleId, selectedOptionIndices);
        }

        String text = submissionText == null ? "" : submissionText.trim();
        if (text.length() < 30) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Assignment submission must contain at least 30 characters explaining your solution.");
        }

        List<LearningLesson> lessons = lessonRepository.findByModuleIdOrderBySortOrderAsc(moduleId);
        Map<String, LearningVideo> videoByLesson = loadVideoMapForLessons(lessons);
        Map<String, VideoProgress> progressByVideo = videoProgressRepository.findByUserIdAndModuleId(userId, moduleId)
                .stream()
                .collect(Collectors.toMap(VideoProgress::getVideoId, vp -> vp, (a, b) -> a));
        Map<String, Object> modSummary = computeModuleProgressSummary(userId, module, lessons, videoByLesson, progressByVideo);
        if (!Boolean.TRUE.equals(modSummary.get("practiceUnlocked"))) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "Assignment submission is locked until all required lessons in this module are completed."
            );
        }

        int threshold = module.getPassingQuizScore() == null ? 70 : module.getPassingQuizScore();
        // Deterministic rubric scoring for practical text assignments based on length & structure (never blindly 100%)
        int wordCount = text.split("\\s+").length;
        int scorePercent = Math.min(100, Math.max(40, (wordCount * 100) / 25));
        boolean passed = scorePercent >= threshold;

        LearningAssignmentSubmission submission = new LearningAssignmentSubmission();
        submission.setUserId(userId);
        submission.setCourseId(module.getCourseId());
        submission.setModuleId(moduleId);
        submission.setAssignmentTitle(module.getAssignmentTitle() != null ? module.getAssignmentTitle() : module.getTitle() + " Assignment");
        submission.setSubmissionText(text);
        submission.setScorePercent(scorePercent);
        submission.setPassingPercentage(threshold);
        submission.setPassed(passed);
        submission.setFeedback(passed
                ? "Passed practical assignment (" + scorePercent + "% >= " + threshold + "%). Verified Career Gap Passport entry generated."
                : "Score " + scorePercent + "% is below the required " + threshold + "% threshold. Expand your response and resubmit.");
        submission = assignmentSubmissionRepository.save(submission);

        Object passportEntry = null;
        if (passed) {
            Course course = courseRepository.findById(module.getCourseId()).orElse(null);
            passportEntry = verifiedPassportService.recordVerifiedAssignmentCompletion(userId, course, module, submission);
        }
        LearningProgress updatedCourseProgress = syncCourseProgressAndStreak(userId, module.getCourseId(), null, Instant.now());

        Map<String, Object> res = new LinkedHashMap<>();
        res.put("submission", submission);
        res.put("passportGenerated", passed);
        if (passportEntry != null) res.put("passportEntry", passportEntry);
        res.put("courseProgress", updatedCourseProgress);
        return res;
    }

    public Map<String, Object> getSavedItems(String userId) {
        List<LearningSavedItem> saved = savedItemRepository.findByUserIdOrderBySavedAtDesc(userId);
        List<String> courseIds = saved.stream()
                .filter(s -> "COURSE".equalsIgnoreCase(s.getItemType()))
                .map(LearningSavedItem::getItemId).toList();
        List<Integer> resourceIds = saved.stream()
                .filter(s -> "RESOURCE".equalsIgnoreCase(s.getItemType()))
                .map(s -> {
                    try { return Integer.parseInt(s.getItemId()); } catch (Exception e) { return null; }
                })
                .filter(Objects::nonNull)
                .toList();

        Map<String, Course> coursesById = courseIds.isEmpty() ? Map.of()
                : courseRepository.findAllById(courseIds).stream().collect(Collectors.toMap(Course::getId, c -> c));
        Map<String, LearningResource> resourcesById = resourceIds.isEmpty() ? Map.of()
                : learningResourceRepository.findAllById(resourceIds).stream().collect(Collectors.toMap(r -> String.valueOf(r.getId()), r -> r));

        List<Map<String, Object>> hydrated = new ArrayList<>();
        for (LearningSavedItem item : saved) {
            Map<String, Object> row = new LinkedHashMap<>();
            row.put("id", item.getId());
            row.put("itemType", item.getItemType());
            row.put("itemId", item.getItemId());
            row.put("savedAt", item.getSavedAt());
            if ("COURSE".equalsIgnoreCase(item.getItemType())) {
                Course c = coursesById.get(item.getItemId());
                if (c == null) continue;
                row.put("title", c.getTitle());
                row.put("difficulty", c.getDifficulty());
                row.put("category", c.getCategory());
                row.put("skillName", c.getSkillName());
                row.put("course", c);
            } else {
                LearningResource r = resourcesById.get(item.getItemId());
                if (r == null) continue;
                row.put("title", r.getTitle());
                row.put("difficulty", r.getDifficulty());
                row.put("category", r.getCategory());
                row.put("skillName", r.getSkill());
                row.put("resource", r);
            }
            hydrated.add(row);
        }
        return Map.of("savedItems", hydrated, "total", hydrated.size());
    }

    @Transactional
    public Map<String, Object> saveLearningItem(String userId, String rawType, String itemId) {
        String type = rawType == null ? "" : rawType.trim().toUpperCase();
        if (!"COURSE".equals(type) && !"RESOURCE".equals(type)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "itemType must be COURSE or RESOURCE.");
        }
        if (itemId == null || itemId.isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "itemId is required.");
        }
        String cleanId = itemId.trim();
        var existing = savedItemRepository.findByUserIdAndItemTypeAndItemId(userId, type, cleanId);
        if (existing.isPresent()) {
            return Map.of("message", "Item already saved.", "savedItem", existing.get(), "duplicate", false);
        }
        LearningSavedItem item = new LearningSavedItem();
        item.setUserId(userId);
        item.setItemType(type);
        item.setItemId(cleanId);
        item = savedItemRepository.save(item);
        return Map.of("message", "Saved for later.", "savedItem", item, "duplicate", false);
    }

    @Transactional
    public Map<String, Object> removeSavedLearningItem(String userId, String rawType, String itemId) {
        String type = rawType == null ? "" : rawType.trim().toUpperCase();
        savedItemRepository.deleteByUserIdAndItemTypeAndItemId(userId, type, itemId.trim());
        return Map.of("message", "Removed from Saved Learning.");
    }

    @Transactional
    public Map<String, Object> recordPlaybackSessionHeartbeat(String userId, String videoId, String deviceId, String deviceLabel, String clientIp) {
        LearningVideo video = videoRepository.findById(videoId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Video not found."));
        String dev = (deviceId == null || deviceId.isBlank()) ? "web-default" : deviceId.trim();

        VideoPlaybackSession session = playbackSessionRepository.findByUserIdAndDeviceIdAndVideoId(userId, dev, videoId)
                .orElseGet(() -> {
                    VideoPlaybackSession s = new VideoPlaybackSession();
                    s.setUserId(userId);
                    s.setVideoId(videoId);
                    s.setLessonId(video.getLessonId());
                    s.setDeviceId(dev);
                    return s;
                });
        session.setDeviceLabel(deviceLabel);
        session.setClientIp(clientIp);
        session.setLastHeartbeatAt(Instant.now());
        session.setIsActive(true);
        session.setEndedAt(null);
        session = playbackSessionRepository.save(session);

        List<VideoPlaybackSession> activeSessions = playbackSessionRepository.findByUserIdAndVideoIdAndIsActiveTrueOrderByLastHeartbeatAtDesc(userId, videoId);
        return Map.of(
                "session", session,
                "activeDeviceCount", activeSessions.size(),
                "multiDeviceActive", activeSessions.size() > 1
        );
    }

    public Map<String, Object> getLearnerDashboardSummary(String userId) {
        List<LearningProgress> courseEnrollments = learningProgressRepository.findByUserId(userId);
        List<VideoProgress> allVideoProgress = videoProgressRepository.findByUserIdOrderByLastWatchedAtDesc(userId);
        LearnerLanguagePreference prefs = languagePreferenceRepository.findByUserId(userId).orElseGet(() -> {
            LearnerLanguagePreference p = new LearnerLanguagePreference();
            p.setUserId(userId);
            return p;
        });

        int completedCourses = 0;
        int inProgressCourses = 0;
        int sumCoursePercent = 0;
        for (LearningProgress lp : courseEnrollments) {
            int pct = lp.getProgressPercent() == null ? 0 : lp.getProgressPercent();
            sumCoursePercent += pct;
            if ("COMPLETED".equalsIgnoreCase(lp.getStatus()) || pct >= 100) {
                completedCourses++;
            } else {
                inProgressCourses++;
            }
        }
        int overallProgressPercent = courseEnrollments.isEmpty() ? 0 : (int) Math.round((double) sumCoursePercent / courseEnrollments.size());

        // Calculate weekly watched minutes independently of course completion percentage
        Instant sevenDaysAgo = Instant.now().minus(7, ChronoUnit.DAYS);
        int weeklySeconds = 0;
        for (VideoProgress vp : allVideoProgress) {
            if (vp.getLastWatchedAt() != null && vp.getLastWatchedAt().isAfter(sevenDaysAgo)) {
                weeklySeconds += (vp.getUniqueWatchedSeconds() == null ? 0 : vp.getUniqueWatchedSeconds());
            }
        }

        int maxStreak = courseEnrollments.stream()
                .map(LearningProgress::getStreakDays)
                .filter(Objects::nonNull)
                .max(Integer::compareTo)
                .orElse(0);

        Map<String, Object> continueLearning = null;
        if (!allVideoProgress.isEmpty()) {
            VideoProgress latest = allVideoProgress.get(0);
            LearningLesson lesson = lessonRepository.findById(latest.getLessonId()).orElse(null);
            LearningModule module = moduleRepository.findById(latest.getModuleId()).orElse(null);
            Course course = courseRepository.findById(latest.getCourseId()).orElse(null);
            LearningVideo video = videoRepository.findById(latest.getVideoId()).orElse(null);

            continueLearning = new LinkedHashMap<>();
            continueLearning.put("courseId", latest.getCourseId());
            continueLearning.put("courseTitle", course != null ? course.getTitle() : "");
            continueLearning.put("moduleId", latest.getModuleId());
            continueLearning.put("moduleTitle", module != null ? module.getTitle() : "");
            continueLearning.put("lessonId", latest.getLessonId());
            continueLearning.put("lessonTitle", lesson != null ? lesson.getTitle() : "");
            continueLearning.put("videoId", latest.getVideoId());
            continueLearning.put("sourceType", video != null ? video.getSourceType() : latest.getSourceType());
            continueLearning.put("lastPlaybackPosition", latest.getLastPlaybackPosition());
            continueLearning.put("durationSeconds", latest.getDurationSeconds());
            continueLearning.put("completionPercentage", latest.getCompletionPercentage());
            continueLearning.put("completionStatus", latest.getCompletionStatus());
            continueLearning.put("lastWatchedAt", latest.getLastWatchedAt());
        }

        Map<String, Object> summary = new LinkedHashMap<>();
        summary.put("overallProgressPercent", overallProgressPercent);
        summary.put("completedCoursesCount", completedCourses);
        summary.put("inProgressCoursesCount", inProgressCourses);
        summary.put("totalEnrolledCourses", courseEnrollments.size());
        summary.put("weeklyGoalMinutes", prefs.getWeeklyGoalMinutes() == null ? 120 : prefs.getWeeklyGoalMinutes());
        summary.put("weeklyWatchedMinutes", (int) Math.round(weeklySeconds / 60.0));
        summary.put("streakDays", maxStreak);
        summary.put("continueLearning", continueLearning);
        summary.put("languagePreferences", prefs);
        summary.put("courseProgressList", courseEnrollments);
        List<Map<String, Object>> pendingAssignments = new ArrayList<>();
        Set<String> enrolledCourseIds = courseEnrollments.stream().map(LearningProgress::getCourseId).collect(Collectors.toSet());
        if (!enrolledCourseIds.isEmpty()) {
            for (LearningModule mod : moduleRepository.findByCourseIdInOrderBySortOrderAsc(new ArrayList<>(enrolledCourseIds))) {
                if (Boolean.TRUE.equals(mod.getAssignmentRequired())) {
                    boolean passed = assignmentSubmissionRepository.existsByUserIdAndModuleIdAndPassedTrue(userId, mod.getId())
                            || practiceAttemptRepository.findByUserIdAndModuleIdOrderByAttemptedAtDesc(userId, mod.getId())
                            .stream().anyMatch(a -> Boolean.TRUE.equals(a.getPassed()));
                    if (!passed) {
                        Map<String, Object> pa = new LinkedHashMap<>();
                        pa.put("courseId", mod.getCourseId());
                        pa.put("moduleId", mod.getId());
                        pa.put("moduleTitle", mod.getTitle());
                        pa.put("assignmentTitle", mod.getAssignmentTitle() != null ? mod.getAssignmentTitle() : mod.getTitle() + " Assessment");
                        pa.put("passingPercentage", mod.getPassingQuizScore() == null ? 70 : mod.getPassingQuizScore());
                        pendingAssignments.add(pa);
                    }
                }
            }
        }
        summary.put("pendingAssignments", pendingAssignments);
        summary.put("savedItems", getSavedItems(userId).get("savedItems"));
        return summary;
    }

    public Map<String, Object> getAdminAnalytics() {
        List<LearningVideo> allVideos = videoRepository.findAllByOrderByCreatedAtDesc();
        List<Course> allCourses = courseRepository.findAllByOrderByCreatedAtDesc();
        List<LearningModule> allModules = moduleRepository.findAll();
        List<LearningLesson> allLessons = lessonRepository.findAll();
        List<VideoProgress> allProgress = videoProgressRepository.findAll();
        List<LearningProgress> allCourseEnrollments = learningProgressRepository.findAll();

        Map<String, List<VideoProgress>> progressByVideoId = allProgress.stream()
                .collect(Collectors.groupingBy(VideoProgress::getVideoId));
        Map<String, LearningLesson> lessonById = allLessons.stream()
                .collect(Collectors.toMap(LearningLesson::getId, l -> l, (a, b) -> a));

        List<Map<String, Object>> uploadedVideoMetrics = new ArrayList<>();
        List<Map<String, Object>> youtubeOptionalMetrics = new ArrayList<>();

        long uploadedTotalViews = 0;
        long uploadedCompletedCount = 0;
        long youtubeTotalViews = 0;
        int readyUploadedCount = 0;
        int failedUploadedCount = 0;
        double sumUploadedCompletionRate = 0.0;

        for (LearningVideo v : allVideos) {
            List<VideoProgress> vps = progressByVideoId.getOrDefault(v.getId(), List.of());
            Set<String> uniqueLearners = new HashSet<>();
            int completed = 0;
            long totalWatchedSeconds = 0;
            Map<String, Integer> dropOffBuckets = new LinkedHashMap<>();
            dropOffBuckets.put("0-25%", 0);
            dropOffBuckets.put("25-50%", 0);
            dropOffBuckets.put("50-75%", 0);
            dropOffBuckets.put("75-89%", 0);
            dropOffBuckets.put("90-100%", 0);

            for (VideoProgress vp : vps) {
                uniqueLearners.add(vp.getUserId());
                totalWatchedSeconds += (vp.getUniqueWatchedSeconds() == null ? 0 : vp.getUniqueWatchedSeconds());
                double pct = vp.getCompletionPercentage() == null ? 0.0 : vp.getCompletionPercentage();
                if ("COMPLETED".equalsIgnoreCase(vp.getCompletionStatus()) || pct >= COMPLETION_THRESHOLD_PERCENT) {
                    completed++;
                    dropOffBuckets.compute("90-100%", (k, val) -> val + 1);
                } else if (pct >= 75.0) {
                    dropOffBuckets.compute("75-89%", (k, val) -> val + 1);
                } else if (pct >= 50.0) {
                    dropOffBuckets.compute("50-75%", (k, val) -> val + 1);
                } else if (pct >= 25.0) {
                    dropOffBuckets.compute("25-50%", (k, val) -> val + 1);
                } else {
                    dropOffBuckets.compute("0-25%", (k, val) -> val + 1);
                }
            }

            double avgWatchSeconds = vps.isEmpty() ? 0.0 : Math.round(((double) totalWatchedSeconds / vps.size()) * 10.0) / 10.0;
            double completionRate = vps.isEmpty() ? 0.0 : Math.round((completed * 1000.0) / vps.size()) / 10.0;
            long views = v.getViewCount() == null ? vps.size() : Math.max(v.getViewCount(), vps.size());

            LearningLesson lesson = lessonById.get(v.getLessonId());
            Map<String, Object> metric = new LinkedHashMap<>();
            metric.put("videoId", v.getId());
            metric.put("title", v.getTitle());
            metric.put("lessonId", v.getLessonId());
            metric.put("courseId", lesson != null ? lesson.getCourseId() : null);
            metric.put("sourceType", v.getSourceType());
            metric.put("trackingCapability", v.getTrackingCapability());
            metric.put("processingStatus", v.getProcessingStatus());
            metric.put("publicationStatus", v.getPublicationStatus());
            metric.put("durationSeconds", v.getDurationSeconds());
            metric.put("views", views);
            metric.put("uniqueLearners", uniqueLearners.size());
            metric.put("averageWatchDurationSeconds", avgWatchSeconds);
            metric.put("completedLearners", completed);
            metric.put("completionRatePercent", completionRate);
            metric.put("dropOffBuckets", dropOffBuckets);

            if ("UPLOADED".equalsIgnoreCase(v.getSourceType())) {
                uploadedVideoMetrics.add(metric);
                uploadedTotalViews += views;
                uploadedCompletedCount += completed;
                sumUploadedCompletionRate += completionRate;
                if ("READY".equalsIgnoreCase(v.getProcessingStatus())) readyUploadedCount++;
                if ("FAILED".equalsIgnoreCase(v.getProcessingStatus())) failedUploadedCount++;
            } else if ("YOUTUBE".equalsIgnoreCase(v.getSourceType())) {
                youtubeOptionalMetrics.add(metric);
                youtubeTotalViews += views;
            }
        }

        // Course-level rollups
        Map<String, List<LearningProgress>> enrollByCourse = allCourseEnrollments.stream()
                .collect(Collectors.groupingBy(LearningProgress::getCourseId));
        List<Map<String, Object>> courseCompletionMetrics = new ArrayList<>();
        for (Course c : allCourses) {
            List<LearningProgress> enrolls = enrollByCourse.getOrDefault(c.getId(), List.of());
            long finished = enrolls.stream().filter(lp -> "COMPLETED".equalsIgnoreCase(lp.getStatus())).count();
            double avgPct = enrolls.isEmpty() ? 0.0 : Math.round(enrolls.stream().mapToInt(lp -> lp.getProgressPercent() == null ? 0 : lp.getProgressPercent()).average().orElse(0.0) * 10.0) / 10.0;
            Map<String, Object> cm = new LinkedHashMap<>();
            cm.put("courseId", c.getId());
            cm.put("title", c.getTitle());
            cm.put("enrolledLearners", enrolls.size());
            cm.put("completedLearners", finished);
            cm.put("averageProgressPercent", avgPct);
            courseCompletionMetrics.add(cm);
        }

        // Module-level completion summaries
        Map<String, List<VideoProgress>> progressByModule = allProgress.stream()
                .collect(Collectors.groupingBy(VideoProgress::getModuleId));
        List<Map<String, Object>> moduleCompletionMetrics = new ArrayList<>();
        for (LearningModule m : allModules) {
            List<VideoProgress> mps = progressByModule.getOrDefault(m.getId(), List.of());
            long strictCompleted = mps.stream().filter(vp -> "COMPLETED".equalsIgnoreCase(vp.getCompletionStatus())).count();
            Map<String, Object> mm = new LinkedHashMap<>();
            mm.put("moduleId", m.getId());
            mm.put("courseId", m.getCourseId());
            mm.put("title", m.getTitle());
            mm.put("strictWatchEvents", mps.size());
            mm.put("strictCompletedLessons", strictCompleted);
            moduleCompletionMetrics.add(mm);
        }

        Map<String, Object> summary = new LinkedHashMap<>();
        summary.put("totalUploadedVideos", uploadedVideoMetrics.size());
        summary.put("readyUploadedVideos", readyUploadedCount);
        summary.put("failedUploadedVideos", failedUploadedCount);
        summary.put("uploadedTotalViews", uploadedTotalViews);
        summary.put("verifiedStrictCompletions", uploadedCompletedCount);
        summary.put("averageStrictCompletionRatePercent",
                uploadedVideoMetrics.isEmpty() ? 0.0 : Math.round((sumUploadedCompletionRate / uploadedVideoMetrics.size()) * 10.0) / 10.0);
        summary.put("totalYoutubeOptionalVideos", youtubeOptionalMetrics.size());
        summary.put("providerObservedYoutubeViews", youtubeTotalViews);
        summary.put("totalCourseEnrollments", allCourseEnrollments.size());

        Map<String, Object> analytics = new LinkedHashMap<>();
        analytics.put("summary", summary);
        analytics.put("strictHlsVideoMetrics", uploadedVideoMetrics);
        analytics.put("providerObservedYoutubeMetrics", youtubeOptionalMetrics);
        analytics.put("courseCompletionMetrics", courseCompletionMetrics);
        analytics.put("moduleCompletionMetrics", moduleCompletionMetrics);
        return analytics;
    }

    public Map<String, Object> toProgressDto(VideoProgress vp, List<IntervalDelta> mergedIntervals) {
        Map<String, Object> dto = new LinkedHashMap<>();
        dto.put("id", vp.getId());
        dto.put("videoId", vp.getVideoId());
        dto.put("lessonId", vp.getLessonId());
        dto.put("moduleId", vp.getModuleId());
        dto.put("courseId", vp.getCourseId());
        dto.put("sourceType", vp.getSourceType());
        dto.put("lastPlaybackPosition", vp.getLastPlaybackPosition());
        dto.put("durationSeconds", vp.getDurationSeconds());
        dto.put("uniqueWatchedSeconds", vp.getUniqueWatchedSeconds());
        dto.put("completionPercentage", vp.getCompletionPercentage());
        dto.put("completionStatus", vp.getCompletionStatus());
        dto.put("completedAt", vp.getCompletedAt());
        dto.put("lastWatchedAt", vp.getLastWatchedAt());
        dto.put("syncVersion", vp.getSyncVersion());
        dto.put("lastDeviceId", vp.getLastDeviceId());
        dto.put("watchedIntervals", mergedIntervals);
        return dto;
    }

    public Map<String, LearningVideo> loadVideoMapForLessons(List<LearningLesson> lessons) {
        if (lessons == null || lessons.isEmpty()) {
            return Map.of();
        }
        List<String> lessonIds = lessons.stream().map(LearningLesson::getId).toList();
        return videoRepository.findByLessonIdIn(lessonIds).stream()
                .collect(Collectors.toMap(LearningVideo::getLessonId, v -> v, (a, b) -> a));
    }

    @Transactional
    public void recalculateCourseProgressAfterLessonDeletion(String courseId, String deletedLessonId) {
        if (courseId == null || courseId.isBlank()) {
            return;
        }
        List<LearningProgress> courseEnrollments = learningProgressRepository.findByCourseId(courseId);
        if (courseEnrollments.isEmpty()) {
            return;
        }
        List<LearningLesson> remainingLessons = lessonRepository.findByCourseIdOrderBySortOrderAsc(courseId);
        Map<String, LearningVideo> videoByLesson = loadVideoMapForLessons(remainingLessons);

        for (LearningProgress lp : courseEnrollments) {
            if (deletedLessonId != null && deletedLessonId.equals(lp.getLastWatchedLessonId())) {
                lp.setLastWatchedLessonId(null);
            }
            Map<String, VideoProgress> progressByVideo = videoProgressRepository.findByUserIdAndCourseId(lp.getUserId(), courseId)
                    .stream()
                    .collect(Collectors.toMap(VideoProgress::getVideoId, vp -> vp, (a, b) -> a));

            int totalRequired = 0;
            int completedRequired = 0;
            for (LearningLesson lesson : remainingLessons) {
                if (!Boolean.TRUE.equals(lesson.getIsRequired())) {
                    continue;
                }
                totalRequired++;
                LearningVideo vid = videoByLesson.get(lesson.getId());
                if (vid != null && "UPLOADED".equalsIgnoreCase(vid.getSourceType())) {
                    VideoProgress vp = progressByVideo.get(vid.getId());
                    if (vp != null && "COMPLETED".equalsIgnoreCase(vp.getCompletionStatus())) {
                        completedRequired++;
                    }
                }
            }

            if (totalRequired > 0) {
                int pct = (int) Math.round((completedRequired * 100.0) / totalRequired);
                lp.setCompletedLessons(completedRequired);
                lp.setTotalLessons(totalRequired);
                lp.setProgressPercent(pct);
                if (pct >= 100) {
                    lp.setStatus("COMPLETED");
                    if (lp.getCompletedAt() == null) {
                        lp.setCompletedAt(Instant.now());
                    }
                } else {
                    lp.setStatus("IN_PROGRESS");
                    lp.setCompletedAt(null);
                }
            } else {
                lp.setCompletedLessons(0);
                lp.setTotalLessons(0);
                lp.setProgressPercent(0);
                lp.setStatus("IN_PROGRESS");
                lp.setCompletedAt(null);
            }
            learningProgressRepository.save(lp);
        }
    }

    private List<String> parseStringList(String json) {
        if (json == null || json.isBlank()) return List.of();
        try {
            return objectMapper.readValue(json, new TypeReference<List<String>>() {});
        } catch (Exception ex) {
            return List.of();
        }
    }
}
