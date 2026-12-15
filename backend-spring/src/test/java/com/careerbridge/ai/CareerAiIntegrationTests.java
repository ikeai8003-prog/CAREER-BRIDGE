package com.careerbridge.ai;

import com.careerbridge.admin.AuditLog;
import com.careerbridge.admin.AuditLogRepository;
import com.careerbridge.config.AppProperties;
import com.careerbridge.profiles.Profile;
import com.careerbridge.profiles.ProfileRepository;
import com.careerbridge.resumes.ResumeDocument;
import com.careerbridge.resumes.ResumeDocumentRepository;
import com.careerbridge.resumes.UploadsController;
import com.careerbridge.security.AuthenticatedUser;
import com.careerbridge.security.JwtService;
import com.careerbridge.users.User;
import com.careerbridge.users.UserRepository;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.web.client.RestClient;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

import java.net.ConnectException;
import java.net.SocketTimeoutException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.hasSize;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.header;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.method;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.requestTo;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withException;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withStatus;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class CareerAiIntegrationTests {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private ProfileRepository profileRepository;

    @Autowired
    private ResumeDocumentRepository resumeDocumentRepository;

    @Autowired
    private CareerAiReportRepository careerAiReportRepository;

    @Autowired
    private AuditLogRepository auditLogRepository;

    @Autowired
    private CareerAiService careerAiService;

    @Autowired
    private UploadsController uploadsController;

    @Autowired
    private JwtService jwtService;

    @Autowired
    private PasswordEncoder passwordEncoder;

    @Autowired
    private AppProperties appProperties;

    @Autowired
    private TransactionTemplate transactionTemplate;

    @AfterEach
    void cleanupAfterTest() {
        SecurityContextHolder.clearContext();
        appProperties.getAi().setEnabled(false);
        careerAiService.resetGatewayClient();
    }

    private record CreatedUser(User user, String token) {}

    private CreatedUser createUserWithProfile(String role, String skills) {
        String uid = "u-" + UUID.randomUUID().toString().substring(0, 8);
        User user = new User();
        user.setEmail(uid + "@careerbridge.test");
        user.setPassword(passwordEncoder.encode("StrongPass#123"));
        user.setRole(role);
        user.setStatus("ACTIVE");
        user.setPhoneVerified(true);
        user = userRepository.save(user);

        Profile profile = new Profile();
        profile.setUserId(user.getId());
        profile.setFullName("Test " + role + " " + uid);
        profile.setLifeSituation("EMPLOYER".equals(role) ? "EMPLOYER" : "CAREER_BREAK_RETURN");
        profile.setTargetRole("Java Backend Developer");
        profile.setPreviousRole("Software Engineer");
        profile.setBreakDuration("2 years");
        profile.setBio("Experienced backend software developer preparing for technical returnship.");
        profile.setSkills(skills);
        profile.setReadinessScore(65);
        profile.setConsentAccepted(true);
        profileRepository.save(profile);

        String token = jwtService.generateToken(user.getId(), user.getEmail(), user.getRole(), user.getStatus());
        return new CreatedUser(user, token);
    }

    private String validFastApiReportJson() throws Exception {
        Map<String, Object> guidance = Map.ofEntries(
                Map.entry("career_summary", "Java backend engineer with strong Spring Boot foundations returning after break."),
                Map.entry("identified_experience", List.of("FinEdge Backend Engineer")),
                Map.entry("existing_skills", List.of("Java", "Spring Boot", "MySQL")),
                Map.entry("missing_skills", List.of("Docker", "Microservices")),
                Map.entry("recommended_skills", List.of(
                        Map.of("skill", "Docker", "reason", "Containerize Spring Boot APIs", "priority", "High"),
                        Map.of("skill", "Microservices", "reason", "Modern backend architecture", "priority", "Medium")
                )),
                Map.entry("learning_roadmap", List.of(
                        Map.of(
                                "phase", "Phase 1: Containers",
                                "duration", "2 weeks",
                                "topics", List.of("Dockerfile", "Docker Compose"),
                                "practical_projects", List.of("Containerize CareerBridge API")
                        )
                )),
                Map.entry("recommended_job_roles", List.of("Java Backend Developer")),
                Map.entry("resume_improvements", List.of("Quantify API throughput gains")),
                Map.entry("interview_preparation", List.of("Review SQL indexing")),
                Map.entry("career_reentry_strategy", List.of("Highlight refresher projects")),
                Map.entry("final_recommendation", "Target backend returnships.")
        );
        Map<String, Object> payload = Map.of(
                "schema_version", "langgraph-groq-v1",
                "model", "openai/gpt-oss-120b",
                "file_type", ".pdf",
                "used_ocr", false,
                "extracted_text_length", 320,
                "candidate_data", Map.of(
                        "name", "Priya Sharma",
                        "email", "priya@example.com",
                        "education", List.of("B.Tech CS"),
                        "employment_history", List.of(),
                        "skills", List.of("Java", "Spring Boot", "MySQL"),
                        "certifications", List.of(),
                        "projects", List.of()
                ),
                "career_gap_analysis", Map.of(
                        "number_of_gaps", 1,
                        "historical_gaps", List.of(Map.of("from", "FinEdge", "to", "CloudPay", "gap_months", 12, "gap_years", 1.0)),
                        "total_gap_months", 12,
                        "data_sufficient", true
                ),
                "guidance", guidance
        );
        return objectMapper.writeValueAsString(payload);
    }

    @Test
    void fullPipelinePersistenceSkillApplicationOwnershipAndRbac() throws Exception {
        String validReport = validFastApiReportJson();

        RestClient.Builder builder = careerAiService.createGatewayClientBuilder(
                "http://127.0.0.1:8000", "internal-secret-xyz", 60000
        );
        MockRestServiceServer server = MockRestServiceServer.bindTo(builder).build();
        careerAiService.setCareerAiRestClient(builder.build());
        appProperties.getAi().setEnabled(true);

        // Expectation 1: /internal/career-ai/analyze
        server.expect(requestTo("http://127.0.0.1:8000/internal/career-ai/analyze"))
                .andExpect(method(HttpMethod.POST))
                .andExpect(header("X-Internal-Service-Key", "internal-secret-xyz"))
                .andRespond(withSuccess(validReport, MediaType.APPLICATION_JSON));

        // Expectation 2: /internal/career-ai/coach/advice must carry Priya Sharma from DB report, NOT Spoofed Person
        server.expect(requestTo("http://127.0.0.1:8000/internal/career-ai/coach/advice"))
                .andExpect(method(HttpMethod.POST))
                .andExpect(header("X-Internal-Service-Key", "internal-secret-xyz"))
                .andExpect(req -> {
                    String body = ((org.springframework.mock.http.client.MockClientHttpRequest) req).getBodyAsString();
                    assertTrue(body.contains("Priya Sharma"), "Expected DB-backed career report context");
                    assertFalse(body.contains("Spoofed Person"), "Client-supplied careerReportContext must be ignored");
                    assertFalse(body.contains("spoofed-other-user"), "Client-supplied userId must be ignored");
                })
                .andRespond(withSuccess("""
                        {
                          "advice": "Build a Dockerized Spring Boot showcase project.",
                          "response": "Build a Dockerized Spring Boot showcase project.",
                          "provider": "groq-openai/gpt-oss-120b",
                          "model": "openai/gpt-oss-120b",
                          "focusArea": "Skill Roadmap",
                          "suggestions": ["Containerize API", "Practice SQL indexing"]
                        }
                        """, MediaType.APPLICATION_JSON));

        // Expectation 3: /internal/career-ai/coach/interview-prep
        server.expect(requestTo("http://127.0.0.1:8000/internal/career-ai/coach/interview-prep"))
                .andExpect(method(HttpMethod.POST))
                .andExpect(header("X-Internal-Service-Key", "internal-secret-xyz"))
                .andRespond(withSuccess("""
                        {
                          "targetRole": "Java Backend Developer",
                          "provider": "groq-openai/gpt-oss-120b",
                          "model": "openai/gpt-oss-120b",
                          "questions": [
                            {"question": "Explain Spring transaction propagation.", "tip": "Mention @Transactional.", "focusArea": "Backend"}
                          ]
                        }
                        """, MediaType.APPLICATION_JSON));

        CreatedUser returnerA = createUserWithProfile("RETURNER", "Java, Spring Boot");
        CreatedUser userRoleB = createUserWithProfile("USER", "Python");
        CreatedUser employer = createUserWithProfile("EMPLOYER", "Hiring");
        CreatedUser hospitalAdmin = createUserWithProfile("HOSPITAL_ADMIN", "Clinical Ops");
        CreatedUser admin = createUserWithProfile("ADMIN", "Admin");

        // 1. Unauthenticated request blocked with 401
        mockMvc.perform(get("/api/ai/career-analysis/latest"))
                .andExpect(status().isUnauthorized());

        // 2. Non-candidate roles blocked with 403
        for (CreatedUser forbidden : List.of(employer, hospitalAdmin, admin)) {
            mockMvc.perform(get("/api/ai/career-analysis/latest")
                            .header("Authorization", "Bearer " + forbidden.token()))
                    .andExpect(status().isForbidden());
        }

        // 3. Candidate RETURNER uploads PDF -> FastAPI called with X-Internal-Service-Key -> report persisted
        MockMultipartFile pdfFile = new MockMultipartFile(
                "file", "priya_resume.pdf", "application/pdf", "%PDF-1.4 mock content".getBytes(StandardCharsets.UTF_8)
        );
        MvcResult uploadRes = mockMvc.perform(multipart("/api/ai/career-analysis")
                        .file(pdfFile)
                        .param("targetRole", "Java Backend Developer")
                        .header("Authorization", "Bearer " + returnerA.token()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("COMPLETED"))
                .andExpect(jsonPath("$.modelName").value("openai/gpt-oss-120b"))
                .andExpect(jsonPath("$.report.candidate_data.name").value("Priya Sharma"))
                .andReturn();

        JsonNode uploadJson = objectMapper.readTree(uploadRes.getResponse().getContentAsString());
        String reportId = uploadJson.get("reportId").asText();
        String resumeDocId = uploadJson.get("resumeDocumentId").asText();
        assertNotNull(careerAiReportRepository.findById(reportId).orElse(null));

        // 4. Latest & direct retrieval for owner succeed
        mockMvc.perform(get("/api/ai/career-analysis/latest")
                        .header("Authorization", "Bearer " + returnerA.token()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.hasReport").value(true))
                .andExpect(jsonPath("$.reportId").value(reportId));

        // 5. Cross-user candidate B and ADMIN cannot access, delete, or apply skills on Returner A's private report
        for (CreatedUser other : List.of(userRoleB, admin)) {
            mockMvc.perform(get("/api/ai/career-analysis/" + reportId)
                            .header("Authorization", "Bearer " + other.token()))
                    .andExpect(status().isForbidden());
            mockMvc.perform(delete("/api/ai/career-analysis/" + reportId)
                            .header("Authorization", "Bearer " + other.token()))
                    .andExpect(status().isForbidden());
            mockMvc.perform(post("/api/ai/career-analysis/" + reportId + "/apply-skills")
                            .header("Authorization", "Bearer " + other.token())
                            .contentType(MediaType.APPLICATION_JSON)
                            .content("{\"skills\":[\"Docker\"]}"))
                    .andExpect(status().isForbidden());
        }

        // 6. Reject fabricated skills not backed by the report (400)
        mockMvc.perform(post("/api/ai/career-analysis/" + reportId + "/apply-skills")
                        .header("Authorization", "Bearer " + returnerA.token())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"skills\":[\"Arbitrary Unbacked Skill\"]}"))
                .andExpect(status().isBadRequest());

        // 7. Apply selected report-backed skills -> preserves existing skills, deduplicates "java", updates readiness & AuditLog
        mockMvc.perform(post("/api/ai/career-analysis/" + reportId + "/apply-skills")
                        .header("Authorization", "Bearer " + returnerA.token())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"skills\":[\"java\", \"Docker\", \"Microservices\"]}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.addedSkills", hasSize(2)))
                .andExpect(jsonPath("$.profile.skills").value("Java, Spring Boot, Docker, Microservices"));

        List<AuditLog> recentLogs = auditLogRepository.findAllByOrderByTimestampDesc(PageRequest.of(0, 10));
        assertTrue(recentLogs.stream().anyMatch(l ->
                returnerA.user().getId().equals(l.getUserId()) && "AI_REPORT_SKILLS_APPLIED".equals(l.getAction())
        ));

        // 8. Coach ignores client-supplied userId/report context and injects DB-backed report for authenticated user
        mockMvc.perform(post("/api/ai/coach/advice")
                        .header("Authorization", "Bearer " + returnerA.token())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "userId": "spoofed-other-user",
                                  "careerReportContext": {"candidate_data": {"name": "Spoofed Person"}},
                                  "message": "How should I focus my study plan?",
                                  "history": [{"role": "user", "content": "Hi"}]
                                }
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.provider").value("groq-openai/gpt-oss-120b"));

        // 9. USER role also authorized for coach endpoints
        mockMvc.perform(post("/api/ai/coach/interview-prep")
                        .header("Authorization", "Bearer " + userRoleB.token())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"targetRole\":\"Python Developer\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.questions", hasSize(1)));

        server.verify();

        // Clean up generated upload file cleanly via Resume deletion
        mockMvc.perform(delete("/api/resumes/" + resumeDocId)
                        .header("Authorization", "Bearer " + returnerA.token()))
                .andExpect(status().isOk());

        assertEquals(0L, careerAiReportRepository.countByResumeDocumentId(resumeDocId));
        assertFalse(resumeDocumentRepository.existsById(resumeDocId));
    }

    @Test
    void invalidReportNotSavedAndAuthOrTimeoutErrorsTranslatedSafely() throws Exception {
        RestClient.Builder builder = careerAiService.createGatewayClientBuilder(
                "http://127.0.0.1:8000", "very-secret-token-should-not-leak", 60000
        );
        MockRestServiceServer server = MockRestServiceServer.bindTo(builder).build();
        careerAiService.setCareerAiRestClient(builder.build());
        appProperties.getAi().setEnabled(true);

        // 1. Incomplete report
        server.expect(requestTo("http://127.0.0.1:8000/internal/career-ai/analyze"))
                .andRespond(withSuccess("""
                        {
                          "schema_version": "langgraph-groq-v1",
                          "model": "openai/gpt-oss-120b",
                          "candidate_data": {"skills": ["Java"]},
                          "career_gap_analysis": {"number_of_gaps": 0},
                          "guidance": {"career_summary": "Summary only", "learning_roadmap": [], "recommended_skills": []}
                        }
                        """, MediaType.APPLICATION_JSON));

        // 2. FastAPI internal 403 -> translated safely to 502 without leaking secret key or upstream auth message
        server.expect(requestTo("http://127.0.0.1:8000/internal/career-ai/analyze"))
                .andRespond(withStatus(HttpStatus.FORBIDDEN)
                        .contentType(MediaType.APPLICATION_JSON)
                        .body("{\"errorCode\":\"INTERNAL_AUTH_INVALID\",\"message\":\"Forbidden: secret internal-key mismatch\"}"));

        // 3. SocketTimeoutException -> HTTP 504 GATEWAY_TIMEOUT
        server.expect(requestTo("http://127.0.0.1:8000/internal/career-ai/analyze"))
                .andRespond(withException(new SocketTimeoutException("Read timed out")));

        // 4. ConnectException -> HTTP 503 SERVICE_UNAVAILABLE
        server.expect(requestTo("http://127.0.0.1:8000/internal/career-ai/analyze"))
                .andRespond(withException(new ConnectException("Connection refused")));

        CreatedUser candidate = createUserWithProfile("RETURNER", "Java");
        long reportsBefore = careerAiReportRepository.count();
        long docsBefore = resumeDocumentRepository.count();

        MockMultipartFile pdf = new MockMultipartFile(
                "file", "resume.pdf", "application/pdf", "%PDF-1.4 valid".getBytes(StandardCharsets.UTF_8)
        );

        // 1. Incomplete report rejected with 502 and NOT saved
        mockMvc.perform(multipart("/api/ai/career-analysis").file(pdf)
                        .header("Authorization", "Bearer " + candidate.token()))
                .andExpect(status().isBadGateway())
                .andExpect(jsonPath("$.errorCode").value("AI_VALIDATION_FAILED"));
        assertEquals(reportsBefore, careerAiReportRepository.count());
        assertEquals(docsBefore, resumeDocumentRepository.count());

        // 2. FastAPI internal 403 -> safe 502 without leaking credentials
        MvcResult authErrRes = mockMvc.perform(multipart("/api/ai/career-analysis").file(pdf)
                        .header("Authorization", "Bearer " + candidate.token()))
                .andExpect(status().isBadGateway())
                .andExpect(jsonPath("$.errorCode").value("AI_GATEWAY_AUTH_ERROR"))
                .andReturn();
        String authErrBody = authErrRes.getResponse().getContentAsString();
        assertFalse(authErrBody.contains("very-secret-token"));
        assertFalse(authErrBody.contains("mismatch"));

        // 3. Read timeout -> HTTP 504
        mockMvc.perform(multipart("/api/ai/career-analysis").file(pdf)
                        .header("Authorization", "Bearer " + candidate.token()))
                .andExpect(status().isGatewayTimeout())
                .andExpect(jsonPath("$.errorCode").value("AI_PROCESSING_TIMEOUT"));

        // 4. Unsupported extension -> HTTP 415
        MockMultipartFile exeFile = new MockMultipartFile(
                "file", "bad.exe", "application/octet-stream", "MZbinary".getBytes(StandardCharsets.UTF_8)
        );
        mockMvc.perform(multipart("/api/ai/career-analysis").file(exeFile)
                        .header("Authorization", "Bearer " + candidate.token()))
                .andExpect(status().isUnsupportedMediaType());

        // 5. FastAPI unreachable -> HTTP 503
        mockMvc.perform(multipart("/api/ai/career-analysis").file(pdf)
                        .header("Authorization", "Bearer " + candidate.token()))
                .andExpect(status().isServiceUnavailable())
                .andExpect(jsonPath("$.errorCode").value("AI_SERVICE_UNAVAILABLE"));

        server.verify();
    }

    @Test
    void resumeDeletionDeletesLinkedReportsOnCommitAndPreservesFileOnRollback() throws Exception {
        CreatedUser owner = createUserWithProfile("RETURNER", "Java, SQL");

        Path uploadRoot = Paths.get(appProperties.getStorage().getUploadDir()).toAbsolutePath().normalize();
        Files.createDirectories(uploadRoot);
        String storageKey = "rollback_test_" + UUID.randomUUID().toString().substring(0, 8) + ".pdf";
        Path storedFile = uploadRoot.resolve(storageKey);
        Files.writeString(storedFile, "%PDF-1.4 resume test file");

        ResumeDocument doc = new ResumeDocument();
        doc.setUserId(owner.user().getId());
        doc.setFileName("my_resume.pdf");
        doc.setStorageKey(storageKey);
        doc.setPublicUrl("/uploads/" + storageKey);
        doc.setStorageProvider("LOCAL");
        doc.setMimeType("application/pdf");
        doc.setFileSize(26L);
        doc.setParsingStatus("COMPLETED");
        doc = resumeDocumentRepository.save(doc);

        CareerAiReport report = new CareerAiReport();
        report.setUserId(owner.user().getId());
        report.setResumeDocumentId(doc.getId());
        report.setStatus("COMPLETED");
        report.setModelName("openai/gpt-oss-120b");
        report.setSchemaVersion("langgraph-groq-v1");
        report.setReportJson(validFastApiReportJson());
        report = careerAiReportRepository.save(report);

        String docId = doc.getId();
        String repId = report.getId();

        // Simulate DB transaction rollback during deleteResume -> DB rows AND physical file MUST survive
        AuthenticatedUser principal = new AuthenticatedUser(
                owner.user().getId(),
                owner.user().getEmail(),
                owner.user().getRole(),
                owner.user().getStatus()
        );
        SecurityContextHolder.getContext().setAuthentication(
                new UsernamePasswordAuthenticationToken(
                        principal,
                        null,
                        List.of(new SimpleGrantedAuthority("ROLE_" + owner.user().getRole()))
                )
        );

        transactionTemplate.executeWithoutResult(txStatus -> {
            uploadsController.deleteResume(docId);
            txStatus.setRollbackOnly();
        });

        assertTrue(Files.exists(storedFile), "Stored resume file must remain intact when DB transaction rolls back.");
        assertTrue(resumeDocumentRepository.existsById(docId));
        assertTrue(careerAiReportRepository.existsById(repId));

        // Now perform real committed DELETE /api/resumes/{id} -> deletes linked report + resume + physical file
        SecurityContextHolder.clearContext();
        mockMvc.perform(delete("/api/resumes/" + docId)
                        .header("Authorization", "Bearer " + owner.token()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.message", containsString("Resume deleted")));

        assertFalse(careerAiReportRepository.existsById(repId));
        assertFalse(resumeDocumentRepository.existsById(docId));
        assertFalse(Files.exists(storedFile), "Stored resume file must be removed after committed resume deletion.");
    }
}
