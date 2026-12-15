package com.careerbridge.learning;

import com.careerbridge.admin.AuditService;
import com.careerbridge.config.AppProperties;
import com.careerbridge.security.AuthenticatedUser;
import com.careerbridge.security.JwtService;
import com.careerbridge.security.SecurityUtils;
import tools.jackson.databind.ObjectMapper;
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
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

import java.time.Instant;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.stream.Collectors;

@RestController
@RequestMapping("/api/admin/learning")
public class AdminLearningVideoController {

    private final LearningSkillRepository skillRepository;
    private final CourseRepository courseRepository;
    private final LearningModuleRepository moduleRepository;
    private final LearningLessonRepository lessonRepository;
    private final LearningVideoRepository videoRepository;
    private final VideoAudioTrackRepository audioTrackRepository;
    private final VideoSubtitleTrackRepository subtitleTrackRepository;
    private final VideoProcessingJobRepository jobRepository;
    private final VideoProgressRepository videoProgressRepository;
    private final VideoWatchedIntervalRepository watchedIntervalRepository;
    private final VideoBookmarkRepository bookmarkRepository;
    private final VideoNoteRepository noteRepository;
    private final VideoPlaybackSessionRepository playbackSessionRepository;
    private final ModulePracticeQuestionRepository practiceQuestionRepository;
    private final ModulePracticeAttemptRepository practiceAttemptRepository;
    private final LearningProgressRepository learningProgressRepository;
    private final LessonResourceLinkRepository lessonResourceLinkRepository;
    private final LearningLessonCompletionRepository lessonCompletionRepository;
    private final LearningAssignmentSubmissionRepository assignmentSubmissionRepository;
    private final VideoProcessingService videoProcessingService;
    private final YouTubeIntegrationService youTubeIntegrationService;
    private final LearningVideoProgressService progressService;
    private final AuditService auditService;
    private final JwtService jwtService;
    private final AppProperties appProperties;
    private final ObjectMapper objectMapper;

    public AdminLearningVideoController(
            LearningSkillRepository skillRepository,
            CourseRepository courseRepository,
            LearningModuleRepository moduleRepository,
            LearningLessonRepository lessonRepository,
            LearningVideoRepository videoRepository,
            VideoAudioTrackRepository audioTrackRepository,
            VideoSubtitleTrackRepository subtitleTrackRepository,
            VideoProcessingJobRepository jobRepository,
            VideoProgressRepository videoProgressRepository,
            VideoWatchedIntervalRepository watchedIntervalRepository,
            VideoBookmarkRepository bookmarkRepository,
            VideoNoteRepository noteRepository,
            VideoPlaybackSessionRepository playbackSessionRepository,
            ModulePracticeQuestionRepository practiceQuestionRepository,
            ModulePracticeAttemptRepository practiceAttemptRepository,
            LearningProgressRepository learningProgressRepository,
            LessonResourceLinkRepository lessonResourceLinkRepository,
            LearningLessonCompletionRepository lessonCompletionRepository,
            LearningAssignmentSubmissionRepository assignmentSubmissionRepository,
            VideoProcessingService videoProcessingService,
            YouTubeIntegrationService youTubeIntegrationService,
            LearningVideoProgressService progressService,
            AuditService auditService,
            JwtService jwtService,
            AppProperties appProperties,
            ObjectMapper objectMapper
    ) {
        this.skillRepository = skillRepository;
        this.courseRepository = courseRepository;
        this.moduleRepository = moduleRepository;
        this.lessonRepository = lessonRepository;
        this.videoRepository = videoRepository;
        this.audioTrackRepository = audioTrackRepository;
        this.subtitleTrackRepository = subtitleTrackRepository;
        this.jobRepository = jobRepository;
        this.videoProgressRepository = videoProgressRepository;
        this.watchedIntervalRepository = watchedIntervalRepository;
        this.bookmarkRepository = bookmarkRepository;
        this.noteRepository = noteRepository;
        this.playbackSessionRepository = playbackSessionRepository;
        this.practiceQuestionRepository = practiceQuestionRepository;
        this.practiceAttemptRepository = practiceAttemptRepository;
        this.learningProgressRepository = learningProgressRepository;
        this.lessonResourceLinkRepository = lessonResourceLinkRepository;
        this.lessonCompletionRepository = lessonCompletionRepository;
        this.assignmentSubmissionRepository = assignmentSubmissionRepository;
        this.videoProcessingService = videoProcessingService;
        this.youTubeIntegrationService = youTubeIntegrationService;
        this.progressService = progressService;
        this.auditService = auditService;
        this.jwtService = jwtService;
        this.appProperties = appProperties;
        this.objectMapper = objectMapper;
    }

    @GetMapping("/skills")
    public Map<String, Object> listSkills() {
        return Map.of("skills", skillRepository.findAllByOrderByNameAsc());
    }

    @PostMapping("/skills")
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    public Map<String, Object> createSkill(@RequestBody Map<String, Object> body) {
        String name = reqStr(body.get("name"), "Skill name is required.");
        String slug = str(body.get("slug"));
        if (slug == null) {
            slug = name.toLowerCase(Locale.ROOT).replaceAll("[^a-z0-9]+", "-").replaceAll("(^-|-$)", "");
        }
        if (skillRepository.findBySlugIgnoreCase(slug).isPresent()) {
            slug = slug + "-" + System.currentTimeMillis() % 10000;
        }
        LearningSkill skill = new LearningSkill();
        skill.setName(name);
        skill.setSlug(slug);
        skill.setDescription(str(body.get("description")));
        skill.setCategory(str(body.get("category")) != null ? str(body.get("category")) : "Technology");
        skill.setIsActive(body.get("isActive") == null || Boolean.TRUE.equals(body.get("isActive")));
        skill = skillRepository.save(skill);
        return Map.of("skill", skill);
    }

    @PutMapping("/skills/{skillId}")
    @Transactional
    public Map<String, Object> updateSkill(@PathVariable String skillId, @RequestBody Map<String, Object> body) {
        LearningSkill skill = skillRepository.findById(skillId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Skill not found."));
        if (str(body.get("name")) != null) skill.setName(str(body.get("name")));
        if (body.containsKey("description")) skill.setDescription(str(body.get("description")));
        if (str(body.get("category")) != null) skill.setCategory(str(body.get("category")));
        if (body.containsKey("isActive")) skill.setIsActive(Boolean.TRUE.equals(body.get("isActive")));
        return Map.of("skill", skillRepository.save(skill));
    }

    @DeleteMapping("/skills/{skillId}")
    @Transactional
    public Map<String, Object> deleteSkill(@PathVariable String skillId) {
        if (!skillRepository.existsById(skillId)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Skill not found.");
        }
        skillRepository.deleteById(skillId);
        return Map.of("message", "Skill deleted.");
    }

    @GetMapping("/hierarchy")
    public Map<String, Object> getFullHierarchy() {
        AuthenticatedUser admin = SecurityUtils.requireCurrentUser();
        List<LearningSkill> skills = skillRepository.findAllByOrderByNameAsc();
        List<Course> courses = courseRepository.findAllByOrderByCreatedAtDesc();
        List<LearningModule> allModules = moduleRepository.findAll();
        List<LearningLesson> allLessons = lessonRepository.findAll();
        List<LearningVideo> allVideos = videoRepository.findAllByOrderByCreatedAtDesc();

        Map<String, List<LearningModule>> modulesByCourse = allModules.stream()
                .sorted((a, b) -> Integer.compare(a.getSortOrder(), b.getSortOrder()))
                .collect(Collectors.groupingBy(LearningModule::getCourseId));
        Map<String, List<LearningLesson>> lessonsByModule = allLessons.stream()
                .sorted((a, b) -> Integer.compare(a.getSortOrder(), b.getSortOrder()))
                .collect(Collectors.groupingBy(LearningLesson::getModuleId));
        Map<String, LearningVideo> videoByLesson = allVideos.stream()
                .collect(Collectors.toMap(LearningVideo::getLessonId, v -> v, (a, b) -> a));
        Map<String, List<VideoAudioTrack>> audioByVideo = audioTrackRepository.findAll().stream()
                .collect(Collectors.groupingBy(VideoAudioTrack::getVideoId));
        Map<String, List<VideoSubtitleTrack>> subsByVideo = subtitleTrackRepository.findAll().stream()
                .collect(Collectors.groupingBy(VideoSubtitleTrack::getVideoId));
        Map<String, List<VideoProcessingJob>> jobsByVideo = jobRepository.findAll().stream()
                .collect(Collectors.groupingBy(VideoProcessingJob::getVideoId));
        Map<String, List<ModulePracticeQuestion>> questionsByModule = practiceQuestionRepository.findAll().stream()
                .collect(Collectors.groupingBy(ModulePracticeQuestion::getModuleId));
        Map<String, List<LessonResourceLink>> linksByLesson = lessonResourceLinkRepository.findAll().stream()
                .sorted((a, b) -> Integer.compare(
                        a.getSortOrder() == null ? 0 : a.getSortOrder(),
                        b.getSortOrder() == null ? 0 : b.getSortOrder()))
                .collect(Collectors.groupingBy(LessonResourceLink::getLessonId));

        List<Map<String, Object>> courseDtos = new ArrayList<>();
        for (Course c : courses) {
            Map<String, Object> cDto = new LinkedHashMap<>();
            cDto.put("course", c);
            List<Map<String, Object>> moduleDtos = new ArrayList<>();
            for (LearningModule m : modulesByCourse.getOrDefault(c.getId(), List.of())) {
                Map<String, Object> mDto = new LinkedHashMap<>();
                mDto.put("module", m);
                mDto.put("practiceQuestionCount", questionsByModule.getOrDefault(m.getId(), List.of()).size());
                List<Map<String, Object>> lessonDtos = new ArrayList<>();
                for (LearningLesson l : lessonsByModule.getOrDefault(m.getId(), List.of())) {
                    Map<String, Object> lDto = new LinkedHashMap<>();
                    lDto.put("lesson", l);
                    lDto.put("resourceLinks", linksByLesson.getOrDefault(l.getId(), List.of()));
                    LearningVideo v = videoByLesson.get(l.getId());
                    if (v != null) {
                        lDto.put("video", enrichAdminVideo(v, admin.getId(), audioByVideo.getOrDefault(v.getId(), List.of()),
                                subsByVideo.getOrDefault(v.getId(), List.of()), jobsByVideo.getOrDefault(v.getId(), List.of())));
                    } else {
                        lDto.put("video", null);
                    }
                    lessonDtos.add(lDto);
                }
                mDto.put("lessons", lessonDtos);
                moduleDtos.add(mDto);
            }
            cDto.put("modules", moduleDtos);
            courseDtos.add(cDto);
        }

        return Map.of(
                "skills", skills,
                "courses", courseDtos,
                "youtubeQuota", youTubeIntegrationService.getQuotaSummary(),
                "storageLimits", Map.of(
                        "maxVideoBytes", appProperties.getStorage().getMaxVideoBytes(),
                        "maxVideoMb", appProperties.getStorage().getMaxVideoBytes() / (1024 * 1024)
                )
        );
    }

    @PostMapping("/courses")
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    public Map<String, Object> createCourse(@RequestBody Map<String, Object> body) {
        AuthenticatedUser admin = SecurityUtils.requireCurrentUser();
        String title = reqStr(body.get("title"), "Course title is required.");
        Course c = new Course();
        c.setTitle(title);
        c.setDescription(str(body.get("description")) != null ? str(body.get("description")) : "");
        c.setCategory(str(body.get("category")) != null ? str(body.get("category")) : "Technology");
        c.setDifficulty(normalizeCourseDifficulty(str(body.get("difficulty"))));
        c.setDuration(str(body.get("duration")) != null ? str(body.get("duration")) : "Self-paced");
        c.setProvider(str(body.get("provider")) != null ? str(body.get("provider")) : "CareerBridge Academy");
        c.setIsFree(body.get("isFree") == null || Boolean.TRUE.equals(body.get("isFree")));
        c.setUrl(LearningUrlValidator.validateOptionalHttpUrl(str(body.get("url")), "Course URL"));
        c.setTargetRoles(str(body.get("targetRoles")));
        c.setTags(str(body.get("tags")));
        String skillId = str(body.get("skillId"));
        if (skillId != null) {
            c.setSkillId(skillId);
            skillRepository.findById(skillId).ifPresent(sk -> c.setSkillName(sk.getName()));
        } else if (str(body.get("skillName")) != null) {
            c.setSkillName(str(body.get("skillName")));
        }
        c.setThumbnailUrl(str(body.get("thumbnailUrl")));
        c.setPublicationStatus(str(body.get("publicationStatus")) != null ? str(body.get("publicationStatus")) : "PUBLISHED");
        c.setCreatedByAdminId(admin.getId());
        return Map.of("course", courseRepository.save(c));
    }

    @PutMapping("/courses/{courseId}")
    @Transactional
    public Map<String, Object> updateCourse(@PathVariable String courseId, @RequestBody Map<String, Object> body) {
        Course c = courseRepository.findById(courseId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Course not found."));
        if (str(body.get("title")) != null) c.setTitle(str(body.get("title")));
        if (body.containsKey("description")) c.setDescription(str(body.get("description")) != null ? str(body.get("description")) : "");
        if (str(body.get("category")) != null) c.setCategory(str(body.get("category")));
        if (str(body.get("difficulty")) != null) c.setDifficulty(normalizeCourseDifficulty(str(body.get("difficulty"))));
        if (str(body.get("duration")) != null) c.setDuration(str(body.get("duration")));
        if (str(body.get("provider")) != null) c.setProvider(str(body.get("provider")));
        if (body.containsKey("url")) c.setUrl(LearningUrlValidator.validateOptionalHttpUrl(str(body.get("url")), "Course URL"));
        if (str(body.get("skillId")) != null) {
            c.setSkillId(str(body.get("skillId")));
            skillRepository.findById(c.getSkillId()).ifPresent(sk -> c.setSkillName(sk.getName()));
        }
        if (str(body.get("publicationStatus")) != null) {
            c.setPublicationStatus(str(body.get("publicationStatus")).toUpperCase(Locale.ROOT));
        }
        return Map.of("course", courseRepository.save(c));
    }

    @DeleteMapping("/courses/{courseId}")
    @Transactional
    public Map<String, Object> deleteCourse(@PathVariable String courseId) {
        AuthenticatedUser admin = SecurityUtils.requireCurrentUser();
        Course course = courseRepository.findById(courseId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Course not found."));
        List<LearningLesson> lessons = lessonRepository.findByCourseIdOrderBySortOrderAsc(courseId);
        for (LearningLesson lesson : lessons) {
            videoRepository.findByLessonId(lesson.getId()).ifPresent(this::deleteVideoWithChildren);
            bookmarkRepository.deleteByLessonId(lesson.getId());
            videoProgressRepository.deleteByLessonId(lesson.getId());
            lessonCompletionRepository.deleteByLessonId(lesson.getId());
            lessonRepository.deleteById(lesson.getId());
        }
        List<LearningModule> modules = moduleRepository.findByCourseIdOrderBySortOrderAsc(courseId);
        for (LearningModule module : modules) {
            assignmentSubmissionRepository.deleteByModuleId(module.getId());
            practiceAttemptRepository.deleteByModuleId(module.getId());
            practiceQuestionRepository.deleteByModuleId(module.getId());
            lessonRepository.deleteByModuleId(module.getId());
        }
        assignmentSubmissionRepository.deleteByCourseId(courseId);
        lessonCompletionRepository.deleteByCourseId(courseId);
        videoProgressRepository.deleteByCourseId(courseId);
        learningProgressRepository.deleteByCourseId(courseId);
        lessonResourceLinkRepository.deleteByCourseId(courseId);
        moduleRepository.deleteByCourseId(courseId);
        courseRepository.deleteById(courseId);
        auditService.log(admin.getId(), "ADMIN_COURSE_DELETED", "Deleted course " + course.getTitle() + " (" + courseId + ")");
        return Map.of(
                "message", "Course deleted successfully.",
                "courseId", courseId,
                "title", course.getTitle()
        );
    }

    @PostMapping("/courses/{courseId}/modules")
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    public Map<String, Object> createModule(@PathVariable String courseId, @RequestBody Map<String, Object> body) {
        if (!courseRepository.existsById(courseId)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Course not found.");
        }
        String title = reqStr(body.get("title"), "Module title is required.");
        LearningModule m = new LearningModule();
        m.setCourseId(courseId);
        m.setTitle(title);
        m.setDescription(str(body.get("description")));
        if (body.get("sortOrder") instanceof Number n) m.setSortOrder(n.intValue());
        else m.setSortOrder(moduleRepository.findByCourseIdOrderBySortOrderAsc(courseId).size() + 1);
        m.setIsRequired(body.get("isRequired") == null || Boolean.TRUE.equals(body.get("isRequired")));
        if (body.get("passingQuizScore") instanceof Number n) m.setPassingQuizScore(Math.max(1, Math.min(100, n.intValue())));
        if (str(body.get("assignmentTitle")) != null) m.setAssignmentTitle(str(body.get("assignmentTitle")));
        if (body.containsKey("assignmentInstructions")) m.setAssignmentInstructions(str(body.get("assignmentInstructions")));
        if (body.get("assignmentRequired") instanceof Boolean b) m.setAssignmentRequired(b);
        if (str(body.get("assignmentType")) != null) m.setAssignmentType(str(body.get("assignmentType")).toUpperCase(Locale.ROOT));
        return Map.of("module", moduleRepository.save(m));
    }

    @PutMapping("/modules/{moduleId}")
    @Transactional
    public Map<String, Object> updateModule(@PathVariable String moduleId, @RequestBody Map<String, Object> body) {
        LearningModule m = moduleRepository.findById(moduleId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Module not found."));
        if (str(body.get("title")) != null) m.setTitle(str(body.get("title")));
        if (body.containsKey("description")) m.setDescription(str(body.get("description")));
        if (body.get("sortOrder") instanceof Number n) m.setSortOrder(n.intValue());
        if (body.containsKey("isRequired")) m.setIsRequired(Boolean.TRUE.equals(body.get("isRequired")));
        if (body.get("passingQuizScore") instanceof Number n) m.setPassingQuizScore(Math.max(1, Math.min(100, n.intValue())));
        if (body.containsKey("assignmentTitle")) m.setAssignmentTitle(str(body.get("assignmentTitle")));
        if (body.containsKey("assignmentInstructions")) m.setAssignmentInstructions(str(body.get("assignmentInstructions")));
        if (body.get("assignmentRequired") instanceof Boolean b) m.setAssignmentRequired(b);
        if (str(body.get("assignmentType")) != null) m.setAssignmentType(str(body.get("assignmentType")).toUpperCase(Locale.ROOT));
        return Map.of("module", moduleRepository.save(m));
    }

    @PutMapping("/modules/{moduleId}/assignment")
    @Transactional
    public Map<String, Object> configureModuleAssignment(@PathVariable String moduleId, @RequestBody Map<String, Object> body) {
        AuthenticatedUser admin = SecurityUtils.requireCurrentUser();
        LearningModule m = moduleRepository.findById(moduleId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Module not found."));
        if (str(body.get("assignmentTitle")) != null) m.setAssignmentTitle(str(body.get("assignmentTitle")));
        if (body.containsKey("assignmentInstructions")) m.setAssignmentInstructions(str(body.get("assignmentInstructions")));
        if (body.get("assignmentRequired") instanceof Boolean b) m.setAssignmentRequired(b);
        else if (m.getAssignmentRequired() == null) m.setAssignmentRequired(true);
        if (str(body.get("assignmentType")) != null) m.setAssignmentType(str(body.get("assignmentType")).toUpperCase(Locale.ROOT));
        if (body.get("passingQuizScore") instanceof Number n) {
            int pct = n.intValue();
            if (pct < 1 || pct > 100) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Passing score percentage must be between 1 and 100.");
            }
            m.setPassingQuizScore(pct);
        }
        LearningModule saved = moduleRepository.save(m);
        auditService.log(admin.getId(), "ADMIN_MODULE_ASSIGNMENT_UPDATED", "Updated assignment config for module " + m.getTitle() + " (passing " + m.getPassingQuizScore() + "%)");
        return Map.of("module", saved);
    }

    @DeleteMapping("/modules/{moduleId}")
    @Transactional
    public Map<String, Object> deleteModule(@PathVariable String moduleId) {
        AuthenticatedUser admin = SecurityUtils.requireCurrentUser();
        LearningModule module = moduleRepository.findById(moduleId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Module not found."));
        List<LearningLesson> lessons = lessonRepository.findByModuleIdOrderBySortOrderAsc(moduleId);
        for (LearningLesson l : lessons) {
            videoRepository.findByLessonId(l.getId()).ifPresent(this::deleteVideoWithChildren);
            bookmarkRepository.deleteByLessonId(l.getId());
            videoProgressRepository.deleteByLessonId(l.getId());
            lessonResourceLinkRepository.deleteByLessonId(l.getId());
        }
        lessonRepository.deleteByModuleId(moduleId);
        practiceAttemptRepository.deleteByModuleId(moduleId);
        practiceQuestionRepository.deleteByModuleId(moduleId);
        moduleRepository.deleteById(moduleId);
        for (LearningLesson l : lessons) {
            progressService.recalculateCourseProgressAfterLessonDeletion(module.getCourseId(), l.getId());
        }
        auditService.log(admin.getId(), "ADMIN_MODULE_DELETED", "Deleted module " + module.getTitle() + " (" + moduleId + ")");
        return Map.of("message", "Module deleted.");
    }

    @PostMapping("/modules/{moduleId}/lessons")
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    public Map<String, Object> createLesson(@PathVariable String moduleId, @RequestBody Map<String, Object> body) {
        LearningModule module = moduleRepository.findById(moduleId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Module not found."));
        String title = reqStr(body.get("title"), "Lesson title is required.");
        LearningLesson l = new LearningLesson();
        l.setModuleId(moduleId);
        l.setCourseId(module.getCourseId());
        l.setTitle(title);
        l.setDescription(str(body.get("description")));
        if (body.get("sortOrder") instanceof Number n) l.setSortOrder(n.intValue());
        else l.setSortOrder(lessonRepository.findByModuleIdOrderBySortOrderAsc(moduleId).size() + 1);
        l.setIsRequired(body.get("isRequired") == null || Boolean.TRUE.equals(body.get("isRequired")));
        l.setLessonType(str(body.get("lessonType")) != null ? str(body.get("lessonType")).toUpperCase(Locale.ROOT) : "VIDEO");
        l.setResourceUrl(LearningUrlValidator.validateOptionalHttpUrl(str(body.get("resourceUrl")), "Lesson resource URL"));
        l.setSupplementaryNotes(str(body.get("supplementaryNotes")));
        if (body.get("durationSeconds") instanceof Number n) l.setDurationSeconds(n.intValue());
        return Map.of("lesson", lessonRepository.save(l));
    }

    @PutMapping("/lessons/{lessonId}")
    @Transactional
    public Map<String, Object> updateLesson(@PathVariable String lessonId, @RequestBody Map<String, Object> body) {
        LearningLesson l = lessonRepository.findById(lessonId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Lesson not found."));
        if (body.containsKey("isRequired") && Boolean.TRUE.equals(body.get("isRequired"))) {
            videoRepository.findByLessonId(lessonId).ifPresent(v -> {
                if ("YOUTUBE".equalsIgnoreCase(v.getSourceType())) {
                    throw new ResponseStatusException(
                            HttpStatus.BAD_REQUEST,
                            "Strict Tracking Policy: Cannot mark a lesson as Required while it uses a YouTube video. Upload a CareerBridge video first."
                    );
                }
                v.setIsRequiredForCompletion(true);
                videoRepository.save(v);
            });
            l.setIsRequired(true);
        } else if (body.containsKey("isRequired")) {
            l.setIsRequired(false);
            videoRepository.findByLessonId(lessonId).ifPresent(v -> {
                v.setIsRequiredForCompletion(false);
                videoRepository.save(v);
            });
        }
        if (str(body.get("title")) != null) l.setTitle(str(body.get("title")));
        if (body.containsKey("description")) l.setDescription(str(body.get("description")));
        if (body.get("sortOrder") instanceof Number n) l.setSortOrder(n.intValue());
        if (body.containsKey("supplementaryNotes")) l.setSupplementaryNotes(str(body.get("supplementaryNotes")));
        if (body.containsKey("resourceUrl")) l.setResourceUrl(LearningUrlValidator.validateOptionalHttpUrl(str(body.get("resourceUrl")), "Lesson resource URL"));
        return Map.of("lesson", lessonRepository.save(l));
    }

    @GetMapping("/lessons/{lessonId}/resource-links")
    public Map<String, Object> listLessonResourceLinks(@PathVariable String lessonId) {
        if (!lessonRepository.existsById(lessonId)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Lesson not found.");
        }
        return Map.of("resourceLinks", lessonResourceLinkRepository.findByLessonIdOrderBySortOrderAscCreatedAtAsc(lessonId));
    }

    @PostMapping("/lessons/{lessonId}/resource-links")
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    public Map<String, Object> addLessonResourceLink(@PathVariable String lessonId, @RequestBody Map<String, Object> body) {
        AuthenticatedUser admin = SecurityUtils.requireCurrentUser();
        LearningLesson lesson = lessonRepository.findById(lessonId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Lesson not found."));
        String title = reqStr(body.get("title"), "Resource title is required.");
        String url = LearningUrlValidator.validateRequiredHttpUrl(str(body.get("url")), "Resource URL");
        String resourceType = LearningUrlValidator.normalizeLessonResourceType(
                str(body.get("resourceType")) != null ? str(body.get("resourceType")) : str(body.get("resource_type"))
        );

        LessonResourceLink link = new LessonResourceLink();
        link.setLessonId(lessonId);
        link.setCourseId(lesson.getCourseId());
        link.setTitle(title);
        link.setUrl(url);
        link.setResourceType(resourceType);
        if (body.get("sortOrder") instanceof Number n) {
            link.setSortOrder(n.intValue());
        } else {
            link.setSortOrder(lessonResourceLinkRepository.findByLessonIdOrderBySortOrderAscCreatedAtAsc(lessonId).size() + 1);
        }
        LessonResourceLink saved = lessonResourceLinkRepository.save(link);
        auditService.log(admin.getId(), "ADMIN_LESSON_RESOURCE_LINK_ADDED", "Added " + resourceType + " link '" + title + "' to lesson " + lessonId);
        return Map.of("resourceLink", saved);
    }

    @PutMapping("/resource-links/{linkId}")
    @Transactional
    public Map<String, Object> updateLessonResourceLink(@PathVariable String linkId, @RequestBody Map<String, Object> body) {
        AuthenticatedUser admin = SecurityUtils.requireCurrentUser();
        LessonResourceLink link = lessonResourceLinkRepository.findById(linkId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Resource link not found."));
        if (str(body.get("title")) != null) {
            link.setTitle(str(body.get("title")));
        }
        if (body.containsKey("url")) {
            link.setUrl(LearningUrlValidator.validateRequiredHttpUrl(str(body.get("url")), "Resource URL"));
        }
        String rt = str(body.get("resourceType")) != null ? str(body.get("resourceType")) : str(body.get("resource_type"));
        if (rt != null) {
            link.setResourceType(LearningUrlValidator.normalizeLessonResourceType(rt));
        }
        if (body.get("sortOrder") instanceof Number n) {
            link.setSortOrder(n.intValue());
        }
        LessonResourceLink saved = lessonResourceLinkRepository.save(link);
        auditService.log(admin.getId(), "ADMIN_LESSON_RESOURCE_LINK_UPDATED", "Updated resource link " + linkId);
        return Map.of("resourceLink", saved);
    }

    @DeleteMapping("/resource-links/{linkId}")
    @Transactional
    public Map<String, Object> deleteLessonResourceLink(@PathVariable String linkId) {
        AuthenticatedUser admin = SecurityUtils.requireCurrentUser();
        if (!lessonResourceLinkRepository.existsById(linkId)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Resource link not found.");
        }
        lessonResourceLinkRepository.deleteById(linkId);
        auditService.log(admin.getId(), "ADMIN_LESSON_RESOURCE_LINK_DELETED", "Deleted resource link " + linkId);
        return Map.of("message", "Resource link deleted.", "linkId", linkId);
    }

    @DeleteMapping("/lessons/{lessonId}")
    @Transactional
    public Map<String, Object> deleteLesson(@PathVariable String lessonId) {
        AuthenticatedUser admin = SecurityUtils.requireCurrentUser();
        LearningLesson lesson = lessonRepository.findById(lessonId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Lesson not found."));
        videoRepository.findByLessonId(lessonId).ifPresent(this::deleteVideoWithChildren);
        bookmarkRepository.deleteByLessonId(lessonId);
        videoProgressRepository.deleteByLessonId(lessonId);
        lessonCompletionRepository.deleteByLessonId(lessonId);
        lessonResourceLinkRepository.deleteByLessonId(lessonId);
        lessonRepository.deleteById(lessonId);
        progressService.recalculateCourseProgressAfterLessonDeletion(lesson.getCourseId(), lessonId);
        auditService.log(admin.getId(), "ADMIN_LESSON_DELETED", "Deleted lesson " + lesson.getTitle() + " (" + lessonId + ") in course " + lesson.getCourseId());
        return Map.of(
                "message", "Lesson deleted successfully.",
                "lessonId", lessonId,
                "title", lesson.getTitle(),
                "courseId", lesson.getCourseId()
        );
    }

    private void deleteVideoWithChildren(LearningVideo v) {
        if (v == null) {
            return;
        }
        String videoId = v.getId();
        videoProcessingService.deleteVideoArtifacts(v);
        watchedIntervalRepository.deleteByVideoId(videoId);
        bookmarkRepository.deleteByVideoId(videoId);
        noteRepository.deleteByVideoId(videoId);
        playbackSessionRepository.deleteByVideoId(videoId);
        jobRepository.deleteByVideoId(videoId);
        videoProgressRepository.deleteByVideoId(videoId);
        audioTrackRepository.deleteByVideoId(videoId);
        subtitleTrackRepository.deleteByVideoId(videoId);
        videoRepository.deleteById(videoId);
    }

    @PostMapping("/lessons/{lessonId}/videos/upload")
    @ResponseStatus(HttpStatus.CREATED)
    public Map<String, Object> uploadLessonVideo(
            @PathVariable String lessonId,
            @RequestParam("file") MultipartFile file,
            @RequestParam(value = "title", required = false) String title,
            @RequestParam(value = "description", required = false) String description,
            @RequestParam(value = "defaultAudioLanguage", required = false) String defaultAudioLanguage,
            @RequestParam(value = "durationSeconds", required = false) Integer durationSeconds
    ) {
        AuthenticatedUser admin = SecurityUtils.requireCurrentUser();
        Map<String, Object> res = videoProcessingService.uploadLessonVideo(
                lessonId, file, title, description, defaultAudioLanguage, durationSeconds, admin.getId()
        );
        LearningVideo v = (LearningVideo) res.get("video");
        return Map.of(
                "video", enrichAdminVideo(v, admin.getId(),
                        audioTrackRepository.findByVideoIdOrderByIsDefaultDescLanguageLabelAsc(v.getId()),
                        subtitleTrackRepository.findByVideoIdOrderByIsDefaultDescLanguageLabelAsc(v.getId()),
                        jobRepository.findByVideoIdOrderByCreatedAtDesc(v.getId())),
                "job", res.get("job")
        );
    }

    @PostMapping("/youtube/validate")
    public Map<String, Object> validateYouTubeUrl(@RequestBody Map<String, Object> body) {
        String url = reqStr(body.get("url"), "YouTube URL is required.");
        String videoId = youTubeIntegrationService.extractVideoId(url);
        return Map.of("validation", youTubeIntegrationService.validateWithYouTubeDataApi(videoId));
    }

    @PostMapping("/lessons/{lessonId}/videos/youtube")
    @ResponseStatus(HttpStatus.CREATED)
    public Map<String, Object> attachYouTubeVideo(
            @PathVariable String lessonId,
            @RequestBody Map<String, Object> body
    ) {
        AuthenticatedUser admin = SecurityUtils.requireCurrentUser();
        String url = reqStr(body.get("url"), "YouTube URL is required.");
        Boolean reqFlag = body.get("isRequiredForCompletion") instanceof Boolean b ? b : null;
        Boolean iframeVerified = body.get("iframeVerified") instanceof Boolean b ? b : Boolean.FALSE;
        Integer fallbackDuration = body.get("durationSeconds") instanceof Number n ? n.intValue() : null;

        Map<String, Object> res = youTubeIntegrationService.attachYouTubeVideo(
                lessonId, url, str(body.get("title")), str(body.get("description")),
                fallbackDuration, reqFlag, iframeVerified, admin.getId()
        );
        LearningVideo v = (LearningVideo) res.get("video");
        return Map.of(
                "video", enrichAdminVideo(v, admin.getId(), List.of(),
                        subtitleTrackRepository.findByVideoIdOrderByIsDefaultDescLanguageLabelAsc(v.getId()), List.of()),
                "validation", res.get("validation")
        );
    }

    @PostMapping("/videos/{videoId}/retry")
    public Map<String, Object> retryProcessing(
            @PathVariable String videoId,
            @RequestParam(value = "sync", defaultValue = "false") boolean sync
    ) {
        AuthenticatedUser admin = SecurityUtils.requireCurrentUser();
        Map<String, Object> res = videoProcessingService.retryProcessing(videoId, sync);
        LearningVideo v = (LearningVideo) res.get("video");
        return Map.of(
                "video", enrichAdminVideo(v, admin.getId(),
                        audioTrackRepository.findByVideoIdOrderByIsDefaultDescLanguageLabelAsc(v.getId()),
                        subtitleTrackRepository.findByVideoIdOrderByIsDefaultDescLanguageLabelAsc(v.getId()),
                        jobRepository.findByVideoIdOrderByCreatedAtDesc(v.getId())),
                "job", res.get("job")
        );
    }

    @GetMapping("/videos/{videoId}/status")
    public Map<String, Object> getVideoStatus(@PathVariable String videoId) {
        AuthenticatedUser admin = SecurityUtils.requireCurrentUser();
        LearningVideo v = videoRepository.findById(videoId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Video not found."));
        return Map.of(
                "video", enrichAdminVideo(v, admin.getId(),
                        audioTrackRepository.findByVideoIdOrderByIsDefaultDescLanguageLabelAsc(videoId),
                        subtitleTrackRepository.findByVideoIdOrderByIsDefaultDescLanguageLabelAsc(videoId),
                        jobRepository.findByVideoIdOrderByCreatedAtDesc(videoId))
        );
    }

    @PostMapping("/videos/{videoId}/audio-tracks")
    @ResponseStatus(HttpStatus.CREATED)
    public Map<String, Object> uploadAudioTrack(
            @PathVariable String videoId,
            @RequestParam("file") MultipartFile file,
            @RequestParam("languageCode") String languageCode,
            @RequestParam("languageLabel") String languageLabel,
            @RequestParam(value = "isDefault", defaultValue = "false") boolean isDefault
    ) {
        VideoAudioTrack track = videoProcessingService.addAudioTrack(videoId, languageCode, languageLabel, isDefault, file);
        return Map.of("audioTrack", track);
    }

    @DeleteMapping("/audio-tracks/{trackId}")
    @Transactional
    public Map<String, Object> deleteAudioTrack(@PathVariable String trackId) {
        if (!audioTrackRepository.existsById(trackId)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Audio track not found.");
        }
        audioTrackRepository.deleteById(trackId);
        return Map.of("message", "Audio track removed.");
    }

    @PostMapping("/videos/{videoId}/subtitle-tracks")
    @ResponseStatus(HttpStatus.CREATED)
    public Map<String, Object> uploadSubtitleTrack(
            @PathVariable String videoId,
            @RequestParam(value = "file", required = false) MultipartFile file,
            @RequestParam(value = "rawContent", required = false) String rawContent,
            @RequestParam("languageCode") String languageCode,
            @RequestParam("languageLabel") String languageLabel,
            @RequestParam(value = "isDefault", defaultValue = "false") boolean isDefault
    ) {
        VideoSubtitleTrack track = videoProcessingService.addSubtitleTrack(videoId, languageCode, languageLabel, isDefault, file, rawContent);
        return Map.of("subtitleTrack", track);
    }

    @DeleteMapping("/subtitle-tracks/{trackId}")
    @Transactional
    public Map<String, Object> deleteSubtitleTrack(@PathVariable String trackId) {
        if (!subtitleTrackRepository.existsById(trackId)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Subtitle track not found.");
        }
        subtitleTrackRepository.deleteById(trackId);
        return Map.of("message", "Subtitle track removed.");
    }

    @PostMapping("/videos/{videoId}/publish")
    @Transactional
    public Map<String, Object> publishVideo(@PathVariable String videoId) {
        AuthenticatedUser admin = SecurityUtils.requireCurrentUser();
        LearningVideo video = videoRepository.findById(videoId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Video not found."));
        LearningLesson lesson = lessonRepository.findById(video.getLessonId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Lesson not found."));

        if ("YOUTUBE".equalsIgnoreCase(video.getSourceType())) {
            youTubeIntegrationService.assertYoutubeAllowedForLesson(lesson, video.getIsRequiredForCompletion());
        } else {
            if (!"READY".equalsIgnoreCase(video.getProcessingStatus()) || video.getHlsMasterKey() == null) {
                throw new ResponseStatusException(
                        HttpStatus.BAD_REQUEST,
                        "Uploaded video cannot be published until HLS transcoding finishes cleanly (current status: " + video.getProcessingStatus() + ")."
                );
            }
        }

        video.setPublicationStatus("PUBLISHED");
        if (video.getPublishedAt() == null) {
            video.setPublishedAt(Instant.now());
        }
        video = videoRepository.save(video);
        return Map.of("video", enrichAdminVideo(video, admin.getId(),
                audioTrackRepository.findByVideoIdOrderByIsDefaultDescLanguageLabelAsc(videoId),
                subtitleTrackRepository.findByVideoIdOrderByIsDefaultDescLanguageLabelAsc(videoId),
                jobRepository.findByVideoIdOrderByCreatedAtDesc(videoId)));
    }

    @PostMapping("/videos/{videoId}/unpublish")
    @Transactional
    public Map<String, Object> unpublishVideo(@PathVariable String videoId) {
        LearningVideo video = videoRepository.findById(videoId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Video not found."));
        video.setPublicationStatus("UNPUBLISHED");
        return Map.of("video", videoRepository.save(video));
    }

    @PostMapping("/videos/{videoId}/archive")
    @Transactional
    public Map<String, Object> archiveVideo(@PathVariable String videoId) {
        LearningVideo video = videoRepository.findById(videoId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Video not found."));
        video.setPublicationStatus("ARCHIVED");
        return Map.of("video", videoRepository.save(video));
    }

    @GetMapping("/modules/{moduleId}/practice-questions")
    public Map<String, Object> listPracticeQuestions(@PathVariable String moduleId) {
        return Map.of("questions", practiceQuestionRepository.findByModuleIdOrderBySortOrderAsc(moduleId));
    }

    @PostMapping("/modules/{moduleId}/practice-questions")
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    public Map<String, Object> createPracticeQuestion(@PathVariable String moduleId, @RequestBody Map<String, Object> body) {
        if (!moduleRepository.existsById(moduleId)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Module not found.");
        }
        String questionText = reqStr(body.get("questionText"), "Question text is required.");
        Object rawOptions = body.get("options");
        if (!(rawOptions instanceof List<?> opts) || opts.size() < 2) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "At least two answer options are required.");
        }
        ModulePracticeQuestion q = new ModulePracticeQuestion();
        q.setModuleId(moduleId);
        q.setQuestionText(questionText);
        try {
            q.setOptionsJson(objectMapper.writeValueAsString(opts));
        } catch (Exception ex) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid options array.");
        }
        int correctIdx = body.get("correctOptionIndex") instanceof Number n ? n.intValue() : 0;
        if (correctIdx < 0 || correctIdx >= opts.size()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "correctOptionIndex out of range.");
        }
        q.setCorrectOptionIndex(correctIdx);
        q.setExplanation(str(body.get("explanation")));
        q.setSortOrder(body.get("sortOrder") instanceof Number n
                ? n.intValue()
                : practiceQuestionRepository.findByModuleIdOrderBySortOrderAsc(moduleId).size() + 1);
        return Map.of("question", practiceQuestionRepository.save(q));
    }

    @DeleteMapping("/practice-questions/{questionId}")
    @Transactional
    public Map<String, Object> deletePracticeQuestion(@PathVariable String questionId) {
        if (!practiceQuestionRepository.existsById(questionId)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Practice question not found.");
        }
        practiceQuestionRepository.deleteById(questionId);
        return Map.of("message", "Practice question deleted.");
    }

    @GetMapping("/analytics")
    public Map<String, Object> getAnalytics() {
        Map<String, Object> analytics = new LinkedHashMap<>(progressService.getAdminAnalytics());
        analytics.put("youtubeQuota", youTubeIntegrationService.getQuotaSummary());
        return analytics;
    }

    private Map<String, Object> enrichAdminVideo(
            LearningVideo v,
            String adminId,
            List<VideoAudioTrack> audioTracks,
            List<VideoSubtitleTrack> subtitleTracks,
            List<VideoProcessingJob> jobs
    ) {
        String token = jwtService.generateMediaPlaybackToken(adminId, v.getId(), appProperties.getVideo().getSignedUrlTtlSeconds());
        Map<String, Object> dto = new LinkedHashMap<>();
        dto.put("id", v.getId());
        dto.put("lessonId", v.getLessonId());
        dto.put("sourceType", v.getSourceType());
        dto.put("externalProvider", v.getExternalProvider());
        dto.put("externalVideoId", v.getExternalVideoId());
        dto.put("externalUrl", v.getExternalUrl());
        dto.put("title", v.getTitle());
        dto.put("description", v.getDescription());
        dto.put("originalFilename", v.getOriginalFilename());
        dto.put("mimeType", v.getMimeType());
        dto.put("fileSizeBytes", v.getFileSizeBytes());
        dto.put("codecInfo", v.getCodecInfo());
        dto.put("durationSeconds", v.getDurationSeconds());
        dto.put("availableQualities", videoProcessingService.parseQualities(v));
        dto.put("defaultAudioLanguage", v.getDefaultAudioLanguage());
        dto.put("defaultSubtitleLanguage", v.getDefaultSubtitleLanguage());
        dto.put("isRequiredForCompletion", v.getIsRequiredForCompletion());
        dto.put("trackingCapability", v.getTrackingCapability());
        dto.put("processingStatus", v.getProcessingStatus());
        dto.put("processingError", v.getProcessingError());
        dto.put("publicationStatus", v.getPublicationStatus());
        dto.put("viewCount", v.getViewCount());
        dto.put("publishedAt", v.getPublishedAt());
        dto.put("createdAt", v.getCreatedAt());
        dto.put("updatedAt", v.getUpdatedAt());

        if ("UPLOADED".equalsIgnoreCase(v.getSourceType()) && v.getHlsMasterKey() != null) {
            dto.put("previewStreamUrl", "/api/learning/media/videos/" + v.getId() + "/hls/master.m3u8?token=" + token);
        }
        if ("UPLOADED".equalsIgnoreCase(v.getSourceType()) && v.getThumbnailKey() != null) {
            dto.put("thumbnailUrl", "/api/learning/media/videos/" + v.getId() + "/thumbnail?token=" + token);
        } else if ("YOUTUBE".equalsIgnoreCase(v.getSourceType())) {
            dto.put("thumbnailUrl", v.getThumbnailKey());
            dto.put("embedUrl", v.getExternalVideoId() != null ? "https://www.youtube.com/embed/" + v.getExternalVideoId() : null);
        }

        dto.put("audioTracks", audioTracks.stream().map(t -> Map.of(
                "id", t.getId(),
                "languageCode", t.getLanguageCode(),
                "languageLabel", t.getLanguageLabel(),
                "originalFilename", t.getOriginalFilename() == null ? "" : t.getOriginalFilename(),
                "isDefault", t.getIsDefault(),
                "streamUrl", "/api/learning/media/videos/" + v.getId() + "/audio/" + t.getId() + "?token=" + token
        )).toList());
        dto.put("subtitleTracks", subtitleTracks.stream().map(s -> Map.of(
                "id", s.getId(),
                "languageCode", s.getLanguageCode(),
                "languageLabel", s.getLanguageLabel(),
                "sourceFormat", s.getSourceFormat(),
                "isDefault", s.getIsDefault(),
                "vttUrl", "/api/learning/media/videos/" + v.getId() + "/subtitles/" + s.getId() + "?token=" + token
        )).toList());
        dto.put("jobs", jobs);
        return dto;
    }

    private String normalizeCourseDifficulty(String raw) {
        if (raw == null || raw.isBlank()) return "Beginner";
        String clean = raw.trim().toLowerCase(Locale.ROOT);
        return switch (clean) {
            case "beginner" -> "Beginner";
            case "easy" -> "Easy";
            case "intermediate" -> "Intermediate";
            case "advanced" -> "Advanced";
            case "expert" -> "Expert";
            default -> Character.toUpperCase(clean.charAt(0)) + clean.substring(1);
        };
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
