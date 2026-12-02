package com.careerbridge.agents;

import com.careerbridge.applications.JobApplication;
import com.careerbridge.applications.JobApplicationRepository;
import com.careerbridge.config.ApiException;
import com.careerbridge.config.AppProperties;
import com.careerbridge.healthrecords.HealthReportRepository;
import com.careerbridge.healthrecords.ReminderRepository;
import com.careerbridge.infrastructure.CacheService;
import com.careerbridge.jobs.Job;
import com.careerbridge.jobs.JobRepository;
import com.careerbridge.learning.Course;
import com.careerbridge.learning.CourseRepository;
import com.careerbridge.learning.LearningProgressRepository;
import com.careerbridge.learning.LearningResourceRepository;
import com.careerbridge.learning.SkillAssessment;
import com.careerbridge.learning.SkillAssessmentRepository;
import com.careerbridge.profiles.PassportRepository;
import com.careerbridge.profiles.ProfileRepository;
import com.careerbridge.security.AuthenticatedUser;
import com.careerbridge.security.SecurityUtils;
import tools.jackson.databind.ObjectMapper;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.client.ResourceAccessException;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientResponseException;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.core.io.ByteArrayResource;
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.util.MultiValueMap;

import java.time.Duration;
import java.util.*;

/**
 * Gateway to the LangGraph agents in the Python AI service.
 * - Authenticated via the normal JWT filter; userId is taken from the token, never from the request body.
 * - Builds a context containing ONLY the caller's own data plus public catalog data (active jobs, courses).
 * - Agents are read-only; changes they suggest come back as proposals the user approves in the UI.
 */
@RestController
@RequestMapping("/api/agents")
public class AgentController {

    /** Users never see service, provider or model names; technical details go to the log only. */
    private static final String UNAVAILABLE = "The assistant is not available right now. Please try again in a few minutes.";

    static String userMessage(int status, String detail) {
        if (status == 422 && detail != null && !detail.isBlank()) return detail;   // file/content problems are already plain language
        if (status == 503) return UNAVAILABLE;
        return "The assistant could not finish this request. Please try again.";
    }


    private static final Logger log = LoggerFactory.getLogger(AgentController.class);
    private static final Set<String> AGENTS = Set.of("career", "report");
    private static final int MAX_JOBS = 40;

    private final RestClient agentClient;
    private final java.net.http.HttpClient streamClient = java.net.http.HttpClient.newBuilder()
            .connectTimeout(Duration.ofSeconds(5)).version(java.net.http.HttpClient.Version.HTTP_1_1).build();
    private final String aiBaseUrl;
    private final java.util.concurrent.ExecutorService streamExecutor = java.util.concurrent.Executors.newCachedThreadPool(r -> {
        Thread t = new Thread(r, "agent-stream"); t.setDaemon(true); return t; });
    private final String aiInternalKey;
    private final ObjectMapper objectMapper;
    private final CacheService cacheService;
    private final ProfileRepository profileRepository;
    private final PassportRepository passportRepository;
    private final JobApplicationRepository applicationRepository;
    private final LearningProgressRepository learningProgressRepository;
    private final JobRepository jobRepository;
    private final CourseRepository courseRepository;
    private final HealthReportRepository healthReportRepository;
    private final ReminderRepository reminderRepository;
    private final LearningResourceRepository learningResourceRepository;
    private final SkillAssessmentRepository skillAssessmentRepository;

    public AgentController(AppProperties props, ObjectMapper objectMapper, CacheService cacheService,
                           ProfileRepository profileRepository, PassportRepository passportRepository,
                           JobApplicationRepository applicationRepository,
                           LearningProgressRepository learningProgressRepository,
                           JobRepository jobRepository, CourseRepository courseRepository,
                           HealthReportRepository healthReportRepository, ReminderRepository reminderRepository,
                           LearningResourceRepository learningResourceRepository, SkillAssessmentRepository skillAssessmentRepository) {
        SimpleClientHttpRequestFactory factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(Duration.ofSeconds(5));
        factory.setReadTimeout(Duration.ofSeconds(120)); // multi-step agent runs take longer than single AI calls
        RestClient.Builder b = RestClient.builder().baseUrl(props.getAi().getServiceUrl()).requestFactory(factory);
        String key = props.getAi().getInternalKey();
        if (key != null && !key.isBlank()) b.defaultHeader("X-Internal-Service-Key", key);
        this.agentClient = b.build();
        this.aiBaseUrl = props.getAi().getServiceUrl().replaceAll("/+$", "");
        this.aiInternalKey = key;
        this.objectMapper = objectMapper;
        this.cacheService = cacheService;
        this.profileRepository = profileRepository;
        this.passportRepository = passportRepository;
        this.applicationRepository = applicationRepository;
        this.learningProgressRepository = learningProgressRepository;
        this.jobRepository = jobRepository;
        this.courseRepository = courseRepository;
        this.healthReportRepository = healthReportRepository;
        this.reminderRepository = reminderRepository;
        this.learningResourceRepository = learningResourceRepository;
        this.skillAssessmentRepository = skillAssessmentRepository;
    }

    @PostMapping("/{agent}/chat")
    @Transactional(readOnly = true)
    public Map<String, Object> chat(@PathVariable String agent, @RequestBody Map<String, Object> body) {
        return callAgent("/api/v1/agents/" + agent + "/chat", buildChatPayload(agent, body));
    }

    /**
     * Same as chat, but streams live agent steps as Server-Sent Events (text/event-stream), then the final answer.
     * Auth, validation, rate limiting and the user-scoped context are all done here BEFORE streaming starts.
     */
    @PostMapping(value = "/{agent}/stream", produces = MediaType.TEXT_EVENT_STREAM_VALUE)
    @Transactional(readOnly = true)
    public org.springframework.http.ResponseEntity<org.springframework.web.servlet.mvc.method.annotation.SseEmitter> stream(
            @PathVariable String agent, @RequestBody Map<String, Object> body) {
        Map<String, Object> payload = buildChatPayload(agent, body);
        java.net.http.HttpResponse<java.io.InputStream> resp;
        try {
            java.net.http.HttpRequest.Builder rb = java.net.http.HttpRequest.newBuilder(
                            java.net.URI.create(aiBaseUrl + "/api/v1/agents/" + agent + "/stream"))
                    .timeout(Duration.ofSeconds(150))
                    .header("Content-Type", "application/json")
                    .POST(java.net.http.HttpRequest.BodyPublishers.ofString(objectMapper.writeValueAsString(payload)));
            if (aiInternalKey != null && !aiInternalKey.isBlank()) rb.header("X-Internal-Service-Key", aiInternalKey);
            resp = streamClient.send(rb.build(), java.net.http.HttpResponse.BodyHandlers.ofInputStream());
        } catch (java.io.IOException ex) {
            throw new ApiException(HttpStatus.SERVICE_UNAVAILABLE, UNAVAILABLE);
        } catch (InterruptedException ex) {
            Thread.currentThread().interrupt();
            throw new ApiException(HttpStatus.SERVICE_UNAVAILABLE, "AI request was interrupted.");
        }
        if (resp.statusCode() != 200) {
            String detail = "AI agent error";
            try (java.io.InputStream in = resp.body()) {
                Object d = objectMapper.readValue(new String(in.readAllBytes(), java.nio.charset.StandardCharsets.UTF_8), Map.class).get("detail");
                if (d != null) detail = d.toString();
            } catch (Exception ignored) { /* keep generic */ }
            log.warn("Agent stream failed: {} {}", resp.statusCode(), detail);
            throw new ApiException(resp.statusCode() == 503 ? HttpStatus.SERVICE_UNAVAILABLE : HttpStatus.BAD_GATEWAY,
                    userMessage(resp.statusCode(), detail));
        }
        final java.io.InputStream upstream = resp.body();
        // SseEmitter pushes each event to the client immediately (StreamingResponseBody was held until completion).
        org.springframework.web.servlet.mvc.method.annotation.SseEmitter emitter =
                new org.springframework.web.servlet.mvc.method.annotation.SseEmitter(180_000L);
        streamExecutor.execute(() -> {
            try (java.io.BufferedReader reader = new java.io.BufferedReader(
                    new java.io.InputStreamReader(upstream, java.nio.charset.StandardCharsets.UTF_8))) {
                String line;
                while ((line = reader.readLine()) != null) {
                    if (line.startsWith("data: ")) {
                        emitter.send(org.springframework.web.servlet.mvc.method.annotation.SseEmitter.event()
                                .data(line.substring(6), MediaType.APPLICATION_JSON));
                    }
                }
                emitter.complete();
            } catch (Exception ex) {
                log.warn("Agent stream interrupted: {}", ex.getMessage());
                emitter.completeWithError(ex);
            }
        });
        return org.springframework.http.ResponseEntity.ok()
                .header("Cache-Control", "no-cache")
                .header("X-Accel-Buffering", "no")
                .body(emitter);
    }

    private Map<String, Object> buildChatPayload(String agent, Map<String, Object> body) {
        AuthenticatedUser user = SecurityUtils.requireCurrentUser();
        requireAgent(agent);
        String message = body.get("message") == null ? "" : body.get("message").toString().trim();
        if (message.isEmpty() || message.length() > 4000) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Message must be between 1 and 4000 characters.");
        }
        if (!cacheService.allowRateLimit("agent:" + user.getId(), 20, 60)) {
            throw new ApiException(HttpStatus.TOO_MANY_REQUESTS, "Too many messages. Please wait a minute.");
        }
        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("userId", user.getId());
        payload.put("message", message);
        payload.put("context", switch (agent) {
            case "report" -> buildReportContext(user.getId(), body.get("today"));
            default -> buildCareerContext(user.getId(), body.get("today"));
        });
        return payload;
    }

    @GetMapping("/{agent}/history")
    public Map<String, Object> history(@PathVariable String agent) {
        AuthenticatedUser user = SecurityUtils.requireCurrentUser();
        requireAgent(agent);
        return callAgent("/api/v1/agents/" + agent + "/history", Map.of("userId", user.getId()));
    }

    @PostMapping("/{agent}/reset")
    public Map<String, Object> reset(@PathVariable String agent) {
        AuthenticatedUser user = SecurityUtils.requireCurrentUser();
        requireAgent(agent);
        return callAgent("/api/v1/agents/" + agent + "/reset", Map.of("userId", user.getId()));
    }

    private void requireAgent(String agent) {
        if (!AGENTS.contains(agent)) throw new ApiException(HttpStatus.NOT_FOUND, "Unknown agent: " + agent);
    }

    @SuppressWarnings("unchecked")
    private Map<String, Object> toMap(Object o) {
        return objectMapper.convertValue(o, Map.class);
    }

    /** Grade a Career Mentor skill quiz (answer key stays in the AI service) and save the result for this user. */
    @PostMapping("/career/quiz/{quizId}/grade")
    @Transactional
    @SuppressWarnings("unchecked")
    public Map<String, Object> gradeQuiz(@PathVariable String quizId, @RequestBody Map<String, Object> body) {
        AuthenticatedUser user = SecurityUtils.requireCurrentUser();
        if (!(body.get("answers") instanceof List<?> answers) || answers.isEmpty() || answers.size() > 8
                || !answers.stream().allMatch(a -> a instanceof Number n && n.intValue() >= 0 && n.intValue() <= 3)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Answers must be a list of option numbers (0-3).");
        }
        Map<String, Object> result;
        try {
            result = agentClient.post().uri("/api/v1/agents/career/quiz/{id}/grade", quizId).contentType(MediaType.APPLICATION_JSON)
                    .body(Map.of("userId", user.getId(), "answers", answers)).retrieve().body(Map.class);
        } catch (RestClientResponseException ex) {
            int code = ex.getStatusCode().value();
            throw new ApiException(code == 404 ? HttpStatus.NOT_FOUND : code == 400 ? HttpStatus.BAD_REQUEST : HttpStatus.BAD_GATEWAY,
                    code == 404 ? "Quiz not found." : code == 400 ? "This quiz was already submitted or is incomplete." : "Grading failed.");
        } catch (ResourceAccessException ex) {
            throw new ApiException(HttpStatus.SERVICE_UNAVAILABLE, UNAVAILABLE);
        }
        if (result != null && result.get("score") instanceof Number score && result.get("total") instanceof Number total) {
            SkillAssessment a = new SkillAssessment();
            a.setUserId(user.getId());
            a.setQuizId(quizId);
            a.setSkill(String.valueOf(result.getOrDefault("skill", "Skill")));
            a.setScore(score.intValue());
            a.setTotal(total.intValue());
            a.setLevel(String.valueOf(result.getOrDefault("level", "")));
            skillAssessmentRepository.save(a);
        }
        return result != null ? result : Map.of();
    }

    private static final Set<String> REPORT_TYPES = Set.of("application/pdf", "image/jpeg", "image/png", "image/webp");
    private static final long MAX_REPORT_BYTES = 10L * 1024 * 1024;

    /**
     * Upload a medical report (PDF/photo) for extraction + explanation. The file is streamed to the AI service
     * in memory and never stored. Requires explicit consent from the user.
     */
    @PostMapping(value = "/report/analyze", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @Transactional(readOnly = true)
    public Map<String, Object> analyzeReport(@RequestParam("file") MultipartFile file,
                                             @RequestParam(value = "consent", defaultValue = "false") boolean consent,
                                             @RequestParam(value = "today", required = false) String today) {
        AuthenticatedUser user = SecurityUtils.requireCurrentUser();
        return forwardUpload(user, file, consent, REPORT_TYPES, "/api/v1/agents/report/analyze",
                objectMapper.writeValueAsString(buildReportContext(user.getId(), today)));
    }

    private static final Set<String> RESUME_TYPES = Set.of("application/pdf", "image/jpeg", "image/png", "image/webp", "text/plain",
            "application/vnd.openxmlformats-officedocument.wordprocessingml.document");

    /** Resume (PDF, Word, text or photo) -> career_agent.py pipeline. Read in memory, never stored. */
    @PostMapping(value = "/career/analyze-resume", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public Map<String, Object> analyzeResume(@RequestParam("file") MultipartFile file,
                                             @RequestParam(value = "consent", defaultValue = "false") boolean consent) {
        return forwardUpload(SecurityUtils.requireCurrentUser(), file, consent, RESUME_TYPES, "/api/v1/agents/career/analyze-resume", null);
    }

    private Map<String, Object> forwardUpload(AuthenticatedUser user, MultipartFile file, boolean consent, Set<String> types,
                                              String path, String context) {
        if (!consent) throw new ApiException(HttpStatus.BAD_REQUEST, "Please confirm you understand how your file is used.");
        if (file == null || file.isEmpty()) throw new ApiException(HttpStatus.BAD_REQUEST, "Please choose a file.");
        if (file.getSize() > MAX_REPORT_BYTES) throw new ApiException(HttpStatus.BAD_REQUEST, "File is larger than 10 MB.");
        String ct = file.getContentType() == null ? "" : file.getContentType().toLowerCase();
        if (!types.contains(ct)) throw new ApiException(HttpStatus.BAD_REQUEST, "This file type is not supported.");
        if (!cacheService.allowRateLimit("upload:" + user.getId(), 5, 60)) {
            throw new ApiException(HttpStatus.TOO_MANY_REQUESTS, "Too many uploads. Please wait a minute.");
        }
        byte[] bytes;
        try {
            bytes = file.getBytes();
        } catch (java.io.IOException e) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Could not read the uploaded file.");
        }
        MultiValueMap<String, Object> form = new LinkedMultiValueMap<>();
        form.add("userId", user.getId());
        if (context != null) form.add("context", context);
        String name = file.getOriginalFilename() == null ? "upload" : file.getOriginalFilename().replaceAll("[^A-Za-z0-9._-]", "_");
        org.springframework.http.HttpHeaders partHeaders = new org.springframework.http.HttpHeaders();
        partHeaders.setContentType(MediaType.parseMediaType(ct));
        form.add("file", new org.springframework.http.HttpEntity<>(new ByteArrayResource(bytes) {
            @Override public String getFilename() { return name; }
        }, partHeaders));
        return callAgentMultipart(path, form);
    }

    private Map<String, Object> buildReportContext(String userId, Object today) {
        Map<String, Object> ctx = new LinkedHashMap<>();
        profileRepository.findByUserId(userId).ifPresent(p -> ctx.put("profile", Map.of(
                "lifeSituation", p.getLifeSituation() == null ? "" : p.getLifeSituation())));
        ctx.put("reminders", reminderRepository.findByUserIdOrderByNextDueAtAsc(userId).stream().limit(30).map(this::toMap).toList());
        ctx.put("reports", healthReportRepository.findByUserIdOrderByCreatedAtDesc(userId).stream().limit(5).map(this::toMap).toList());
        // client's local date (so "tomorrow" is right in the user's timezone); fall back to server date
        String t = java.time.LocalDate.now().toString();
        if (today != null) {
            try { t = java.time.LocalDate.parse(today.toString()).toString(); } catch (Exception ignored) { /* keep server date */ }
        }
        ctx.put("today", t);
        ctx.put("careHospital", careHospitalContext(userId, t));
        ctx.put("medications", wellnessContext.medications(userId, t));
        ctx.put("hydration", wellnessContext.hydration(userId, t));
        return ctx;
    }

    @org.springframework.beans.factory.annotation.Autowired
    private com.careerbridge.wellness.WellnessContextService wellnessContext;
    @org.springframework.beans.factory.annotation.Autowired
    private com.careerbridge.learning.RecommendationService recommendationService;
    @org.springframework.beans.factory.annotation.Autowired
    private com.careerbridge.healthcare.MaternalPatientRepository maternalPatientRepository;
    @org.springframework.beans.factory.annotation.Autowired
    private com.careerbridge.healthcare.HospitalAppointmentService hospitalAppointmentService;

    /** Her hospital and real free slots for the next 7 days, so the assistant can only suggest bookable times. */
    private Map<String, Object> careHospitalContext(String userId, String today) {
        Map<String, Object> out = new LinkedHashMap<>();
        var patient = maternalPatientRepository.findByUserId(userId).orElse(null);
        String status = patient == null || patient.getHospitalRegistrationStatus() == null ? "UNREGISTERED" : patient.getHospitalRegistrationStatus();
        out.put("registrationStatus", status);
        if (patient == null || patient.getAssignedHospitalId() == null || !"APPROVED".equalsIgnoreCase(status)) return out;
        out.put("hospitalId", patient.getAssignedHospitalId());
        out.put("hospitalName", patient.getAssignedHospitalName());
        out.put("doctorName", patient.getAssignedDoctorName());
        List<Map<String, Object>> days = new java.util.ArrayList<>();
        java.time.LocalDate start = java.time.LocalDate.parse(today);
        for (int i = 0; i < 7; i++) {
            String d = start.plusDays(i).toString();
            try {
                var res = hospitalAppointmentService.getSlotAvailability(patient.getAssignedHospitalId(), d, null, userId);
                List<String> free = res.slots() == null ? List.of() : res.slots().stream()
                        .filter(com.careerbridge.healthcare.AppointmentDtos.SlotDto::available)
                        .map(com.careerbridge.healthcare.AppointmentDtos.SlotDto::time).limit(12).toList();
                if (!free.isEmpty()) days.add(Map.of("date", d, "freeTimes", free));
            } catch (Exception ex) {
                log.debug("Slots unavailable for {} on {}: {}", patient.getAssignedHospitalId(), d, ex.getMessage());
            }
        }
        out.put("freeSlots", days);
        return out;
    }

    @SuppressWarnings("unchecked")
    private Map<String, Object> callAgentMultipart(String path, MultiValueMap<String, Object> form) {
        try {
            Map<String, Object> resp = agentClient.post().uri(path).contentType(MediaType.MULTIPART_FORM_DATA)
                    .body(form).retrieve().body(Map.class);
            return resp != null ? resp : Map.of();
        } catch (RestClientResponseException ex) {
            String detail = "Report analysis failed";
            try {
                Object d = objectMapper.readValue(ex.getResponseBodyAsString(), Map.class).get("detail");
                if (d != null) detail = d.toString();
            } catch (Exception ignored) { /* keep generic */ }
            int code = ex.getStatusCode().value();
            HttpStatus status = code == 422 ? HttpStatus.UNPROCESSABLE_ENTITY
                    : code == 503 ? HttpStatus.SERVICE_UNAVAILABLE : HttpStatus.BAD_GATEWAY;
            log.warn("Upload analysis failed: {} {}", code, detail);
            throw new ApiException(status, userMessage(code, detail));
        } catch (ResourceAccessException ex) {
            throw new ApiException(HttpStatus.SERVICE_UNAVAILABLE, UNAVAILABLE);
        }
    }

    private Map<String, Object> buildCareerContext(String userId, Object today) {
        Map<String, Object> ctx = new LinkedHashMap<>();
        String t = java.time.LocalDate.now().toString();
        if (today != null) {
            try { t = java.time.LocalDate.parse(today.toString()).toString(); } catch (Exception ignored) { /* server date */ }
        }
        ctx.put("today", t);
        ctx.put("resources", learningResourceRepository.findAllByOrderByCreatedAtDesc().stream().limit(40).map(this::toMap).toList());
        ctx.put("assessments", skillAssessmentRepository.findTop20ByUserIdOrderByCreatedAtDesc(userId).stream().map(this::toMap).toList());
        profileRepository.findByUserId(userId).ifPresent(p -> ctx.put("profile", toMap(p)));
        ctx.put("passport", passportRepository.findByUserIdOrderBySortOrderAscCreatedAtDesc(userId).stream().map(this::toMap).toList());
        ctx.put("recommendations", Map.of(
                "courses", recommendationService.recommendCourses(userId, 5),
                "resources", recommendationService.recommendResources(userId, 6)));

        List<Job> active = jobRepository.findByStatusOrderByCreatedAtDesc("ACTIVE");
        Map<String, Job> jobById = new HashMap<>();
        jobRepository.findAllById(applicationRepository.findByUserIdOrderByAppliedAtDesc(userId).stream()
                .map(JobApplication::getJobId).toList()).forEach(j -> jobById.put(j.getId(), j));
        ctx.put("applications", applicationRepository.findByUserIdOrderByAppliedAtDesc(userId).stream().map(a -> {
            Map<String, Object> m = toMap(a);
            Job j = jobById.get(a.getJobId());
            if (j != null) { m.put("jobTitle", j.getTitle()); m.put("companyName", j.getCompanyName()); }
            return m;
        }).toList());

        Map<String, String> courseTitles = new HashMap<>();
        List<Course> courses = courseRepository.findAllByOrderByCreatedAtDesc();
        courses.forEach(c -> courseTitles.put(c.getId(), c.getTitle()));
        ctx.put("enrollments", learningProgressRepository.findByUserId(userId).stream().map(lp -> {
            Map<String, Object> m = toMap(lp);
            m.put("courseTitle", courseTitles.get(lp.getCourseId()));
            return m;
        }).toList());

        ctx.put("jobs", active.stream().limit(MAX_JOBS).map(j -> {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("id", j.getId());
            m.put("title", j.getTitle());
            m.put("companyName", j.getCompanyName());
            String d = j.getDescription() == null ? "" : j.getDescription();
            m.put("description", d.length() > 400 ? d.substring(0, 400) : d);
            m.put("requiredSkills", j.getRequiredSkills());
            m.put("workMode", j.getWorkMode());
            m.put("location", j.getLocation());
            m.put("isReturnship", j.getIsReturnship());
            m.put("minExperienceYears", j.getMinExperienceYears());
            return m;
        }).toList());
        ctx.put("courses", courses.stream().map(c -> {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("id", c.getId());
            m.put("title", c.getTitle());
            m.put("description", c.getDescription());
            m.put("category", c.getCategory());
            m.put("difficulty", c.getDifficulty());
            m.put("duration", c.getDuration());
            m.put("provider", c.getProvider());
            m.put("tags", c.getTags());
            m.put("targetRoles", c.getTargetRoles());
            return m;
        }).toList());
        return ctx;
    }

    @SuppressWarnings("unchecked")
    private Map<String, Object> callAgent(String path, Object payload) {
        try {
            Map<String, Object> resp = agentClient.post().uri(path).contentType(MediaType.APPLICATION_JSON)
                    .body(payload).retrieve().body(Map.class);
            return resp != null ? resp : Map.of();
        } catch (RestClientResponseException ex) {
            String detail = "AI agent error";
            try {
                Object d = objectMapper.readValue(ex.getResponseBodyAsString(), Map.class).get("detail");
                if (d != null) detail = d.toString();
            } catch (Exception ignored) { /* keep generic message */ }
            HttpStatus status = ex.getStatusCode().value() == 503 ? HttpStatus.SERVICE_UNAVAILABLE : HttpStatus.BAD_GATEWAY;
            log.warn("Agent call {} failed: {} {}", path, ex.getStatusCode(), detail);
            throw new ApiException(status, userMessage(ex.getStatusCode().value(), detail));
        } catch (ResourceAccessException ex) {
            log.warn("Agent service unreachable: {}", ex.getMessage());
            throw new ApiException(HttpStatus.SERVICE_UNAVAILABLE,
                    UNAVAILABLE);
        }
    }
}
