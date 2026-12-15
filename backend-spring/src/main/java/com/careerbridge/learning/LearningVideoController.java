package com.careerbridge.learning;

import com.careerbridge.config.AppProperties;
import com.careerbridge.security.AuthenticatedUser;
import com.careerbridge.security.JwtService;
import com.careerbridge.security.SecurityUtils;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.http.HttpStatus;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.stream.Collectors;

@RestController
@RequestMapping("/api/learning")
public class LearningVideoController {

    private final LearningSkillRepository skillRepository;
    private final CourseRepository courseRepository;
    private final LearningModuleRepository moduleRepository;
    private final LearningLessonRepository lessonRepository;
    private final LearningVideoRepository videoRepository;
    private final VideoAudioTrackRepository audioTrackRepository;
    private final VideoSubtitleTrackRepository subtitleTrackRepository;
    private final VideoProgressRepository videoProgressRepository;
    private final VideoWatchedIntervalRepository watchedIntervalRepository;
    private final VideoBookmarkRepository bookmarkRepository;
    private final VideoNoteRepository noteRepository;
    private final LearnerLanguagePreferenceRepository languagePreferenceRepository;
    private final LessonResourceLinkRepository lessonResourceLinkRepository;
    private final LearningLessonCompletionRepository lessonCompletionRepository;
    private final VideoProcessingService videoProcessingService;
    private final LearningVideoProgressService progressService;
    private final JwtService jwtService;
    private final AppProperties appProperties;

    public LearningVideoController(
            LearningSkillRepository skillRepository,
            CourseRepository courseRepository,
            LearningModuleRepository moduleRepository,
            LearningLessonRepository lessonRepository,
            LearningVideoRepository videoRepository,
            VideoAudioTrackRepository audioTrackRepository,
            VideoSubtitleTrackRepository subtitleTrackRepository,
            VideoProgressRepository videoProgressRepository,
            VideoWatchedIntervalRepository watchedIntervalRepository,
            VideoBookmarkRepository bookmarkRepository,
            VideoNoteRepository noteRepository,
            LearnerLanguagePreferenceRepository languagePreferenceRepository,
            LessonResourceLinkRepository lessonResourceLinkRepository,
            LearningLessonCompletionRepository lessonCompletionRepository,
            VideoProcessingService videoProcessingService,
            LearningVideoProgressService progressService,
            JwtService jwtService,
            AppProperties appProperties
    ) {
        this.skillRepository = skillRepository;
        this.courseRepository = courseRepository;
        this.moduleRepository = moduleRepository;
        this.lessonRepository = lessonRepository;
        this.videoRepository = videoRepository;
        this.audioTrackRepository = audioTrackRepository;
        this.subtitleTrackRepository = subtitleTrackRepository;
        this.videoProgressRepository = videoProgressRepository;
        this.watchedIntervalRepository = watchedIntervalRepository;
        this.bookmarkRepository = bookmarkRepository;
        this.noteRepository = noteRepository;
        this.languagePreferenceRepository = languagePreferenceRepository;
        this.lessonResourceLinkRepository = lessonResourceLinkRepository;
        this.lessonCompletionRepository = lessonCompletionRepository;
        this.videoProcessingService = videoProcessingService;
        this.progressService = progressService;
        this.jwtService = jwtService;
        this.appProperties = appProperties;
    }

    @GetMapping("/curriculum")
    public Map<String, Object> getCurriculumHierarchy(
            @RequestParam(required = false) String skillId,
            @RequestParam(required = false) String difficulty,
            @RequestParam(required = false) String search
    ) {
        AuthenticatedUser current = SecurityUtils.requireCurrentUser();
        List<LearningSkill> skills = skillRepository.findByIsActiveTrueOrderByNameAsc();
        List<Course> allCourses = courseRepository.findAllByOrderByCreatedAtDesc();
        String q = search == null ? "" : search.trim().toLowerCase(Locale.ROOT);
        String diff = difficulty == null ? "" : difficulty.trim();

        List<Course> filteredCourses = allCourses.stream().filter(c -> {
            if (c.getPublicationStatus() != null && !"PUBLISHED".equalsIgnoreCase(c.getPublicationStatus())) {
                return false;
            }
            if (skillId != null && !skillId.isBlank() && !skillId.equals(c.getSkillId())) {
                return false;
            }
            if (!diff.isEmpty() && !"ALL".equalsIgnoreCase(diff)
                    && (c.getDifficulty() == null || !diff.equalsIgnoreCase(c.getDifficulty()))) {
                return false;
            }
            if (!q.isEmpty()) {
                boolean match = (c.getTitle() != null && c.getTitle().toLowerCase(Locale.ROOT).contains(q))
                        || (c.getDescription() != null && c.getDescription().toLowerCase(Locale.ROOT).contains(q))
                        || (c.getSkillName() != null && c.getSkillName().toLowerCase(Locale.ROOT).contains(q));
                if (!match) return false;
            }
            return true;
        }).toList();

        List<String> courseIds = filteredCourses.stream().map(Course::getId).toList();
        List<LearningModule> modules = courseIds.isEmpty() ? List.of() : moduleRepository.findByCourseIdInOrderBySortOrderAsc(courseIds);
        List<LearningLesson> lessons = lessonRepository.findAll();
        Map<String, LearningVideo> videoByLesson = progressService.loadVideoMapForLessons(lessons);
        Map<String, VideoProgress> progressByVideo = videoProgressRepository.findByUserIdOrderByLastWatchedAtDesc(current.getId())
                .stream()
                .collect(Collectors.toMap(VideoProgress::getVideoId, p -> p, (a, b) -> a));

        Map<String, List<LearningModule>> modulesByCourse = modules.stream()
                .collect(Collectors.groupingBy(LearningModule::getCourseId));
        Map<String, List<LearningLesson>> lessonsByModule = lessons.stream()
                .sorted((a, b) -> Integer.compare(a.getSortOrder(), b.getSortOrder()))
                .collect(Collectors.groupingBy(LearningLesson::getModuleId));

        List<Map<String, Object>> courseItems = new ArrayList<>();
        for (Course course : filteredCourses) {
            courseItems.add(buildCourseTreeDto(
                    current.getId(),
                    course,
                    modulesByCourse.getOrDefault(course.getId(), List.of()),
                    lessonsByModule,
                    videoByLesson,
                    progressByVideo,
                    false
            ));
        }

        return Map.of(
                "skills", skills,
                "courses", courseItems,
                "dashboard", progressService.getLearnerDashboardSummary(current.getId())
        );
    }

    @GetMapping("/curriculum/courses/{courseId}")
    public Map<String, Object> getCourseCurriculum(@PathVariable String courseId) {
        AuthenticatedUser current = SecurityUtils.requireCurrentUser();
        Course course = courseRepository.findById(courseId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Course not found."));
        List<LearningModule> modules = moduleRepository.findByCourseIdOrderBySortOrderAsc(courseId);
        List<LearningLesson> lessons = lessonRepository.findByCourseIdOrderBySortOrderAsc(courseId);
        Map<String, LearningVideo> videoByLesson = progressService.loadVideoMapForLessons(lessons);
        Map<String, VideoProgress> progressByVideo = videoProgressRepository.findByUserIdAndCourseId(current.getId(), courseId)
                .stream()
                .collect(Collectors.toMap(VideoProgress::getVideoId, p -> p, (a, b) -> a));
        Map<String, List<LearningLesson>> lessonsByModule = lessons.stream()
                .collect(Collectors.groupingBy(LearningLesson::getModuleId));

        boolean includeDrafts = "ADMIN".equalsIgnoreCase(current.getRole());
        return Map.of(
                "courseTree", buildCourseTreeDto(current.getId(), course, modules, lessonsByModule, videoByLesson, progressByVideo, includeDrafts),
                "languagePreferences", getOrDefaultLanguagePrefs(current.getId())
        );
    }

    @GetMapping("/lessons/{lessonId}/playback")
    public Map<String, Object> getLessonPlayback(@PathVariable String lessonId) {
        AuthenticatedUser current = SecurityUtils.requireCurrentUser();
        LearningLesson lesson = lessonRepository.findById(lessonId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Lesson not found."));
        LearningModule module = moduleRepository.findById(lesson.getModuleId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Module not found."));
        Course course = courseRepository.findById(lesson.getCourseId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Course not found."));

        LearningVideo video = videoRepository.findByLessonId(lessonId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "No video attached to this lesson yet."));

        boolean isAdmin = "ADMIN".equalsIgnoreCase(current.getRole());
        if (!isAdmin && !"PUBLISHED".equalsIgnoreCase(video.getPublicationStatus())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "This lesson video is not published yet.");
        }
        if ("UPLOADED".equalsIgnoreCase(video.getSourceType()) && !"READY".equalsIgnoreCase(video.getProcessingStatus())) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Video is still processing or failed transcoding (" + video.getProcessingStatus() + ")."
            );
        }

        String token = jwtService.generateMediaPlaybackToken(
                current.getId(), video.getId(), appProperties.getVideo().getSignedUrlTtlSeconds()
        );

        LearnerLanguagePreference prefs = getOrDefaultLanguagePrefs(current.getId());
        List<VideoAudioTrack> audioTracks = audioTrackRepository.findByVideoIdOrderByIsDefaultDescLanguageLabelAsc(video.getId());
        List<VideoSubtitleTrack> subtitleTracks = subtitleTrackRepository.findByVideoIdOrderByIsDefaultDescLanguageLabelAsc(video.getId());

        VideoProgress vp = videoProgressRepository.findByUserIdAndVideoId(current.getId(), video.getId()).orElse(null);
        List<LearningVideoProgressService.IntervalDelta> mergedIntervals = vp == null ? List.of()
                : watchedIntervalRepository.findByUserIdAndVideoIdOrderByStartSecondAsc(current.getId(), video.getId())
                .stream().map(i -> new LearningVideoProgressService.IntervalDelta(i.getStartSecond(), i.getEndSecond())).toList();

        String activeSubLang = selectSubtitleLanguage(prefs.getPreferredSubtitleLanguage(), video.getDefaultSubtitleLanguage(), subtitleTracks);
        VideoSubtitleTrack selectedSubTrack = subtitleTracks.stream()
                .filter(s -> s.getLanguageCode().equalsIgnoreCase(activeSubLang))
                .findFirst()
                .orElse(subtitleTracks.isEmpty() ? null : subtitleTracks.get(0));
        List<Map<String, Object>> transcriptCues = selectedSubTrack != null
                ? videoProcessingService.parseTranscriptCues(selectedSubTrack.getVttContent())
                : List.of();

        Map<String, Object> playback = new LinkedHashMap<>();
        playback.put("lesson", lesson);
        playback.put("module", module);
        playback.put("course", course);
        playback.put("videoId", video.getId());
        playback.put("title", video.getTitle());
        playback.put("description", video.getDescription());
        playback.put("sourceType", video.getSourceType());
        playback.put("trackingCapability", video.getTrackingCapability());
        playback.put("isRequiredForCompletion", video.getIsRequiredForCompletion());
        playback.put("durationSeconds", video.getDurationSeconds());
        playback.put("defaultAudioLanguage", video.getDefaultAudioLanguage());
        playback.put("defaultSubtitleLanguage", video.getDefaultSubtitleLanguage());
        playback.put("availableQualities", videoProcessingService.parseQualities(video));
        playback.put("publicationStatus", video.getPublicationStatus());

        if ("UPLOADED".equalsIgnoreCase(video.getSourceType())) {
            playback.put("hlsManifestUrl", "/api/learning/media/videos/" + video.getId() + "/hls/master.m3u8?token=" + token);
            playback.put("thumbnailUrl", video.getThumbnailKey() != null
                    ? "/api/learning/media/videos/" + video.getId() + "/thumbnail?token=" + token
                    : null);
        } else {
            playback.put("externalVideoId", video.getExternalVideoId());
            playback.put("embedUrl", "https://www.youtube.com/embed/" + video.getExternalVideoId());
            playback.put("thumbnailUrl", video.getThumbnailKey());
            playback.put("policyNotice", "Optional external YouTube lesson (Provider-Observed). Does not count toward mandatory 90% required completion.");
        }

        playback.put("audioTracks", audioTracks.stream().map(t -> Map.of(
                "id", t.getId(),
                "languageCode", t.getLanguageCode(),
                "languageLabel", t.getLanguageLabel(),
                "isDefault", t.getIsDefault(),
                "streamUrl", "/api/learning/media/videos/" + video.getId() + "/audio/" + t.getId() + "?token=" + token
        )).toList());
        playback.put("subtitleTracks", subtitleTracks.stream().map(s -> Map.of(
                "id", s.getId(),
                "languageCode", s.getLanguageCode(),
                "languageLabel", s.getLanguageLabel(),
                "isDefault", s.getIsDefault(),
                "vttUrl", "/api/learning/media/videos/" + video.getId() + "/subtitles/" + s.getId() + "?token=" + token
        )).toList());
        playback.put("transcriptCues", transcriptCues);
        playback.put("activeSubtitleLanguage", activeSubLang);
        playback.put("languagePreferences", prefs);
        playback.put("progress", vp != null ? progressService.toProgressDto(vp, mergedIntervals) : null);
        playback.put("bookmarks", bookmarkRepository.findByUserIdAndVideoIdOrderByTimestampSecondsAsc(current.getId(), video.getId()));
        playback.put("notes", noteRepository.findByUserIdAndVideoIdOrderByTimestampSecondsAsc(current.getId(), video.getId()));
        playback.put("resourceLinks", lessonResourceLinkRepository.findByLessonIdOrderBySortOrderAscCreatedAtAsc(lessonId));
        return Map.of("playback", playback);
    }

    @PostMapping("/videos/{videoId}/session")
    public Map<String, Object> sessionHeartbeat(
            @PathVariable String videoId,
            @RequestBody(required = false) Map<String, Object> body,
            HttpServletRequest request
    ) {
        AuthenticatedUser current = SecurityUtils.requireCurrentUser();
        String deviceId = body != null && body.get("deviceId") != null ? body.get("deviceId").toString() : "web-default";
        String deviceLabel = body != null && body.get("deviceLabel") != null ? body.get("deviceLabel").toString() : request.getHeader("User-Agent");
        return progressService.recordPlaybackSessionHeartbeat(current.getId(), videoId, deviceId, deviceLabel, request.getRemoteAddr());
    }

    @PostMapping("/videos/{videoId}/progress")
    public Map<String, Object> saveProgress(
            @PathVariable String videoId,
            @RequestBody Map<String, Object> body
    ) {
        AuthenticatedUser current = SecurityUtils.requireCurrentUser();
        Double currentPos = body.get("currentPositionSeconds") instanceof Number n ? n.doubleValue() : null;
        Double speed = body.get("playbackSpeed") instanceof Number n ? n.doubleValue() : 1.0;
        Long syncVersion = body.get("syncVersion") instanceof Number n ? n.longValue() : null;
        String deviceId = body.get("deviceId") != null ? body.get("deviceId").toString() : "web-default";
        Integer reportedDuration = body.get("durationSeconds") instanceof Number n ? n.intValue() : null;
        boolean forcePos = Boolean.TRUE.equals(body.get("forcePositionUpdate"));

        List<LearningVideoProgressService.IntervalDelta> deltas = new ArrayList<>();
        if (body.get("watchedDeltas") instanceof List<?> list) {
            for (Object item : list) {
                if (item instanceof Map<?, ?> map) {
                    Object sObj = map.get("startSecond");
                    Object eObj = map.get("endSecond");
                    if (sObj instanceof Number s && eObj instanceof Number e) {
                        deltas.add(new LearningVideoProgressService.IntervalDelta(s.intValue(), e.intValue()));
                    }
                }
            }
        } else if (body.get("deltaStartSecond") instanceof Number s && body.get("deltaEndSecond") instanceof Number e) {
            deltas.add(new LearningVideoProgressService.IntervalDelta(s.intValue(), e.intValue()));
        }

        return progressService.recordVideoProgress(
                current.getId(),
                videoId,
                new LearningVideoProgressService.ProgressUpdateCommand(
                        currentPos, deltas, speed, syncVersion, deviceId, reportedDuration, forcePos
                )
        );
    }

    @GetMapping("/videos/{videoId}/transcript")
    public Map<String, Object> getTranscript(
            @PathVariable String videoId,
            @RequestParam(required = false) String languageCode,
            @RequestParam(required = false) String q
    ) {
        AuthenticatedUser current = SecurityUtils.requireCurrentUser();
        List<VideoSubtitleTrack> tracks = subtitleTrackRepository.findByVideoIdOrderByIsDefaultDescLanguageLabelAsc(videoId);
        if (tracks.isEmpty()) {
            return Map.of("cues", List.of(), "languageCode", "");
        }
        LearnerLanguagePreference prefs = getOrDefaultLanguagePrefs(current.getId());
        String targetLang = selectSubtitleLanguage(
                languageCode != null ? languageCode : prefs.getPreferredSubtitleLanguage(),
                null,
                tracks
        );
        VideoSubtitleTrack selected = tracks.stream()
                .filter(t -> t.getLanguageCode().equalsIgnoreCase(targetLang))
                .findFirst()
                .orElse(tracks.get(0));

        List<Map<String, Object>> cues = videoProcessingService.parseTranscriptCues(selected.getVttContent());
        if (q != null && !q.isBlank()) {
            String needle = q.trim().toLowerCase(Locale.ROOT);
            cues = cues.stream()
                    .filter(c -> String.valueOf(c.get("text")).toLowerCase(Locale.ROOT).contains(needle))
                    .toList();
        }
        return Map.of(
                "languageCode", selected.getLanguageCode(),
                "languageLabel", selected.getLanguageLabel(),
                "cues", cues
        );
    }

    @GetMapping("/preferences")
    public Map<String, Object> getPreferences() {
        AuthenticatedUser current = SecurityUtils.requireCurrentUser();
        return Map.of("preferences", getOrDefaultLanguagePrefs(current.getId()));
    }

    @PutMapping("/preferences")
    @Transactional
    public Map<String, Object> updatePreferences(@RequestBody Map<String, Object> body) {
        AuthenticatedUser current = SecurityUtils.requireCurrentUser();
        LearnerLanguagePreference prefs = languagePreferenceRepository.findByUserId(current.getId())
                .orElseGet(() -> {
                    LearnerLanguagePreference p = new LearnerLanguagePreference();
                    p.setUserId(current.getId());
                    return p;
                });
        if (body.get("preferredAudioLanguage") != null) {
            prefs.setPreferredAudioLanguage(body.get("preferredAudioLanguage").toString().trim().toLowerCase(Locale.ROOT));
        }
        if (body.containsKey("preferredSubtitleLanguage")) {
            Object v = body.get("preferredSubtitleLanguage");
            prefs.setPreferredSubtitleLanguage(v == null || v.toString().isBlank() ? null : v.toString().trim().toLowerCase(Locale.ROOT));
        }
        if (body.get("preferredPlaybackSpeed") instanceof Number n) {
            double spd = Math.max(0.5, Math.min(2.0, n.doubleValue()));
            prefs.setPreferredPlaybackSpeed(spd);
        }
        if (body.get("preferredQuality") != null) {
            prefs.setPreferredQuality(body.get("preferredQuality").toString().trim());
        }
        if (body.get("weeklyGoalMinutes") instanceof Number n) {
            prefs.setWeeklyGoalMinutes(Math.max(15, Math.min(2000, n.intValue())));
        }
        return Map.of("preferences", languagePreferenceRepository.save(prefs));
    }

    @GetMapping("/bookmarks")
    public Map<String, Object> listBookmarks(@RequestParam(required = false) String videoId) {
        AuthenticatedUser current = SecurityUtils.requireCurrentUser();
        List<VideoBookmark> items = videoId != null && !videoId.isBlank()
                ? bookmarkRepository.findByUserIdAndVideoIdOrderByTimestampSecondsAsc(current.getId(), videoId)
                : bookmarkRepository.findByUserIdOrderByUpdatedAtDesc(current.getId());
        return Map.of("bookmarks", items);
    }

    @PostMapping("/bookmarks")
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    public Map<String, Object> createBookmark(@RequestBody Map<String, Object> body) {
        AuthenticatedUser current = SecurityUtils.requireCurrentUser();
        String videoId = reqStr(body.get("videoId"), "videoId is required.");
        LearningVideo video = videoRepository.findById(videoId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Video not found."));
        int ts = body.get("timestampSeconds") instanceof Number n ? Math.max(0, n.intValue()) : 0;
        String title = str(body.get("title")) != null ? str(body.get("title")) : "Bookmark at " + ts + "s";

        VideoBookmark bm = new VideoBookmark();
        bm.setUserId(current.getId());
        bm.setLessonId(video.getLessonId());
        bm.setVideoId(videoId);
        bm.setTimestampSeconds(ts);
        bm.setTitle(title);
        return Map.of("bookmark", bookmarkRepository.save(bm));
    }

    @PutMapping("/bookmarks/{id}")
    @Transactional
    public Map<String, Object> updateBookmark(@PathVariable String id, @RequestBody Map<String, Object> body) {
        AuthenticatedUser current = SecurityUtils.requireCurrentUser();
        VideoBookmark bm = bookmarkRepository.findByIdAndUserId(id, current.getId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Bookmark not found."));
        if (str(body.get("title")) != null) bm.setTitle(str(body.get("title")));
        if (body.get("timestampSeconds") instanceof Number n) bm.setTimestampSeconds(Math.max(0, n.intValue()));
        return Map.of("bookmark", bookmarkRepository.save(bm));
    }

    @DeleteMapping("/bookmarks/{id}")
    @Transactional
    public Map<String, Object> deleteBookmark(@PathVariable String id) {
        AuthenticatedUser current = SecurityUtils.requireCurrentUser();
        VideoBookmark bm = bookmarkRepository.findByIdAndUserId(id, current.getId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Bookmark not found."));
        bookmarkRepository.delete(bm);
        return Map.of("message", "Bookmark deleted.");
    }

    @GetMapping("/notes")
    public Map<String, Object> listNotes(
            @RequestParam(required = false) String videoId,
            @RequestParam(required = false) String q
    ) {
        AuthenticatedUser current = SecurityUtils.requireCurrentUser();
        List<VideoNote> notes = videoId != null && !videoId.isBlank()
                ? noteRepository.findByUserIdAndVideoIdOrderByTimestampSecondsAsc(current.getId(), videoId)
                : noteRepository.findByUserIdOrderByUpdatedAtDesc(current.getId());
        if (q != null && !q.isBlank()) {
            String needle = q.trim().toLowerCase(Locale.ROOT);
            notes = notes.stream().filter(n ->
                    (n.getTopic() != null && n.getTopic().toLowerCase(Locale.ROOT).contains(needle))
                            || (n.getContent() != null && n.getContent().toLowerCase(Locale.ROOT).contains(needle))
            ).toList();
        }
        return Map.of("notes", notes);
    }

    @PostMapping("/notes")
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    public Map<String, Object> createNote(@RequestBody Map<String, Object> body) {
        AuthenticatedUser current = SecurityUtils.requireCurrentUser();
        String videoId = reqStr(body.get("videoId"), "videoId is required.");
        LearningVideo video = videoRepository.findById(videoId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Video not found."));
        int ts = body.get("timestampSeconds") instanceof Number n ? Math.max(0, n.intValue()) : 0;
        String topic = str(body.get("topic")) != null ? str(body.get("topic")) : "Lesson Note";
        String content = reqStr(body.get("content"), "Note content is required.");

        VideoNote note = new VideoNote();
        note.setUserId(current.getId());
        note.setLessonId(video.getLessonId());
        note.setVideoId(videoId);
        note.setTimestampSeconds(ts);
        note.setTopic(topic);
        note.setContent(content);
        return Map.of("note", noteRepository.save(note));
    }

    @PutMapping("/notes/{id}")
    @Transactional
    public Map<String, Object> updateNote(@PathVariable String id, @RequestBody Map<String, Object> body) {
        AuthenticatedUser current = SecurityUtils.requireCurrentUser();
        VideoNote note = noteRepository.findByIdAndUserId(id, current.getId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Note not found."));
        if (str(body.get("topic")) != null) note.setTopic(str(body.get("topic")));
        if (str(body.get("content")) != null) note.setContent(str(body.get("content")));
        if (body.get("timestampSeconds") instanceof Number n) note.setTimestampSeconds(Math.max(0, n.intValue()));
        return Map.of("note", noteRepository.save(note));
    }

    @DeleteMapping("/notes/{id}")
    @Transactional
    public Map<String, Object> deleteNote(@PathVariable String id) {
        AuthenticatedUser current = SecurityUtils.requireCurrentUser();
        VideoNote note = noteRepository.findByIdAndUserId(id, current.getId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Note not found."));
        noteRepository.delete(note);
        return Map.of("message", "Note deleted.");
    }

    @GetMapping("/dashboard")
    public Map<String, Object> getDashboardSummary() {
        AuthenticatedUser current = SecurityUtils.requireCurrentUser();
        return Map.of("dashboard", progressService.getLearnerDashboardSummary(current.getId()));
    }

    @GetMapping("/modules/{moduleId}/practice")
    public Map<String, Object> getModulePractice(@PathVariable String moduleId) {
        AuthenticatedUser current = SecurityUtils.requireCurrentUser();
        return progressService.getModulePractice(current.getId(), moduleId);
    }

    @PostMapping("/modules/{moduleId}/practice")
    public Map<String, Object> submitModulePractice(@PathVariable String moduleId, @RequestBody Map<String, Object> body) {
        AuthenticatedUser current = SecurityUtils.requireCurrentUser();
        List<Integer> answers = new ArrayList<>();
        if (body.get("selectedOptionIndices") instanceof List<?> list) {
            for (Object o : list) {
                if (o instanceof Number n) answers.add(n.intValue());
                else answers.add(-1);
            }
        }
        return progressService.submitModulePractice(current.getId(), moduleId, answers);
    }

    @PostMapping("/lessons/{lessonId}/complete")
    public Map<String, Object> markLessonComplete(
            @PathVariable String lessonId,
            @RequestBody(required = false) Map<String, Object> body
    ) {
        AuthenticatedUser current = SecurityUtils.requireCurrentUser();
        String type = body != null && body.get("completionType") != null ? body.get("completionType").toString() : "LESSON_READ";
        return progressService.markNonVideoLessonCompleted(current.getId(), lessonId, type);
    }

    @PostMapping("/modules/{moduleId}/assignment/submit")
    public Map<String, Object> submitModuleAssignment(
            @PathVariable String moduleId,
            @RequestBody Map<String, Object> body
    ) {
        AuthenticatedUser current = SecurityUtils.requireCurrentUser();
        List<Integer> answers = new ArrayList<>();
        if (body.get("selectedOptionIndices") instanceof List<?> list) {
            for (Object o : list) {
                if (o instanceof Number n) answers.add(n.intValue());
                else answers.add(-1);
            }
        }
        String text = body.get("submissionText") != null ? body.get("submissionText").toString() : null;
        return progressService.submitPracticalAssignment(current.getId(), moduleId, answers, text);
    }

    @GetMapping("/saved")
    public Map<String, Object> listSavedLearning() {
        AuthenticatedUser current = SecurityUtils.requireCurrentUser();
        return progressService.getSavedItems(current.getId());
    }

    @PostMapping("/saved")
    @ResponseStatus(HttpStatus.CREATED)
    public Map<String, Object> saveLearningItem(@RequestBody Map<String, Object> body) {
        AuthenticatedUser current = SecurityUtils.requireCurrentUser();
        String itemType = str(body.get("itemType"));
        String itemId = str(body.get("itemId"));
        return progressService.saveLearningItem(current.getId(), itemType, itemId);
    }

    @DeleteMapping("/saved/{itemType}/{itemId}")
    public Map<String, Object> removeSavedLearningItem(@PathVariable String itemType, @PathVariable String itemId) {
        AuthenticatedUser current = SecurityUtils.requireCurrentUser();
        return progressService.removeSavedLearningItem(current.getId(), itemType, itemId);
    }

    private Map<String, Object> buildCourseTreeDto(
            String userId,
            Course course,
            List<LearningModule> modules,
            Map<String, List<LearningLesson>> lessonsByModule,
            Map<String, LearningVideo> videoByLesson,
            Map<String, VideoProgress> progressByVideo,
            boolean includeDrafts
    ) {
        int courseTotalRequired = 0;
        int courseCompletedRequired = 0;
        int completedModules = 0;
        List<Map<String, Object>> moduleDtos = new ArrayList<>();

        List<LearningLesson> mLessonAll = modules.stream()
                .flatMap(m -> lessonsByModule.getOrDefault(m.getId(), List.of()).stream())
                .toList();
        Map<String, List<LessonResourceLink>> linksByLesson = mLessonAll.isEmpty()
                ? Map.of()
                : lessonResourceLinkRepository.findByLessonIdInOrderBySortOrderAscCreatedAtAsc(
                        mLessonAll.stream().map(LearningLesson::getId).toList())
                .stream()
                .collect(Collectors.groupingBy(LessonResourceLink::getLessonId));

        java.util.Set<String> completedNonVideoIds = userId == null
                ? java.util.Set.of()
                : lessonCompletionRepository.findByUserIdAndCourseId(userId, course.getId())
                        .stream().map(LearningLessonCompletion::getLessonId).collect(Collectors.toSet());

        for (LearningModule m : modules) {
            List<LearningLesson> mLessons = lessonsByModule.getOrDefault(m.getId(), List.of());
            Map<String, Object> modSummary = progressService.computeModuleProgressSummary(
                    userId, m, mLessons, videoByLesson, progressByVideo
            );
            int mTotalReq = ((Number) modSummary.get("totalRequiredLessons")).intValue();
            int mCompReq = ((Number) modSummary.get("completedRequiredLessons")).intValue();
            boolean modAssignmentReq = Boolean.TRUE.equals(modSummary.get("assignmentRequired"));
            boolean modAssignmentPassed = Boolean.TRUE.equals(modSummary.get("assignmentPassed"));
            int mTotalDenom = mTotalReq + (modAssignmentReq ? 1 : 0);
            int mCompNum = mCompReq + (modAssignmentReq && modAssignmentPassed ? 1 : 0);
            courseTotalRequired += mTotalDenom;
            courseCompletedRequired += mCompNum;
            if (mTotalDenom > 0 && mCompNum >= mTotalDenom) {
                completedModules++;
            }

            List<Map<String, Object>> lessonDtos = new ArrayList<>();
            for (LearningLesson l : mLessons) {
                LearningVideo vid = videoByLesson.get(l.getId());
                if (vid != null && !includeDrafts && !"PUBLISHED".equalsIgnoreCase(vid.getPublicationStatus())) {
                    vid = null;
                }
                VideoProgress vp = vid != null ? progressByVideo.get(vid.getId()) : null;
                boolean lessonCompleted = (vid != null && "UPLOADED".equalsIgnoreCase(vid.getSourceType()))
                        ? (vp != null && "COMPLETED".equalsIgnoreCase(vp.getCompletionStatus()))
                        : completedNonVideoIds.contains(l.getId());
                Map<String, Object> lDto = new LinkedHashMap<>();
                lDto.put("lesson", l);
                lDto.put("completed", lessonCompleted);
                lDto.put("resourceLinks", linksByLesson.getOrDefault(l.getId(), List.of()));
                if (vid != null) {
                    Map<String, Object> vSummary = new LinkedHashMap<>();
                    vSummary.put("id", vid.getId());
                    vSummary.put("title", vid.getTitle());
                    vSummary.put("sourceType", vid.getSourceType());
                    vSummary.put("trackingCapability", vid.getTrackingCapability());
                    vSummary.put("isRequiredForCompletion", vid.getIsRequiredForCompletion());
                    vSummary.put("durationSeconds", vid.getDurationSeconds());
                    vSummary.put("processingStatus", vid.getProcessingStatus());
                    vSummary.put("publicationStatus", vid.getPublicationStatus());
                    vSummary.put("externalVideoId", vid.getExternalVideoId());
                    lDto.put("video", vSummary);
                } else {
                    lDto.put("video", null);
                }
                lDto.put("progress", vp != null ? progressService.toProgressDto(vp, List.of()) : null);
                lessonDtos.add(lDto);
            }

            Map<String, Object> mDto = new LinkedHashMap<>();
            mDto.put("module", m);
            mDto.put("moduleProgress", modSummary);
            mDto.put("lessons", lessonDtos);
            moduleDtos.add(mDto);
        }

        int coursePct = courseTotalRequired > 0 ? (int) Math.round((courseCompletedRequired * 100.0) / courseTotalRequired) : 0;
        Map<String, Object> courseDto = new LinkedHashMap<>();
        courseDto.put("course", course);
        courseDto.put("courseProgress", Map.of(
                "totalRequiredLessons", courseTotalRequired,
                "completedRequiredLessons", courseCompletedRequired,
                "progressPercent", coursePct,
                "completedModules", completedModules,
                "totalModules", modules.size(),
                "status", courseTotalRequired > 0 && courseCompletedRequired >= courseTotalRequired
                        ? "COMPLETED"
                        : (courseCompletedRequired > 0 ? "IN_PROGRESS" : "NOT_STARTED")
        ));
        courseDto.put("modules", moduleDtos);
        return courseDto;
    }

    private LearnerLanguagePreference getOrDefaultLanguagePrefs(String userId) {
        return languagePreferenceRepository.findByUserId(userId).orElseGet(() -> {
            LearnerLanguagePreference p = new LearnerLanguagePreference();
            p.setUserId(userId);
            return p;
        });
    }

    private String selectSubtitleLanguage(String preferredLang, String defaultVideoLang, List<VideoSubtitleTrack> tracks) {
        if (tracks == null || tracks.isEmpty()) return "";
        if (preferredLang != null && !preferredLang.isBlank()) {
            for (VideoSubtitleTrack t : tracks) {
                if (t.getLanguageCode().equalsIgnoreCase(preferredLang)) return t.getLanguageCode();
            }
        }
        if (defaultVideoLang != null && !defaultVideoLang.isBlank()) {
            for (VideoSubtitleTrack t : tracks) {
                if (t.getLanguageCode().equalsIgnoreCase(defaultVideoLang)) return t.getLanguageCode();
            }
        }
        return tracks.get(0).getLanguageCode();
    }

    private String str(Object o) {
        if (o == null) return null;
        String s = o.toString().trim();
        return s.isEmpty() ? null : s;
    }

    private String reqStr(Object o, String error) {
        String s = str(o);
        if (s == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, error);
        }
        return s;
    }
}
