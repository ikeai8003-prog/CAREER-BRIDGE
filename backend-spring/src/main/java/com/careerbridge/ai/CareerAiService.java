package com.careerbridge.ai;

import com.careerbridge.admin.AuditService;
import com.careerbridge.common.JsonUtils;
import com.careerbridge.common.ResponseMapper;
import com.careerbridge.config.ApiException;
import com.careerbridge.config.AppProperties;
import com.careerbridge.infrastructure.ObjectStorageService;
import com.careerbridge.learning.Course;
import com.careerbridge.learning.CourseRepository;
import com.careerbridge.learning.LearningResource;
import com.careerbridge.learning.LearningResourceRepository;
import com.careerbridge.profiles.PassportRepository;
import com.careerbridge.profiles.Profile;
import com.careerbridge.profiles.ProfileRepository;
import com.careerbridge.resumes.ResumeDocument;
import com.careerbridge.resumes.ResumeDocumentRepository;
import com.careerbridge.security.AuthenticatedUser;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.ByteArrayResource;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.util.MultiValueMap;
import org.springframework.web.client.ResourceAccessException;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientResponseException;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.net.SocketTimeoutException;
import java.net.http.HttpTimeoutException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.time.Duration;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;

@Service
public class CareerAiService {

    private static final Logger log = LoggerFactory.getLogger(CareerAiService.class);

    private static final Set<String> CANDIDATE_ROLES = Set.of("USER", "RETURNER");
    private static final Set<String> ALLOWED_ANALYSIS_EXTENSIONS = Set.of(
            ".pdf", ".docx", ".txt", ".png", ".jpg", ".jpeg"
    );
    private static final int MAX_COACH_MESSAGE_CHARS = 2000;
    private static final int MAX_COACH_HISTORY_TURNS = 10;
    private static final int MAX_COACH_HISTORY_ITEM_CHARS = 1500;

    private final CareerAiReportRepository reportRepository;
    private final ResumeDocumentRepository resumeDocumentRepository;
    private final ProfileRepository profileRepository;
    private final PassportRepository passportRepository;
    private final ObjectStorageService objectStorageService;
    private final AuditService auditService;
    private final AppProperties appProperties;
    private final JsonUtils jsonUtils;
    private volatile int careerTimeoutMs;
    private volatile RestClient careerAiRestClient;

    @Autowired(required = false)
    private CareerInterviewSessionRepository interviewSessionRepository;

    @Autowired(required = false)
    private CourseRepository courseRepository;

    @Autowired(required = false)
    private LearningResourceRepository learningResourceRepository;

    @Autowired
    public CareerAiService(
            CareerAiReportRepository reportRepository,
            ResumeDocumentRepository resumeDocumentRepository,
            ProfileRepository profileRepository,
            PassportRepository passportRepository,
            ObjectStorageService objectStorageService,
            AuditService auditService,
            AppProperties appProperties,
            JsonUtils jsonUtils,
            @Value("${careerbridge.ai.career-timeout-ms:60000}") int careerTimeoutMs
    ) {
        this.reportRepository = reportRepository;
        this.resumeDocumentRepository = resumeDocumentRepository;
        this.profileRepository = profileRepository;
        this.passportRepository = passportRepository;
        this.objectStorageService = objectStorageService;
        this.auditService = auditService;
        this.appProperties = appProperties;
        this.jsonUtils = jsonUtils;
        this.careerTimeoutMs = Math.max(200, careerTimeoutMs);
        this.careerAiRestClient = buildRestClient(
                appProperties.getAi().getServiceUrl(),
                appProperties.getAi().getInternalKey(),
                this.careerTimeoutMs
        );
    }

    /** Builds a RestClient.Builder matching production gateway defaults so tests can bind MockRestServiceServer. */
    public RestClient.Builder createGatewayClientBuilder(String baseUrl, String internalKey, int readTimeoutMs) {
        SimpleClientHttpRequestFactory factory = new SimpleClientHttpRequestFactory();
        int connectMs = Math.min(Math.max(150, readTimeoutMs), 10000);
        factory.setConnectTimeout(Duration.ofMillis(connectMs));
        factory.setReadTimeout(Duration.ofMillis(Math.max(150, readTimeoutMs)));

        RestClient.Builder builder = RestClient.builder()
                .baseUrl(baseUrl)
                .requestFactory(factory);
        if (internalKey != null && !internalKey.isBlank()) {
            builder.defaultHeader("X-Internal-Service-Key", internalKey.trim());
        }
        return builder;
    }

    public void setCareerAiRestClient(RestClient careerAiRestClient) {
        this.careerAiRestClient = careerAiRestClient;
    }

    /** Rebuilds internal RestClient cleanly; useful for tests targeting custom endpoints. */
    public void configureGatewayClient(String baseUrl, String internalKey, int timeoutMs) {
        this.careerTimeoutMs = Math.max(150, timeoutMs);
        this.careerAiRestClient = buildRestClient(baseUrl, internalKey, this.careerTimeoutMs);
    }

    public void resetGatewayClient() {
        this.careerAiRestClient = buildRestClient(
                appProperties.getAi().getServiceUrl(),
                appProperties.getAi().getInternalKey(),
                this.careerTimeoutMs
        );
    }

    private RestClient buildRestClient(String baseUrl, String internalKey, int readTimeoutMs) {
        return createGatewayClientBuilder(baseUrl, internalKey, readTimeoutMs).build();
    }

    public void requireCandidateRole(AuthenticatedUser user) {
        if (user == null) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "Authentication required.");
        }
        String role = user.getRole() == null ? "" : user.getRole().trim().toUpperCase(Locale.ROOT);
        if (!CANDIDATE_ROLES.contains(role)) {
            throw new ApiException(
                    HttpStatus.FORBIDDEN,
                    "Only candidate accounts may access AI career reports and coaching."
            );
        }
    }

    @Transactional
    public Map<String, Object> analyzeUploadedResume(
            AuthenticatedUser current,
            MultipartFile file,
            String targetRole,
            String lifeSituation,
            String breakReason
    ) {
        requireCandidateRole(current);
        requireAiEnabled();

        if (file == null || file.isEmpty()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Uploaded resume file is empty.");
        }
        String originalName = (file.getOriginalFilename() != null && !file.getOriginalFilename().isBlank())
                ? file.getOriginalFilename().trim()
                : "resume.pdf";
        String ext = extractExtension(originalName);
        if (!ALLOWED_ANALYSIS_EXTENSIONS.contains(ext)) {
            throw new ApiException(
                    HttpStatus.UNSUPPORTED_MEDIA_TYPE,
                    "Unsupported resume format. Allowed formats: PDF, DOCX, TXT, PNG, JPG, JPEG.",
                    Map.of("errorCode", "UNSUPPORTED_FILE_FORMAT")
            );
        }

        long maxBytes = Math.max(1024L * 1024L, appProperties.getStorage().getMaxJobDocumentBytes());
        if (file.getSize() > maxBytes) {
            throw new ApiException(
                    HttpStatus.BAD_REQUEST,
                    "Resume file exceeds maximum allowed upload limit."
            );
        }

        byte[] contentBytes;
        try {
            contentBytes = file.getBytes();
        } catch (IOException e) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Unable to read uploaded resume bytes.");
        }
        if (contentBytes.length == 0) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Uploaded resume file is empty.");
        }

        Profile profile = profileRepository.findByUserId(current.getId()).orElse(null);
        String effectiveTargetRole = firstNonBlank(targetRole, profile != null ? profile.getTargetRole() : null, "");
        String effectiveSituation = firstNonBlank(lifeSituation, profile != null ? profile.getLifeSituation() : null, "");
        String effectiveBreakReason = firstNonBlank(breakReason, profile != null ? profile.getBreakReason() : null, "");
        String contentType = file.getContentType() != null ? file.getContentType() : "application/octet-stream";

        // Validate AI analysis end-to-end before creating DB rows or storing permanent files.
        Map<String, Object> aiReport = invokeFastApiAnalyze(
                contentBytes,
                originalName,
                contentType,
                effectiveTargetRole,
                effectiveSituation,
                effectiveBreakReason
        );
        validateCompletedReportStructure(aiReport);

        ObjectStorageService.StoredObject stored = objectStorageService.store(file, originalName, ext);
        registerRollbackFileCleanup(stored.storageKey());

        resumeDocumentRepository.findByUserIdOrderByCreatedAtDesc(current.getId()).forEach(existing -> {
            if (Boolean.TRUE.equals(existing.getIsPrimary())) {
                existing.setIsPrimary(false);
                resumeDocumentRepository.save(existing);
            }
        });

        ResumeDocument doc = new ResumeDocument();
        doc.setUserId(current.getId());
        doc.setFileName(originalName);
        doc.setStorageKey(stored.storageKey());
        doc.setPublicUrl(stored.publicUrl());
        doc.setStorageProvider(stored.provider());
        doc.setMimeType(contentType);
        doc.setFileSize((long) contentBytes.length);
        doc.setParsingStatus("COMPLETED");
        populateDocumentMetadataFromReport(doc, aiReport);
        doc.setIsPrimary(true);
        doc = resumeDocumentRepository.save(doc);

        CareerAiReport savedReport = persistValidatedReport(current.getId(), doc.getId(), aiReport);
        auditService.log(
                current.getId(),
                "CAREER_AI_REPORT_GENERATED",
                "Generated LangGraph + Groq career analysis report " + savedReport.getId()
        );

        Map<String, Object> out = new LinkedHashMap<>(toReportResponse(savedReport, aiReport));
        out.put("document", doc);
        return out;
    }

    @Transactional
    public Map<String, Object> analyzeExistingResume(
            AuthenticatedUser current,
            String resumeDocumentId,
            Map<String, Object> body
    ) {
        requireCandidateRole(current);
        requireAiEnabled();

        ResumeDocument doc = resumeDocumentRepository.findById(resumeDocumentId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Resume document not found."));
        if (!current.getId().equals(doc.getUserId())) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Not authorized to analyze this resume document.");
        }

        String ext = extractExtension(doc.getFileName() == null ? "" : doc.getFileName());
        if (!ALLOWED_ANALYSIS_EXTENSIONS.contains(ext)) {
            throw new ApiException(
                    HttpStatus.UNSUPPORTED_MEDIA_TYPE,
                    "Unsupported resume format for AI career analysis. Allowed: PDF, DOCX, TXT, PNG, JPG, JPEG.",
                    Map.of("errorCode", "UNSUPPORTED_FILE_FORMAT")
            );
        }

        Path uploadRoot = Paths.get(appProperties.getStorage().getUploadDir()).toAbsolutePath().normalize();
        Path filePath = uploadRoot.resolve(doc.getStorageKey()).normalize();
        if (!filePath.startsWith(uploadRoot) || !Files.exists(filePath) || Files.isDirectory(filePath)) {
            throw new ApiException(HttpStatus.NOT_FOUND, "Stored resume file could not be located.");
        }

        byte[] contentBytes;
        try {
            contentBytes = Files.readAllBytes(filePath);
        } catch (IOException e) {
            throw new ApiException(HttpStatus.INTERNAL_SERVER_ERROR, "Unable to read stored resume file.");
        }

        Profile profile = profileRepository.findByUserId(current.getId()).orElse(null);
        Map<String, Object> req = body == null ? Map.of() : body;
        String targetRole = firstNonBlank(asString(req.get("targetRole")), profile != null ? profile.getTargetRole() : null, "");
        String lifeSituation = firstNonBlank(asString(req.get("lifeSituation")), profile != null ? profile.getLifeSituation() : null, "");
        String breakReason = firstNonBlank(asString(req.get("breakReason")), profile != null ? profile.getBreakReason() : null, "");

        Map<String, Object> aiReport = invokeFastApiAnalyze(
                contentBytes,
                doc.getFileName(),
                doc.getMimeType() != null ? doc.getMimeType() : "application/octet-stream",
                targetRole,
                lifeSituation,
                breakReason
        );
        validateCompletedReportStructure(aiReport);

        doc.setParsingStatus("COMPLETED");
        populateDocumentMetadataFromReport(doc, aiReport);
        resumeDocumentRepository.save(doc);

        CareerAiReport savedReport = persistValidatedReport(current.getId(), doc.getId(), aiReport);
        auditService.log(
                current.getId(),
                "CAREER_AI_REPORT_GENERATED",
                "Generated LangGraph + Groq career analysis report " + savedReport.getId()
        );
        return toReportResponse(savedReport, aiReport);
    }

    @Transactional(readOnly = true)
    public Map<String, Object> getLatestReport(AuthenticatedUser current) {
        requireCandidateRole(current);
        return reportRepository.findFirstByUserIdAndStatusOrderByCreatedAtDesc(current.getId(), "COMPLETED")
                .map(report -> {
                    Map<String, Object> out = new LinkedHashMap<>(toReportResponse(report, jsonUtils.parseMap(report.getReportJson())));
                    out.put("hasReport", true);
                    return out;
                })
                .orElseGet(() -> {
                    Map<String, Object> empty = new LinkedHashMap<>();
                    empty.put("hasReport", false);
                    empty.put("report", null);
                    return empty;
                });
    }

    @Transactional(readOnly = true)
    public Map<String, Object> getReportById(AuthenticatedUser current, String reportId) {
        CareerAiReport report = requireOwnedCandidateReport(current, reportId);
        return toReportResponse(report, jsonUtils.parseMap(report.getReportJson()));
    }

    @Transactional
    public Map<String, Object> deleteReport(AuthenticatedUser current, String reportId) {
        CareerAiReport report = requireOwnedCandidateReport(current, reportId);
        reportRepository.delete(report);
        reportRepository.flush();
        auditService.log(current.getId(), "CAREER_AI_REPORT_DELETED", "Deleted career AI report " + reportId);
        return Map.of("message", "Career AI report deleted.", "reportId", reportId);
    }

    @Transactional
    public Map<String, Object> applySelectedSkills(
            AuthenticatedUser current,
            String reportId,
            List<String> requestedSkills
    ) {
        CareerAiReport report = requireOwnedCandidateReport(current, reportId);
        if (requestedSkills == null || requestedSkills.isEmpty()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Please select at least one skill to apply.");
        }

        Map<String, Object> parsedReport = jsonUtils.parseMap(report.getReportJson());
        Map<String, String> allowedReportSkillsByLower = extractAllowedReportSkills(parsedReport);
        if (allowedReportSkillsByLower.isEmpty()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "This career report contains no validated skills to apply.");
        }

        List<String> validatedSelection = new ArrayList<>();
        Map<String, String> seenSelection = new LinkedHashMap<>();
        for (String rawSkill : requestedSkills) {
            if (rawSkill == null || rawSkill.isBlank()) {
                continue;
            }
            String key = rawSkill.trim().toLowerCase(Locale.ROOT);
            String canonical = allowedReportSkillsByLower.get(key);
            if (canonical == null) {
                throw new ApiException(
                        HttpStatus.BAD_REQUEST,
                        "Selected skill '" + rawSkill.trim() + "' is not backed by this career AI report."
                );
            }
            seenSelection.putIfAbsent(key, canonical);
        }
        if (seenSelection.isEmpty()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Please select at least one valid skill to apply.");
        }
        validatedSelection.addAll(seenSelection.values());

        Profile profile = profileRepository.findByUserId(current.getId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Candidate profile not found."));

        Map<String, String> mergedSkills = new LinkedHashMap<>();
        if (profile.getSkills() != null && !profile.getSkills().isBlank()) {
            for (String existingSkill : profile.getSkills().split(",")) {
                String trimmed = existingSkill.trim();
                if (!trimmed.isEmpty()) {
                    mergedSkills.putIfAbsent(trimmed.toLowerCase(Locale.ROOT), trimmed);
                }
            }
        }

        List<String> newlyAdded = new ArrayList<>();
        for (String skill : validatedSelection) {
            String key = skill.toLowerCase(Locale.ROOT);
            if (!mergedSkills.containsKey(key)) {
                mergedSkills.put(key, skill);
                newlyAdded.add(skill);
            }
        }

        profile.setSkills(String.join(", ", mergedSkills.values()));
        long passportCount = passportRepository.countByUserId(current.getId());
        profile.setReadinessScore(ResponseMapper.computeReadinessScore(profile, passportCount));
        profileRepository.save(profile);

        auditService.log(
                current.getId(),
                "AI_REPORT_SKILLS_APPLIED",
                "Applied " + newlyAdded.size() + " report-backed skills from report " + reportId
        );

        Map<String, Object> response = new LinkedHashMap<>();
        response.put("message", newlyAdded.isEmpty()
                ? "All selected skills are already present on your profile."
                : "Applied " + newlyAdded.size() + " skill(s) to your profile.");
        response.put("reportId", reportId);
        response.put("addedSkills", newlyAdded);
        response.put("profile", ResponseMapper.profileMap(profile));
        return response;
    }

    @Transactional(readOnly = true)
    public Map<String, Object> coachAdvice(AuthenticatedUser current, Map<String, Object> body) {
        requireCandidateRole(current);
        requireAiEnabled();

        Map<String, Object> req = body == null ? Map.of() : body;
        String message = asString(req.get("message"));
        if (message == null || message.isBlank()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Message is required.");
        }
        String trimmedMessage = message.trim();
        if (trimmedMessage.length() > MAX_COACH_MESSAGE_CHARS) {
            throw new ApiException(
                    HttpStatus.BAD_REQUEST,
                    "Message exceeds maximum allowed length (" + MAX_COACH_MESSAGE_CHARS + " characters)."
            );
        }

        List<Map<String, String>> sanitizedHistory = sanitizeHistory(req.get("history"));
        Profile profile = profileRepository.findByUserId(current.getId()).orElse(null);
        Map<String, Object> latestReport = reportRepository
                .findFirstByUserIdAndStatusOrderByCreatedAtDesc(current.getId(), "COMPLETED")
                .map(r -> jsonUtils.parseMap(r.getReportJson()))
                .orElse(null);

        // Derive authoritative user context strictly from server-side DB records.
        Map<String, Object> forwardPayload = new LinkedHashMap<>();
        forwardPayload.put("message", trimmedMessage);
        forwardPayload.put("history", sanitizedHistory);
        forwardPayload.put("targetRole", firstNonBlank(profile != null ? profile.getTargetRole() : null, "Technology / Business Specialist"));
        forwardPayload.put("lifeSituation", firstNonBlank(profile != null ? profile.getLifeSituation() : null, "CAREER_BREAK_RETURN"));
        forwardPayload.put("breakDuration", firstNonBlank(profile != null ? profile.getBreakDuration() : null, ""));
        forwardPayload.put("skills", firstNonBlank(profile != null ? profile.getSkills() : null, ""));
        if (latestReport != null && !latestReport.isEmpty()) {
            forwardPayload.put("careerReportContext", latestReport);
        }

        Map<String, Object> response = postFastApiJson("/internal/career-ai/coach/advice", forwardPayload);
        if (response == null || isBlank(asString(response.get("response")))) {
            throw new ApiException(
                    HttpStatus.BAD_GATEWAY,
                    "AI Career Coach returned an incomplete response.",
                    Map.of("errorCode", "AI_INVALID_RESPONSE")
            );
        }
        return response;
    }

    @Transactional(readOnly = true)
    public Map<String, Object> coachInterviewPrep(AuthenticatedUser current, Map<String, Object> body) {
        requireCandidateRole(current);
        requireAiEnabled();

        Map<String, Object> req = body == null ? Map.of() : body;
        Profile profile = profileRepository.findByUserId(current.getId()).orElse(null);
        Map<String, Object> latestReport = reportRepository
                .findFirstByUserIdAndStatusOrderByCreatedAtDesc(current.getId(), "COMPLETED")
                .map(r -> jsonUtils.parseMap(r.getReportJson()))
                .orElse(null);

        Map<String, Object> forwardPayload = new LinkedHashMap<>();
        forwardPayload.put("targetRole", firstNonBlank(
                asString(req.get("targetRole")),
                profile != null ? profile.getTargetRole() : null,
                "Software & Product Specialist"
        ));
        forwardPayload.put("breakDuration", firstNonBlank(
                asString(req.get("breakDuration")),
                profile != null ? profile.getBreakDuration() : null,
                "career break"
        ));
        forwardPayload.put("breakReason", firstNonBlank(
                asString(req.get("breakReason")),
                profile != null ? profile.getBreakReason() : null,
                ""
        ));
        forwardPayload.put("skills", firstNonBlank(
                profile != null ? profile.getSkills() : null,
                asString(req.get("skills")),
                ""
        ));
        if (latestReport != null && !latestReport.isEmpty()) {
            forwardPayload.put("careerReportContext", latestReport);
        }

        Map<String, Object> response = postFastApiJson("/internal/career-ai/coach/interview-prep", forwardPayload);
        if (response == null || !(response.get("questions") instanceof List<?> questions) || questions.isEmpty()) {
            throw new ApiException(
                    HttpStatus.BAD_GATEWAY,
                    "AI Interview Coach returned an incomplete response.",
                    Map.of("errorCode", "AI_INVALID_RESPONSE")
            );
        }
        return response;
    }

    // -----------------------------------------------------------------------
    // Dynamic Skill Gap Analysis & Adaptive Mock Interview Simulator (Module 4.4-4.6)
    // -----------------------------------------------------------------------

    @SuppressWarnings("unchecked")
    @Transactional(readOnly = true)
    public Map<String, Object> dynamicSkillGap(AuthenticatedUser current, Map<String, Object> body) {
        requireCandidateRole(current);
        Map<String, Object> req = body == null ? Map.of() : body;
        Profile profile = profileRepository.findByUserId(current.getId()).orElse(null);

        String targetRole = firstNonBlank(
                asString(req.get("targetRole")),
                profile != null ? profile.getTargetRole() : null
        );
        if (isBlank(targetRole)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Target role is required for Skill Gap Analysis.");
        }

        String currentSkills = firstNonBlank(
                asString(req.get("currentSkills")),
                asString(req.get("skills")),
                profile != null ? profile.getSkills() : null,
                ""
        );

        Map<String, Object> result;
        if (appProperties.getAi().isEnabled()) {
            Map<String, Object> latestReport = reportRepository
                    .findFirstByUserIdAndStatusOrderByCreatedAtDesc(current.getId(), "COMPLETED")
                    .map(r -> jsonUtils.parseMap(r.getReportJson()))
                    .orElse(null);

            Map<String, Object> forwardPayload = new LinkedHashMap<>();
            forwardPayload.put("targetRole", targetRole);
            forwardPayload.put("currentSkills", currentSkills);
            if (req.get("assessmentResponses") instanceof List<?> responses) {
                forwardPayload.put("assessmentResponses", responses);
            }
            if (latestReport != null && !latestReport.isEmpty()) {
                forwardPayload.put("careerReportContext", latestReport);
            }

            result = postFastApiJson("/internal/career-ai/skill-gap", forwardPayload);
            if (result == null || !(result.get("benchmarkSkills") instanceof List<?>)) {
                throw new ApiException(HttpStatus.BAD_GATEWAY, "AI Skill Gap service returned an incomplete response.");
            }
            result = new LinkedHashMap<>(result);
        } else {
            result = buildDeterministicDynamicSkillGap(targetRole, currentSkills, req.get("assessmentResponses"));
        }

        enrichRecommendationsWithDbCourses(result);
        return result;
    }

    @Transactional
    public Map<String, Object> startInterviewSession(AuthenticatedUser current, Map<String, Object> body) {
        requireCandidateRole(current);
        if (interviewSessionRepository == null) {
            throw new ApiException(HttpStatus.SERVICE_UNAVAILABLE, "Interview session repository unavailable.");
        }
        Map<String, Object> req = body == null ? Map.of() : body;
        Profile profile = profileRepository.findByUserId(current.getId()).orElse(null);
        String targetRole = firstNonBlank(
                asString(req.get("targetRole")),
                profile != null ? profile.getTargetRole() : null,
                "Professional Returner Role"
        );
        int maxQ = 5;
        if (req.get("maxQuestions") instanceof Number n) {
            maxQ = Math.max(2, Math.min(8, n.intValue()));
        }

        Map<String, Object> turn = generateNextInterviewTurn(current, profile, targetRole, 1, maxQ, List.of());

        List<Map<String, Object>> transcript = new ArrayList<>();
        Map<String, Object> firstEntry = new LinkedHashMap<>(turn);
        firstEntry.put("answer", null);
        transcript.add(firstEntry);

        CareerInterviewSession session = new CareerInterviewSession();
        session.setUserId(current.getId());
        session.setTargetRole(targetRole);
        session.setStatus("IN_PROGRESS");
        session.setCurrentQuestionIndex(1);
        session.setMaxQuestions(maxQ);
        session.setTranscriptJson(jsonUtils.toJson(transcript));
        session.setShareWithHrConsent(false);
        interviewSessionRepository.save(session);

        auditService.log(current.getId(), "MOCK_INTERVIEW_STARTED", "Started adaptive mock interview " + session.getId() + " for " + targetRole);

        Map<String, Object> out = new LinkedHashMap<>();
        out.put("session", toInterviewSessionDto(session));
        out.put("currentQuestion", turn);
        out.put("completed", false);
        return out;
    }

    @Transactional
    public Map<String, Object> submitInterviewAnswer(AuthenticatedUser current, String sessionId, Map<String, Object> body) {
        CareerInterviewSession session = requireOwnedInterviewSession(current, sessionId);
        if ("COMPLETED".equalsIgnoreCase(session.getStatus())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "This mock interview session is already completed.");
        }
        String answer = body != null ? asString(body.get("answer")) : null;
        if (isBlank(answer)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Please enter an interview answer before continuing.");
        }
        String trimmedAnswer = answer.trim();
        boolean finishEarly = body != null && Boolean.TRUE.equals(body.get("finishNow"));

        List<Map<String, Object>> transcript = parseTranscriptList(session.getTranscriptJson());
        if (transcript.isEmpty()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "No active question found for this interview session.");
        }

        Map<String, Object> currentTurn = transcript.get(transcript.size() - 1);
        currentTurn.put("answer", trimmedAnswer);

        int answeredCount = transcript.size();
        if (answeredCount >= session.getMaxQuestions() || finishEarly) {
            Profile profile = profileRepository.findByUserId(current.getId()).orElse(null);
            Map<String, Object> evaluation = evaluateCompletedInterview(current, profile, session.getTargetRole(), transcript);
            session.setTranscriptJson(jsonUtils.toJson(transcript));
            session.setEvaluationJson(jsonUtils.toJson(evaluation));
            session.setOverallScore(evaluation.get("overallScore") instanceof Number n ? n.intValue() : 60);
            session.setStatus("COMPLETED");
            interviewSessionRepository.save(session);

            auditService.log(current.getId(), "MOCK_INTERVIEW_COMPLETED", "Completed mock interview " + session.getId() + " score=" + session.getOverallScore());

            Map<String, Object> out = new LinkedHashMap<>();
            out.put("session", toInterviewSessionDto(session));
            out.put("completed", true);
            out.put("evaluation", evaluation);
            return out;
        }

        int nextNumber = answeredCount + 1;
        Profile profile = profileRepository.findByUserId(current.getId()).orElse(null);
        Map<String, Object> nextTurn = generateNextInterviewTurn(
                current,
                profile,
                session.getTargetRole(),
                nextNumber,
                session.getMaxQuestions(),
                transcript
        );
        Map<String, Object> nextEntry = new LinkedHashMap<>(nextTurn);
        nextEntry.put("answer", null);
        transcript.add(nextEntry);

        session.setCurrentQuestionIndex(nextNumber);
        session.setTranscriptJson(jsonUtils.toJson(transcript));
        interviewSessionRepository.save(session);

        Map<String, Object> out = new LinkedHashMap<>();
        out.put("session", toInterviewSessionDto(session));
        out.put("currentQuestion", nextTurn);
        out.put("completed", false);
        return out;
    }

    @Transactional(readOnly = true)
    public Map<String, Object> getMyInterviewSessions(AuthenticatedUser current) {
        requireCandidateRole(current);
        if (interviewSessionRepository == null) {
            return Map.of("sessions", List.of());
        }
        List<Map<String, Object>> sessions = interviewSessionRepository.findByUserIdOrderByCreatedAtDesc(current.getId())
                .stream()
                .map(this::toInterviewSessionDto)
                .toList();
        return Map.of("sessions", sessions);
    }

    @Transactional
    public Map<String, Object> updateInterviewConsent(AuthenticatedUser current, String sessionId, boolean shareWithHrConsent) {
        CareerInterviewSession session = requireOwnedInterviewSession(current, sessionId);
        session.setShareWithHrConsent(shareWithHrConsent);
        session.setConsentUpdatedAt(java.time.Instant.now());
        interviewSessionRepository.save(session);
        auditService.log(
                current.getId(),
                "MOCK_INTERVIEW_CONSENT_UPDATED",
                "Updated HR sharing consent=" + shareWithHrConsent + " for interview session " + sessionId
        );
        return Map.of(
                "message", shareWithHrConsent
                        ? "Consent granted. This mock interview evaluation is now visible to employers."
                        : "Consent revoked. This mock interview evaluation is private.",
                "session", toInterviewSessionDto(session)
        );
    }

    private CareerInterviewSession requireOwnedInterviewSession(AuthenticatedUser current, String sessionId) {
        requireCandidateRole(current);
        if (interviewSessionRepository == null) {
            throw new ApiException(HttpStatus.SERVICE_UNAVAILABLE, "Interview session repository unavailable.");
        }
        CareerInterviewSession session = interviewSessionRepository.findById(sessionId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Interview session not found."));
        if (!current.getId().equals(session.getUserId())) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Not authorized to access this interview session.");
        }
        return session;
    }

    private Map<String, Object> toInterviewSessionDto(CareerInterviewSession session) {
        Map<String, Object> dto = new LinkedHashMap<>();
        dto.put("id", session.getId());
        dto.put("userId", session.getUserId());
        dto.put("targetRole", session.getTargetRole());
        dto.put("status", session.getStatus());
        dto.put("currentQuestionIndex", session.getCurrentQuestionIndex());
        dto.put("maxQuestions", session.getMaxQuestions());
        dto.put("overallScore", session.getOverallScore());
        dto.put("shareWithHrConsent", Boolean.TRUE.equals(session.getShareWithHrConsent()));
        dto.put("consentUpdatedAt", session.getConsentUpdatedAt());
        dto.put("transcript", parseTranscriptList(session.getTranscriptJson()));
        dto.put("evaluation", session.getEvaluationJson() != null ? jsonUtils.parseMap(session.getEvaluationJson()) : null);
        dto.put("createdAt", session.getCreatedAt());
        dto.put("updatedAt", session.getUpdatedAt());
        return dto;
    }

    @SuppressWarnings("unchecked")
    private List<Map<String, Object>> parseTranscriptList(String json) {
        if (isBlank(json)) return new ArrayList<>();
        try {
            List<?> raw = jsonUtils.parseList(json);
            List<Map<String, Object>> out = new ArrayList<>();
            for (Object item : raw) {
                if (item instanceof Map<?, ?> map) {
                    out.add(new LinkedHashMap<>((Map<String, Object>) map));
                }
            }
            return out;
        } catch (Exception e) {
            return new ArrayList<>();
        }
    }

    private Map<String, Object> generateNextInterviewTurn(
            AuthenticatedUser current,
            Profile profile,
            String targetRole,
            int questionNumber,
            int maxQuestions,
            List<Map<String, Object>> history
    ) {
        if (appProperties.getAi().isEnabled()) {
            Map<String, Object> latestReport = reportRepository
                    .findFirstByUserIdAndStatusOrderByCreatedAtDesc(current.getId(), "COMPLETED")
                    .map(r -> jsonUtils.parseMap(r.getReportJson()))
                    .orElse(null);

            Map<String, Object> payload = new LinkedHashMap<>();
            payload.put("targetRole", targetRole);
            payload.put("questionNumber", questionNumber);
            payload.put("maxQuestions", maxQuestions);
            payload.put("skills", profile != null && profile.getSkills() != null ? profile.getSkills() : "");
            payload.put("breakDuration", profile != null && profile.getBreakDuration() != null ? profile.getBreakDuration() : "");
            payload.put("breakReason", profile != null && profile.getBreakReason() != null ? profile.getBreakReason() : "");
            payload.put("history", history);
            if (latestReport != null && !latestReport.isEmpty()) {
                payload.put("careerReportContext", latestReport);
            }
            Map<String, Object> resp = postFastApiJson("/internal/career-ai/interview/turn", payload);
            if (resp != null && !isBlank(asString(resp.get("question")))) {
                return new LinkedHashMap<>(resp);
            }
        }

        // Deterministic adaptive turn engine when AI integration is disabled (tests / offline mode)
        String lastAnswer = history.isEmpty() ? "" : firstNonBlank(asString(history.get(history.size() - 1).get("answer")), "");
        String lastQuestion = history.isEmpty() ? "" : firstNonBlank(asString(history.get(history.size() - 1).get("question")), "");
        boolean needsFollowUp = !history.isEmpty() && lastAnswer.trim().length() < 60 && questionNumber <= maxQuestions;

        String qText;
        String qType;
        String focusArea;
        String rationale;
        String tip;

        if (needsFollowUp) {
            qType = "FOLLOW_UP";
            focusArea = "Depth & Impact Follow-Up";
            rationale = "Your previous response was brief; probing for concrete actions and measurable results.";
            tip = "Walk through one specific challenge, what action you personally owned, and the measurable outcome.";
            qText = "Building on \"" + truncateForPrompt(lastQuestion, 70) + "\", can you walk through a concrete example with the exact steps you owned and how you measured success?";
        } else if (questionNumber == 1) {
            qType = "ROLE_BASED";
            focusArea = targetRole + " Core Competence";
            rationale = "Opening question assesses practical day-one fundamentals for " + targetRole + ".";
            tip = "Connect your past domain foundation with current best practices for " + targetRole + ".";
            qText = "As you prepare for a " + targetRole + " role, describe a high-stakes workflow or problem you led previously and which standards you apply today.";
        } else if (questionNumber == 2) {
            qType = "SCENARIO";
            focusArea = "Problem Solving & Trade-offs";
            rationale = "Scenario question tests decision-making under constraints relevant to " + targetRole + ".";
            tip = "Explain trade-offs, stakeholder alignment, and risk mitigation clearly.";
            qText = "Imagine stepping into a " + targetRole + " team mid-quarter with competing deadlines and ambiguous requirements. How would you prioritize your first two weeks?";
        } else if (questionNumber == maxQuestions) {
            qType = "CAREER_GAP";
            focusArea = "Career Comeback Framing";
            rationale = "Final turn checks confident framing of your career break and readiness.";
            tip = "Keep the break explanation concise (1-2 sentences) and pivot to current readiness and value.";
            qText = "How has your perspective or preparation during your career break strengthened how you will contribute in a " + targetRole + " position?";
        } else {
            qType = "BEHAVIORAL";
            focusArea = "Collaboration & Delivery";
            rationale = "Assesses cross-functional communication and accountability.";
            tip = "Use Situation, Task, Action, and quantifiable Result (STAR).";
            qText = "Tell me about a time you disagreed with a teammate or stakeholder on quality or approach for a " + targetRole + " deliverable. How did you resolve it?";
        }

        Map<String, Object> turn = new LinkedHashMap<>();
        turn.put("questionNumber", questionNumber);
        turn.put("maxQuestions", maxQuestions);
        turn.put("question", qText);
        turn.put("questionType", qType);
        turn.put("focusArea", focusArea);
        turn.put("rationale", rationale);
        turn.put("coachingTip", tip);
        turn.put("provider", "careerbridge-adaptive-interview-engine");
        turn.put("model", "deterministic-fallback");
        return turn;
    }

    @SuppressWarnings("unchecked")
    private Map<String, Object> evaluateCompletedInterview(
            AuthenticatedUser current,
            Profile profile,
            String targetRole,
            List<Map<String, Object>> transcript
    ) {
        if (appProperties.getAi().isEnabled()) {
            Map<String, Object> payload = Map.of("targetRole", targetRole, "transcript", transcript);
            Map<String, Object> resp = postFastApiJson("/internal/career-ai/interview/evaluate", payload);
            if (resp != null && resp.get("overallScore") instanceof Number) {
                return new LinkedHashMap<>(resp);
            }
        }

        List<Map<String, Object>> detailed = new ArrayList<>();
        int totalRole = 0;
        int totalComm = 0;
        int totalProb = 0;
        int totalGap = 0;

        for (int i = 0; i < transcript.size(); i++) {
            Map<String, Object> t = transcript.get(i);
            String q = firstNonBlank(asString(t.get("question")), "Question " + (i + 1));
            String ans = firstNonBlank(asString(t.get("answer")), "");
            String lower = ans.toLowerCase(Locale.ROOT);
            int words = ans.isBlank() ? 0 : ans.trim().split("\\s+").length;
            boolean hasOutcome = lower.contains("%") || lower.contains("result") || lower.contains("improv")
                    || lower.contains("deliver") || lower.contains("led") || lower.contains("built")
                    || lower.contains("reduced") || lower.contains("solved") || lower.contains("team");
            int qScore = Math.min(95, Math.max(25, 32 + Math.min(35, words / 2) + (hasOutcome ? 18 : 4)));
            totalRole += qScore;
            totalComm += Math.min(96, Math.max(30, 35 + Math.min(40, words / 2)));
            totalProb += hasOutcome ? Math.min(95, qScore + 4) : Math.max(28, qScore - 8);
            totalGap += "CAREER_GAP".equalsIgnoreCase(asString(t.get("questionType"))) ? qScore : Math.min(90, qScore);

            Map<String, Object> item = new LinkedHashMap<>();
            item.put("questionNumber", i + 1);
            item.put("question", q);
            item.put("score", qScore);
            item.put("strengths", words >= 18
                    ? List.of("Provided concrete context and relevant explanation.")
                    : List.of("Attempted to address the question directly."));
            item.put("improvements", hasOutcome
                    ? List.of("Add specific tool names or team scale where helpful.")
                    : List.of("Include a concrete example with measurable impact or STAR outcome."));
            item.put("feedback", words < 12
                    ? "Response is too brief to verify depth; expand with Situation, Action, and measurable Result."
                    : "Clear response structure; sharpening quantifiable results will strengthen HR confidence.");
            detailed.add(item);
        }

        int count = Math.max(1, transcript.size());
        int rk = totalRole / count;
        int cm = totalComm / count;
        int ps = totalProb / count;
        int gc = totalGap / count;
        int overall = (int) Math.round(rk * 0.35 + ps * 0.25 + cm * 0.25 + gc * 0.15);

        Map<String, Object> eval = new LinkedHashMap<>();
        eval.put("targetRole", targetRole);
        eval.put("overallScore", overall);
        eval.put("weightedBreakdown", Map.of(
                "roleKnowledge", rk,
                "communication", cm,
                "problemSolving", ps,
                "gapConfidence", gc
        ));
        eval.put("strengths", List.of(
                "Engaged constructively across " + count + " adaptive interview turns for " + targetRole + ".",
                cm >= 65 ? "Communicated responses with coherent narrative flow." : "Concise direct answers ready for deeper STAR elaboration."
        ));
        eval.put("improvements", List.of(
                "Anchor each response with measurable outcomes (metrics, timeline, scope).",
                "Connect break-era self-study or transferable leadership directly to day-one team goals."
        ));
        eval.put("recommendationSummary", "Composite weighted score " + overall + "% across Role Knowledge (35%), Problem Solving (25%), Communication (25%), and Career Break Confidence (15%).");
        eval.put("detailedFeedback", detailed);
        eval.put("provider", "careerbridge-adaptive-interview-engine");
        eval.put("model", "deterministic-fallback");
        return eval;
    }

    private Map<String, Object> buildDeterministicDynamicSkillGap(
            String targetRole,
            String currentSkills,
            Object assessmentResponsesRaw
    ) {
        String roleLower = targetRole.toLowerCase(Locale.ROOT);
        String roleCategory;
        List<String> benchmarks;

        if (roleLower.contains("hr") || roleLower.contains("human resource") || roleLower.contains("recruit") || roleLower.contains("talent")) {
            roleCategory = "Human Resources & Talent";
            benchmarks = List.of("Talent Acquisition", "HR Operations", "Employee Relations", "Performance Management", "Compliance", "Stakeholder Management", "Communication");
        } else if (roleLower.contains("finance") || roleLower.contains("account") || roleLower.contains("audit") || roleLower.contains("fp&a")) {
            roleCategory = "Finance & Accounting";
            benchmarks = List.of("Financial Modeling", "Accounting", "Budgeting", "Excel", "Data Analysis", "Compliance", "Risk Management");
        } else if (roleLower.contains("market") || roleLower.contains("brand") || roleLower.contains("seo") || roleLower.contains("content")) {
            roleCategory = "Marketing & Growth";
            benchmarks = List.of("Digital Marketing", "Content Strategy", "SEO", "CRM", "Copywriting", "Data Analysis", "Communication");
        } else if (roleLower.contains("teach") || roleLower.contains("educat") || roleLower.contains("trainer") || roleLower.contains("curriculum")) {
            roleCategory = "Education & Training";
            benchmarks = List.of("Curriculum Design", "Instructional Design", "Assessment Design", "Classroom Facilitation", "Mentoring", "Communication");
        } else if (roleLower.contains("nurse") || roleLower.contains("health") || roleLower.contains("clinical") || roleLower.contains("hospital")) {
            roleCategory = "Healthcare & Clinical Ops";
            benchmarks = List.of("Patient Care", "Clinical Documentation", "Healthcare Compliance", "Telehealth", "Triage", "Communication");
        } else if (roleLower.contains("operat") || roleLower.contains("supply") || roleLower.contains("project manager") || roleLower.contains("program")) {
            roleCategory = "Operations & Program Delivery";
            benchmarks = List.of("Operations Management", "Project Management", "Vendor Management", "SOP Design", "Risk Management", "Stakeholder Management");
        } else if (roleLower.contains("frontend") || roleLower.contains("ui") || roleLower.contains("ux") || roleLower.contains("react")) {
            roleCategory = "Frontend Engineering";
            benchmarks = List.of("React", "TypeScript", "JavaScript", "HTML", "CSS", "Tailwind CSS", "REST API", "Testing");
        } else if (roleLower.contains("backend") || roleLower.contains("java") || roleLower.contains("spring") || roleLower.contains("python")) {
            roleCategory = "Backend Engineering";
            benchmarks = List.of("Java", "Spring Boot", "Python", "SQL", "REST API", "Microservices", "Docker");
        } else if (roleLower.contains("data") || roleLower.contains("analytics") || roleLower.contains("ai") || roleLower.contains("ml")) {
            roleCategory = "Data & AI Engineering";
            benchmarks = List.of("Python", "SQL", "Pandas", "Scikit-Learn", "Data Analysis", "Machine Learning", "Tableau");
        } else if (roleLower.contains("qa") || roleLower.contains("test") || roleLower.contains("quality")) {
            roleCategory = "Quality Assurance & Testing";
            benchmarks = List.of("QA", "Testing", "Selenium", "Cypress", "JUnit", "REST API", "SQL");
        } else if (roleLower.contains("product")) {
            roleCategory = "Product Management";
            benchmarks = List.of("Product Management", "Agile", "Scrum", "Stakeholder Management", "Data Analysis", "JIRA");
        } else {
            roleCategory = "Domain Specialist";
            benchmarks = List.of("Communication", "Project Management", "Stakeholder Management", "Problem Solving", "Leadership", "Data Literacy");
        }

        List<String> owned = new ArrayList<>();
        for (String token : currentSkills.split("[,;\n]+")) {
            String t = token.trim();
            if (!t.isEmpty()) owned.add(t);
        }

        // Factor optional assessment confidence boosts if user answered target-role diagnostic questions
        Set<String> assessedHighSkills = new java.util.HashSet<>();
        if (assessmentResponsesRaw instanceof List<?> respList) {
            for (Object obj : respList) {
                if (obj instanceof Map<?, ?> m) {
                    String skill = asString(m.get("skill"));
                    String level = asString(m.get("confidence"));
                    if (!isBlank(skill) && ("HIGH".equalsIgnoreCase(level) || "STRONG".equalsIgnoreCase(level))) {
                        assessedHighSkills.add(skill.trim().toLowerCase(Locale.ROOT));
                    }
                }
            }
        }

        List<String> matched = new ArrayList<>();
        List<String> missing = new ArrayList<>();
        for (String req : benchmarks) {
            String reqLower = req.toLowerCase(Locale.ROOT);
            boolean hasOwned = owned.stream().anyMatch(o -> {
                String ol = o.toLowerCase(Locale.ROOT);
                return ol.equals(reqLower) || ol.contains(reqLower) || reqLower.contains(ol);
            }) || assessedHighSkills.contains(reqLower);
            if (hasOwned) matched.add(req);
            else missing.add(req);
        }

        int score = benchmarks.isEmpty() ? 65 : (int) Math.min(100, Math.max(15, Math.round((matched.size() * 100.0) / benchmarks.size())));

        List<Map<String, String>> questions = new ArrayList<>();
        int qIdx = 1;
        for (String b : benchmarks.subList(0, Math.min(4, benchmarks.size()))) {
            questions.add(Map.of(
                    "id", "q" + qIdx++,
                    "skill", b,
                    "question", "How recently have you applied " + b + " in a " + targetRole + " deliverable or practice project?"
            ));
        }

        List<Map<String, Object>> recs = new ArrayList<>();
        int priorityIdx = 0;
        for (String gap : missing) {
            String priority = priorityIdx < 2 ? "High" : (priorityIdx < 4 ? "Medium" : "Foundational");
            priorityIdx++;
            Map<String, Object> rec = new LinkedHashMap<>();
            rec.put("skill", gap);
            rec.put("priority", priority);
            rec.put("reason", "Core competency expected by hiring teams for " + targetRole + " (" + roleCategory + ").");
            rec.put("courseSuggestion", gap + " Practical Returnship Accelerator");
            rec.put("estimatedWeeks", priorityIdx <= 2 ? 2 : 3);
            rec.put("roadmapSteps", List.of(
                    "Week 1: Review core principles & modern standards for " + gap,
                    "Week 2: Complete a structured " + targetRole + " case study applying " + gap,
                    "Week 3: Document outcomes in your Career Gap Passport portfolio"
            ));
            recs.add(rec);
        }

        Map<String, Object> out = new LinkedHashMap<>();
        out.put("targetRole", targetRole);
        out.put("roleCategory", roleCategory);
        out.put("provider", "careerbridge-dynamic-skill-engine");
        out.put("model", "deterministic-fallback");
        out.put("matchScore", score);
        out.put("readinessPercent", score);
        out.put("readinessEstimate", score);
        out.put("confidenceVerdict", missing.isEmpty()
                ? "Strong readiness across core " + roleCategory + " skills for " + targetRole + "."
                : "Matched " + matched.size() + " of " + benchmarks.size() + " core competencies; closing " + Math.min(3, missing.size()) + " priority gaps unlocks strong readiness.");
        out.put("benchmarkSkills", benchmarks);
        out.put("matchedSkills", matched);
        out.put("missingSkills", missing);
        out.put("assessmentQuestions", questions);
        out.put("recommendations", recs);
        return out;
    }

    @SuppressWarnings("unchecked")
    private void enrichRecommendationsWithDbCourses(Map<String, Object> result) {
        if (!(result.get("recommendations") instanceof List<?> rawRecs)) return;
        List<Course> publishedCourses = courseRepository != null ? courseRepository.findAll() : List.of();
        List<LearningResource> resources = learningResourceRepository != null ? learningResourceRepository.findAll() : List.of();

        for (Object item : rawRecs) {
            if (!(item instanceof Map<?, ?> recRaw)) continue;
            Map<String, Object> rec = (Map<String, Object>) recRaw;
            String skill = asString(rec.get("skill"));
            if (isBlank(skill)) continue;
            String skLower = skill.trim().toLowerCase(Locale.ROOT);

            Course matchedCourse = publishedCourses.stream()
                    .filter(c -> "PUBLISHED".equalsIgnoreCase(c.getPublicationStatus()))
                    .filter(c -> containsIgnoreCase(c.getTitle(), skLower)
                            || containsIgnoreCase(c.getSkillName(), skLower)
                            || containsIgnoreCase(c.getTags(), skLower)
                            || containsIgnoreCase(c.getTargetRoles(), skLower))
                    .findFirst()
                    .orElse(null);

            if (matchedCourse != null) {
                rec.put("matchedCourseId", matchedCourse.getId());
                rec.put("matchedCourseTitle", matchedCourse.getTitle());
                rec.put("matchedDifficulty", matchedCourse.getDifficulty());
            }

            LearningResource matchedResource = resources.stream()
                    .filter(r -> containsIgnoreCase(r.getSkill(), skLower) || containsIgnoreCase(r.getTitle(), skLower))
                    .findFirst()
                    .orElse(null);
            if (matchedResource != null) {
                rec.put("matchedResourceId", matchedResource.getId());
                rec.put("matchedResourceTitle", matchedResource.getTitle());
                rec.put("matchedResourceUrl", matchedResource.getResourceUrl());
            }
        }
    }

    private static boolean containsIgnoreCase(String haystack, String needleLower) {
        return haystack != null && needleLower != null && !needleLower.isBlank()
                && haystack.toLowerCase(Locale.ROOT).contains(needleLower);
    }

    private static String truncateForPrompt(String text, int maxLen) {
        if (text == null) return "";
        String t = text.trim();
        return t.length() <= maxLen ? t : t.substring(0, maxLen) + "...";
    }

    // -----------------------------------------------------------------------
    // Internal Helpers
    // -----------------------------------------------------------------------

    private CareerAiReport requireOwnedCandidateReport(AuthenticatedUser current, String reportId) {
        requireCandidateRole(current);
        CareerAiReport report = reportRepository.findById(reportId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Career AI report not found."));
        if (!current.getId().equals(report.getUserId())) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Not authorized to access this career AI report.");
        }
        return report;
    }

    private void requireAiEnabled() {
        if (!appProperties.getAi().isEnabled()) {
            throw new ApiException(
                    HttpStatus.SERVICE_UNAVAILABLE,
                    "Career AI integration is currently disabled.",
                    Map.of("errorCode", "AI_DISABLED")
            );
        }
    }

    @SuppressWarnings("unchecked")
    private Map<String, Object> invokeFastApiAnalyze(
            byte[] fileBytes,
            String filename,
            String contentType,
            String targetRole,
            String lifeSituation,
            String breakReason
    ) {
        try {
            ByteArrayResource fileResource = new ByteArrayResource(fileBytes) {
                @Override
                public String getFilename() {
                    return filename;
                }
            };
            MultiValueMap<String, Object> multipart = new LinkedMultiValueMap<>();
            multipart.add("file", fileResource);
            multipart.add("targetRole", targetRole == null ? "" : targetRole);
            multipart.add("lifeSituation", lifeSituation == null ? "" : lifeSituation);
            multipart.add("breakReason", breakReason == null ? "" : breakReason);

            return careerAiRestClient.post()
                    .uri("/internal/career-ai/analyze")
                    .contentType(MediaType.MULTIPART_FORM_DATA)
                    .body(multipart)
                    .retrieve()
                    .body(Map.class);
        } catch (RestClientResponseException ex) {
            throw translateRestClientResponseException(ex, "/internal/career-ai/analyze");
        } catch (ResourceAccessException ex) {
            throw translateResourceAccessException(ex, "/internal/career-ai/analyze");
        } catch (ApiException ex) {
            throw ex;
        } catch (Exception ex) {
            log.warn("Unexpected failure calling FastAPI /internal/career-ai/analyze: {}", ex.getClass().getSimpleName());
            throw new ApiException(
                    HttpStatus.BAD_GATEWAY,
                    "Unable to process career resume analysis right now.",
                    Map.of("errorCode", "AI_GATEWAY_ERROR")
            );
        }
    }

    @SuppressWarnings("unchecked")
    private Map<String, Object> postFastApiJson(String uri, Map<String, Object> payload) {
        try {
            return careerAiRestClient.post()
                    .uri(uri)
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(payload)
                    .retrieve()
                    .body(Map.class);
        } catch (RestClientResponseException ex) {
            throw translateRestClientResponseException(ex, uri);
        } catch (ResourceAccessException ex) {
            throw translateResourceAccessException(ex, uri);
        } catch (ApiException ex) {
            throw ex;
        } catch (Exception ex) {
            log.warn("Unexpected failure calling FastAPI {}: {}", uri, ex.getClass().getSimpleName());
            throw new ApiException(
                    HttpStatus.BAD_GATEWAY,
                    "Unable to communicate with Career AI service.",
                    Map.of("errorCode", "AI_GATEWAY_ERROR")
            );
        }
    }

    private ApiException translateRestClientResponseException(RestClientResponseException ex, String endpoint) {
        int rawStatus = ex.getStatusCode().value();
        Map<String, Object> parsedBody = jsonUtils.parseMap(ex.getResponseBodyAsString());
        String upstreamCode = asString(parsedBody.get("errorCode"));
        String upstreamMsg = asString(parsedBody.get("message"));

        // Never expose FastAPI 401/403 internal service-auth failures directly to frontend.
        if (rawStatus == 401 || rawStatus == 403) {
            log.error("FastAPI internal service authentication failed on {} (status={})", endpoint, rawStatus);
            return new ApiException(
                    HttpStatus.BAD_GATEWAY,
                    "Career AI service is temporarily unavailable due to a service configuration issue.",
                    Map.of("errorCode", "AI_GATEWAY_AUTH_ERROR")
            );
        }

        HttpStatus mappedStatus = HttpStatus.resolve(rawStatus);
        if (mappedStatus == null) {
            mappedStatus = HttpStatus.BAD_GATEWAY;
        }
        String safeMessage = (upstreamMsg != null && !upstreamMsg.isBlank())
                ? upstreamMsg
                : "Career AI service could not complete the request.";
        String safeCode = (upstreamCode != null && !upstreamCode.isBlank())
                ? upstreamCode
                : "AI_SERVICE_ERROR";

        return new ApiException(mappedStatus, safeMessage, Map.of("errorCode", safeCode));
    }

    private ApiException translateResourceAccessException(ResourceAccessException ex, String endpoint) {
        Throwable root = ex;
        while (root.getCause() != null && root.getCause() != root) {
            root = root.getCause();
        }
        boolean timedOut = (root instanceof SocketTimeoutException)
                || (root instanceof HttpTimeoutException)
                || (root.getMessage() != null && root.getMessage().toLowerCase(Locale.ROOT).contains("timed out"));

        if (timedOut) {
            log.warn("Timeout calling FastAPI {}", endpoint);
            return new ApiException(
                    HttpStatus.GATEWAY_TIMEOUT,
                    "Career AI service timed out while processing your request.",
                    Map.of("errorCode", "AI_PROCESSING_TIMEOUT")
            );
        }
        log.warn("Unreachable FastAPI endpoint {}: {}", endpoint, root.getClass().getSimpleName());
        return new ApiException(
                HttpStatus.SERVICE_UNAVAILABLE,
                "Career AI service is currently unreachable.",
                Map.of("errorCode", "AI_SERVICE_UNAVAILABLE")
        );
    }

    @SuppressWarnings("unchecked")
    private void validateCompletedReportStructure(Map<String, Object> report) {
        if (report == null
                || !(report.get("candidate_data") instanceof Map<?, ?>)
                || !(report.get("career_gap_analysis") instanceof Map<?, ?>)
                || !(report.get("guidance") instanceof Map<?, ?> guidanceObj)) {
            throw new ApiException(
                    HttpStatus.BAD_GATEWAY,
                    "Received an incomplete career analysis report from AI service.",
                    Map.of("errorCode", "AI_VALIDATION_FAILED")
            );
        }

        Map<String, Object> guidance = (Map<String, Object>) guidanceObj;
        String summary = asString(guidance.get("career_summary"));
        Object roadmap = guidance.get("learning_roadmap");
        Object recSkills = guidance.get("recommended_skills");
        if (isBlank(summary)
                || !(roadmap instanceof List<?> roadmapList) || roadmapList.isEmpty()
                || !(recSkills instanceof List<?> skillList) || skillList.isEmpty()) {
            throw new ApiException(
                    HttpStatus.BAD_GATEWAY,
                    "AI career analysis report failed completeness validation and was not saved.",
                    Map.of("errorCode", "AI_VALIDATION_FAILED")
            );
        }
    }

    private CareerAiReport persistValidatedReport(String userId, String resumeDocumentId, Map<String, Object> aiReport) {
        CareerAiReport report = new CareerAiReport();
        report.setUserId(userId);
        report.setResumeDocumentId(resumeDocumentId);
        report.setStatus("COMPLETED");
        report.setModelName(firstNonBlank(asString(aiReport.get("model")), "openai/gpt-oss-120b"));
        report.setSchemaVersion(firstNonBlank(asString(aiReport.get("schema_version")), "langgraph-groq-v1"));
        report.setFileType(asString(aiReport.get("file_type")));
        report.setUsedOcr(Boolean.TRUE.equals(aiReport.get("used_ocr")));
        report.setReportJson(jsonUtils.toJson(aiReport));
        return reportRepository.save(report);
    }

    @SuppressWarnings("unchecked")
    private void populateDocumentMetadataFromReport(ResumeDocument doc, Map<String, Object> aiReport) {
        if (aiReport.get("candidate_data") instanceof Map<?, ?> candidateRaw) {
            Map<String, Object> candidate = (Map<String, Object>) candidateRaw;
            if (candidate.get("skills") instanceof List<?> skillsList) {
                doc.setExtractedSkillsJson(jsonUtils.toJson(skillsList));
            }
        }
        if (aiReport.get("guidance") instanceof Map<?, ?> guidanceRaw) {
            Map<String, Object> guidance = (Map<String, Object>) guidanceRaw;
            String summary = asString(guidance.get("career_summary"));
            if (!isBlank(summary)) {
                doc.setExtractedTextPreview(summary.substring(0, Math.min(summary.length(), 500)));
            }
        }
    }

    private Map<String, Object> toReportResponse(CareerAiReport entity, Map<String, Object> parsedReport) {
        Map<String, Object> map = new LinkedHashMap<>();
        map.put("reportId", entity.getId());
        map.put("resumeDocumentId", entity.getResumeDocumentId());
        map.put("status", entity.getStatus());
        map.put("modelName", entity.getModelName());
        map.put("schemaVersion", entity.getSchemaVersion());
        map.put("fileType", entity.getFileType());
        map.put("usedOcr", entity.getUsedOcr());
        map.put("createdAt", entity.getCreatedAt());
        map.put("updatedAt", entity.getUpdatedAt());
        map.put("report", parsedReport);
        return map;
    }

    @SuppressWarnings("unchecked")
    private Map<String, String> extractAllowedReportSkills(Map<String, Object> parsedReport) {
        Map<String, String> allowed = new LinkedHashMap<>();
        if (parsedReport.get("candidate_data") instanceof Map<?, ?> candidateRaw) {
            addStringSkills(allowed, ((Map<String, Object>) candidateRaw).get("skills"));
        }
        if (parsedReport.get("guidance") instanceof Map<?, ?> guidanceRaw) {
            Map<String, Object> guidance = (Map<String, Object>) guidanceRaw;
            addStringSkills(allowed, guidance.get("existing_skills"));
            addStringSkills(allowed, guidance.get("missing_skills"));
            if (guidance.get("recommended_skills") instanceof List<?> recs) {
                for (Object item : recs) {
                    if (item instanceof Map<?, ?> recMap) {
                        String skill = asString(recMap.get("skill"));
                        if (!isBlank(skill)) {
                            allowed.putIfAbsent(skill.trim().toLowerCase(Locale.ROOT), skill.trim());
                        }
                    }
                }
            }
        }
        return allowed;
    }

    private static void addStringSkills(Map<String, String> target, Object source) {
        if (!(source instanceof List<?> list)) {
            return;
        }
        for (Object item : list) {
            String s = asString(item);
            if (!isBlank(s)) {
                target.putIfAbsent(s.trim().toLowerCase(Locale.ROOT), s.trim());
            }
        }
    }

    private List<Map<String, String>> sanitizeHistory(Object rawHistory) {
        if (!(rawHistory instanceof List<?> list)) {
            return List.of();
        }
        int startIdx = Math.max(0, list.size() - MAX_COACH_HISTORY_TURNS);
        List<Map<String, String>> out = new ArrayList<>();
        for (int i = startIdx; i < list.size(); i++) {
            if (!(list.get(i) instanceof Map<?, ?> item)) {
                continue;
            }
            String role = asString(item.get("role"));
            String content = asString(item.get("content"));
            if (isBlank(role) || isBlank(content)) {
                continue;
            }
            String normalizedRole = role.trim().toLowerCase(Locale.ROOT);
            if (!"user".equals(normalizedRole) && !"assistant".equals(normalizedRole)) {
                continue;
            }
            String cleanedContent = content.trim();
            if (cleanedContent.length() > MAX_COACH_HISTORY_ITEM_CHARS) {
                cleanedContent = cleanedContent.substring(0, MAX_COACH_HISTORY_ITEM_CHARS);
            }
            out.add(Map.of("role", normalizedRole, "content", cleanedContent));
        }
        return out;
    }

    private void registerRollbackFileCleanup(String storageKey) {
        if (TransactionSynchronizationManager.isSynchronizationActive()) {
            TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                @Override
                public void afterCompletion(int status) {
                    if (status != TransactionSynchronization.STATUS_COMMITTED) {
                        objectStorageService.deleteLocalIfExists(storageKey);
                    }
                }
            });
        }
    }

    private static String extractExtension(String filename) {
        int idx = filename.lastIndexOf('.');
        return idx < 0 ? "" : filename.substring(idx).toLowerCase(Locale.ROOT);
    }

    private static String asString(Object val) {
        return val == null ? null : val.toString();
    }

    private static boolean isBlank(String val) {
        return val == null || val.isBlank();
    }

    private static String firstNonBlank(String... candidates) {
        for (String c : candidates) {
            if (c != null && !c.isBlank()) {
                return c.trim();
            }
        }
        return "";
    }
}
