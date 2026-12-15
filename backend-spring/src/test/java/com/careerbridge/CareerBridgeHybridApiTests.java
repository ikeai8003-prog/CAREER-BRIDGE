package com.careerbridge;

import com.careerbridge.ai.JobMatchScoreRepository;
import com.careerbridge.applications.JobApplicationRepository;
import com.careerbridge.companies.Company;
import com.careerbridge.companies.CompanyRepository;
import com.careerbridge.jobs.Job;
import com.careerbridge.jobs.JobRepository;
import com.careerbridge.profiles.Profile;
import com.careerbridge.profiles.ProfileRepository;
import com.careerbridge.recruiters.CompanyJobConfig;
import com.careerbridge.recruiters.CompanyJobConfigRepository;
import com.careerbridge.users.User;
import com.careerbridge.users.UserRepository;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.transaction.support.TransactionTemplate;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Map;

import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.greaterThanOrEqualTo;
import static org.hamcrest.Matchers.hasItem;
import static org.hamcrest.Matchers.not;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class CareerBridgeHybridApiTests {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private ProfileRepository profileRepository;

    @Autowired
    private CompanyRepository companyRepository;

    @Autowired
    private CompanyJobConfigRepository companyJobConfigRepository;

    @Autowired
    private JobRepository jobRepository;

    @Autowired
    private JobMatchScoreRepository jobMatchScoreRepository;

    @Autowired
    private JobApplicationRepository jobApplicationRepository;

    @Autowired
    private TransactionTemplate transactionTemplate;

    @Autowired
    private PasswordEncoder passwordEncoder;

    @Test
    void healthAndActuatorShouldRespondOk() throws Exception {
        mockMvc.perform(get("/api/health"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("ok"));
    }

    @Test
    void protectedRoutesShouldRejectUnauthenticatedRequests() throws Exception {
        mockMvc.perform(get("/api/profile")).andExpect(status().isUnauthorized());
        mockMvc.perform(get("/api/healthcare/patient")).andExpect(status().isUnauthorized());
        mockMvc.perform(get("/api/jobs/my/applications")).andExpect(status().isUnauthorized());
        mockMvc.perform(get("/api/admin/metrics")).andExpect(status().isUnauthorized());
        mockMvc.perform(get("/api/employer/metrics")).andExpect(status().isUnauthorized());
        mockMvc.perform(post("/api/ai/career-advice")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"query\":\"career plan\"}"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void registrationValidationEnforcesCategoryRequirements() throws Exception {
        Map<String, Object> missingPregnancyFields = Map.of(
                "email", "invalid.preg@test.com",
                "password", "Secret123!",
                "fullName", "Test Expectant",
                "role", "RETURNER",
                "lifeSituation", "PREGNANT"
        );
        mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(missingPregnancyFields)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error").value(containsString("Pregnancy stage/trimester")));
    }

    @Test
    void endToEndHybridWorkflowAndRbacChecks() throws Exception {
        // 1. Register Returner
        Map<String, Object> regReturner = Map.of(
                "email", "anita.returner@test.com",
                "password", "Password123!",
                "fullName", "Anita Returner",
                "role", "RETURNER",
                "lifeSituation", "CAREER_BREAK_RETURN",
                "previousRole", "Java Backend Engineer",
                "breakDuration", "2 years",
                "breakReason", "CHILDCARE",
                "targetRole", "Senior Java Spring Developer",
                "skills", "Java, Spring Boot, MySQL, REST API"
        );

        MvcResult retRes = mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(regReturner)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.token").isNotEmpty())
                .andExpect(content().string(not(containsString("Password123!"))))
                .andReturn();

        JsonNode retJson = objectMapper.readTree(retRes.getResponse().getContentAsString());
        String returnerToken = retJson.get("token").asText();
        String returnerId = retJson.get("user").get("id").asText();

        // 2. Verify Returner cannot access Admin or Employer endpoints or mutate lifeSituation directly
        mockMvc.perform(get("/api/admin/metrics")
                        .header("Authorization", "Bearer " + returnerToken))
                .andExpect(status().isForbidden());

        mockMvc.perform(get("/api/employer/metrics")
                        .header("Authorization", "Bearer " + returnerToken))
                .andExpect(status().isForbidden());

        mockMvc.perform(put("/api/profile")
                        .header("Authorization", "Bearer " + returnerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"lifeSituation\":\"EMPLOYER\"}"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.error").value(containsString("Support & Change Request Ticket")));

        // 3. Register Employer & Post Returnship Job
        Map<String, Object> regEmployer = Map.of(
                "email", "hr@acme-return.com",
                "password", "Employer123!",
                "fullName", "HR Lead",
                "role", "EMPLOYER",
                "lifeSituation", "EMPLOYER",
                "companyName", "Acme Returnships Ltd"
        );
        MvcResult empRes = mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(regEmployer)))
                .andExpect(status().isCreated())
                .andReturn();
        JsonNode empJson = objectMapper.readTree(empRes.getResponse().getContentAsString());
        String employerToken = empJson.get("token").asText();
        String employerId = empJson.get("user").get("id").asText();

        Company empCompany = companyRepository.findByOwnerUserId(employerId).orElseThrow();
        empCompany.setVerificationStatus("VERIFIED");
        empCompany = companyRepository.save(empCompany);

        CompanyJobConfig roleCfg = new CompanyJobConfig();
        roleCfg.setCompanyId(empCompany.getId());
        roleCfg.setConfigType("JOB_ROLE");
        roleCfg.setName("Backend Engineering");
        roleCfg.setIsActive(true);
        companyJobConfigRepository.save(roleCfg);

        CompanyJobConfig titleCfg = new CompanyJobConfig();
        titleCfg.setCompanyId(empCompany.getId());
        titleCfg.setConfigType("JOB_TITLE");
        titleCfg.setName("Spring Boot Returnship Engineer");
        titleCfg.setIsActive(true);
        companyJobConfigRepository.save(titleCfg);

        Map<String, Object> newJob = Map.of(
                "jobRole", "Backend Engineering",
                "title", "Spring Boot Returnship Engineer",
                "description", "Build scalable Java Spring Boot and Python FastAPI hybrid microservices.",
                "requiredSkills", "Java, Spring Boot, MySQL, Python",
                "location", "Bengaluru (Hybrid)",
                "workMode", "HYBRID"
        );
        MvcResult jobRes = mockMvc.perform(post("/api/employer/jobs")
                        .header("Authorization", "Bearer " + employerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(newJob)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.job.title").value("Spring Boot Returnship Engineer"))
                .andReturn();
        String jobId = objectMapper.readTree(jobRes.getResponse().getContentAsString()).get("job").get("id").asText();

        // 4. Returner uploads Resume, invokes AI Parse & AI Job Recommendations, then applies
        MockMultipartFile resumeFile = new MockMultipartFile(
                "file",
                "anita_resume.txt",
                "text/plain",
                "Anita Returner Senior Java Spring Boot MySQL Docker Kubernetes REST API Developer with 5 years experience"
                        .getBytes(StandardCharsets.UTF_8)
        );
        MvcResult uploadRes = mockMvc.perform(multipart("/api/uploads")
                        .file(resumeFile)
                        .param("category", "resume")
                        .header("Authorization", "Bearer " + returnerToken))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.document.id").isNotEmpty())
                .andReturn();
        String resumeDocId = objectMapper.readTree(uploadRes.getResponse().getContentAsString()).get("document").get("id").asText();

        mockMvc.perform(post("/api/ai/parse-resume")
                        .header("Authorization", "Bearer " + returnerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"resumeDocumentId\":\"" + resumeDocId + "\",\"mergeSkills\":true}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.extractedSkills.length()").value(greaterThanOrEqualTo(1)));

        mockMvc.perform(get("/api/ai/recommended-jobs")
                        .header("Authorization", "Bearer " + returnerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.recommendations[0].jobId").value(jobId));

        mockMvc.perform(post("/api/jobs/" + jobId + "/apply")
                        .header("Authorization", "Bearer " + returnerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"coverLetter\":\"Excited to rejoin tech!\",\"includePassport\":true}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.application.status").value("APPLIED"));

        // 5. Employer ranks applicants via AI endpoint
        mockMvc.perform(get("/api/ai/jobs/" + jobId + "/rank-candidates")
                        .header("Authorization", "Bearer " + employerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.rankedCandidates[0].userId").value(returnerId));

        // 6. Maternal Healthcare authenticated workflow
        mockMvc.perform(post("/api/healthcare/enroll")
                        .header("Authorization", "Bearer " + returnerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"gestationalWeeks\":22,\"bloodGroup\":\"O+\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.patient.isEnrolled").value(true))
                .andExpect(jsonPath("$.patient.trimester").value("Second Trimester"));

        // enrolling never invents medicines, vitals, a diet plan or an adherence score
        mockMvc.perform(get("/api/healthcare/patient").header("Authorization", "Bearer " + returnerToken))
                .andExpect(status().isOk())
                .andExpect(content().string(not(containsString("Autrin"))))
                .andExpect(content().string(not(containsString("118/76"))))
                .andExpect(content().string(not(containsString("cephalic"))))
                .andExpect(content().string(not(containsString("\"adherenceScore\":96"))));
        mockMvc.perform(post("/api/healthcare/enroll").header("Authorization", "Bearer " + returnerToken)
                .contentType(MediaType.APPLICATION_JSON).content("{}")).andExpect(status().isBadRequest());

        // 7. Create Admin directly & test Admin login + Ticket Approval workflow
        User admin = new User();
        admin.setEmail("admin.test@careerbridge.com");
        admin.setPassword(passwordEncoder.encode("AdminPass123!"));
        admin.setRole("ADMIN");
        admin.setStatus("ACTIVE");
        userRepository.save(admin);

        MvcResult adminLoginRes = mockMvc.perform(post("/api/auth/admin-login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"admin.test@careerbridge.com\",\"password\":\"AdminPass123!\"}"))
                .andExpect(status().isOk())
                .andReturn();
        String adminToken = objectMapper.readTree(adminLoginRes.getResponse().getContentAsString()).get("token").asText();

        MvcResult ticketRes = mockMvc.perform(post("/api/tickets")
                        .header("Authorization", "Bearer " + returnerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"category\":\"CHANGE_JOURNEY_STAGE\",\"requestedValue\":\"MATERNITY_LEAVE\",\"reason\":\"Transitioning stage for verification.\"}"))
                .andExpect(status().isCreated())
                .andReturn();
        String ticketId = objectMapper.readTree(ticketRes.getResponse().getContentAsString()).get("ticket").get("id").asText();

        mockMvc.perform(patch("/api/admin/tickets/" + ticketId)
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"status\":\"APPROVED\",\"adminResponse\":\"Verified and updated.\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.ticket.status").value("APPROVED"));

        mockMvc.perform(post("/api/admin/users/" + employerId + "/verify-recruiter")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"action\":\"APPROVE\",\"remarks\":\"Verified domain\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.company.verificationStatus").value("VERIFIED"));

        mockMvc.perform(get("/api/admin/metrics")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.metrics.totalUsers").value(greaterThanOrEqualTo(3)));

        // Isolate test job data cleanly after assertions
        transactionTemplate.executeWithoutResult(status -> {
            jobMatchScoreRepository.deleteByJobId(jobId);
            jobApplicationRepository.deleteByJobId(jobId);
            jobRepository.deleteByEmployerId(employerId);
        });
    }

    @Test
    void demoLoginShouldAuthenticateFrontendPayloads() throws Exception {
        mockMvc.perform(post("/api/auth/demo-login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"role\":\"RETURNER\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.token").isNotEmpty())
                .andExpect(jsonPath("$.user.email").value("priya.sharma@example.com"));

        mockMvc.perform(post("/api/auth/demo-login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"role\":\"RETURNER\",\"journey\":\"PREGNANT\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.user.email").value("ananya.rao@example.com"));

        mockMvc.perform(post("/api/auth/demo-login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"role\":\"EMPLOYER\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.user.email").value("recruiter.sarah@innovatetech.com"));

        mockMvc.perform(post("/api/auth/demo-login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"role\":\"ADMIN\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.user.email").value("admin.elena@careerbridge.org"));
    }

    @Test
    void frontendRouteAliasesShouldWorkAcrossPortals() throws Exception {
        MvcResult adminRes = mockMvc.perform(post("/api/auth/demo-login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"role\":\"ADMIN\"}"))
                .andExpect(status().isOk())
                .andReturn();
        String adminToken = objectMapper.readTree(adminRes.getResponse().getContentAsString()).get("token").asText();

        MvcResult empRes = mockMvc.perform(post("/api/auth/demo-login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"role\":\"EMPLOYER\"}"))
                .andExpect(status().isOk())
                .andReturn();
        var empJson = objectMapper.readTree(empRes.getResponse().getContentAsString());
        String empToken = empJson.get("token").asText();
        String empId = empJson.get("user").get("id").asText();

        MvcResult retRes = mockMvc.perform(post("/api/auth/demo-login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"role\":\"RETURNER\"}"))
                .andExpect(status().isOk())
                .andReturn();
        var retJson = objectMapper.readTree(retRes.getResponse().getContentAsString());
        String retToken = retJson.get("token").asText();
        String retId = retJson.get("user").get("id").asText();

        mockMvc.perform(put("/api/admin/recruiters/" + empId + "/verify")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"status\":\"VERIFIED\",\"reason\":\"Verified corporate registration\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("VERIFIED"))
                .andExpect(jsonPath("$.recruiter.id").value(empId));

        mockMvc.perform(get("/api/admin/journey-audit")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.history").isArray());

        mockMvc.perform(get("/api/admin/healthcare/facilities")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.facilities").isArray());

        mockMvc.perform(get("/api/employer/candidates/" + retId + "/passport")
                        .header("Authorization", "Bearer " + empToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.candidate.id").value(retId));

        mockMvc.perform(get("/api/referrals/my-referrals")
                        .header("Authorization", "Bearer " + retToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.referrals").isArray());

        mockMvc.perform(get("/api/tickets/my-tickets")
                        .header("Authorization", "Bearer " + retToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.tickets").isArray());

        mockMvc.perform(get("/api/finance/savings")
                        .header("Authorization", "Bearer " + retToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.goals").isArray());

        mockMvc.perform(get("/api/healthcare/status")
                        .header("Authorization", "Bearer " + retToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.patient").exists());

        mockMvc.perform(get("/api/profile")
                        .header("Authorization", "Bearer " + retToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.profile.userId").value(retId));

        mockMvc.perform(post("/api/ai/chat")
                        .header("Authorization", "Bearer " + retToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"message\":\"How do I explain my career gap?\",\"history\":[]}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.response").isNotEmpty());
    }

    @Test
    void recommendedJobsExcludesExpiredInactiveAndIneligibleJobsPreservingRanking() throws Exception {
        String sfx = String.valueOf(System.nanoTime());

        User candidate = new User();
        candidate.setEmail("rec-cand-" + sfx + "@test.local");
        candidate.setPassword(passwordEncoder.encode("Pass@1234"));
        candidate.setRole("RETURNER");
        candidate.setStatus("ACTIVE");
        candidate = userRepository.save(candidate);

        Profile candProfile = new Profile();
        candProfile.setUserId(candidate.getId());
        candProfile.setFullName("Riya Recommender");
        candProfile.setLifeSituation("CAREER_BREAK_RETURN");
        candProfile.setTargetRole("Backend Engineer");
        candProfile.setSkills("Java, Spring Boot, MySQL, Docker");
        profileRepository.save(candProfile);

        User verifiedEmployer = new User();
        verifiedEmployer.setEmail("rec-emp-ver-" + sfx + "@test.local");
        verifiedEmployer.setPassword(passwordEncoder.encode("Pass@1234"));
        verifiedEmployer.setRole("EMPLOYER");
        verifiedEmployer.setStatus("ACTIVE");
        verifiedEmployer = userRepository.save(verifiedEmployer);

        Company verifiedCompany = new Company();
        verifiedCompany.setOwnerUserId(verifiedEmployer.getId());
        verifiedCompany.setName("Verified Tech Corp " + sfx);
        verifiedCompany.setIndustry("Technology");
        verifiedCompany.setVerificationStatus("VERIFIED");
        verifiedCompany.setProfileApprovalStatus("APPROVED");
        verifiedCompany = companyRepository.save(verifiedCompany);

        User unapprovedEmployer = new User();
        unapprovedEmployer.setEmail("rec-emp-pend-" + sfx + "@test.local");
        unapprovedEmployer.setPassword(passwordEncoder.encode("Pass@1234"));
        unapprovedEmployer.setRole("EMPLOYER");
        unapprovedEmployer.setStatus("ACTIVE");
        unapprovedEmployer = userRepository.save(unapprovedEmployer);

        Company unapprovedCompany = new Company();
        unapprovedCompany.setOwnerUserId(unapprovedEmployer.getId());
        unapprovedCompany.setName("Pending Review Corp " + sfx);
        unapprovedCompany.setIndustry("Technology");
        unapprovedCompany.setVerificationStatus("PENDING");
        unapprovedCompany.setProfileApprovalStatus("PENDING_APPROVAL");
        unapprovedCompany = companyRepository.save(unapprovedCompany);

        try {
            // Ineligible 1: Expired job with 100% single-skill match
            Job expiredJob = new Job();
            expiredJob.setEmployerId(verifiedEmployer.getId());
            expiredJob.setCompanyId(verifiedCompany.getId());
            expiredJob.setCompanyName(verifiedCompany.getName());
            expiredJob.setTitle("Expired Legacy Java Role " + sfx);
            expiredJob.setDescription("Expired role");
            expiredJob.setRequiredSkills("Java");
            expiredJob.setLocation("Bengaluru");
            expiredJob.setStatus("ACTIVE");
            expiredJob.setApplicationDeadline(Instant.now().minus(2, ChronoUnit.DAYS));
            expiredJob = jobRepository.save(expiredJob);

            // Ineligible 2..5: Non-active statuses (INACTIVE, DRAFT, PAUSED, ARCHIVED, DELETED)
            for (String badStatus : List.of("INACTIVE", "DRAFT", "PAUSED", "ARCHIVED", "DELETED")) {
                Job badJob = new Job();
                badJob.setEmployerId(verifiedEmployer.getId());
                badJob.setCompanyId(verifiedCompany.getId());
                badJob.setCompanyName(verifiedCompany.getName());
                badJob.setTitle(badStatus + " Legacy Role " + sfx);
                badJob.setDescription("Should never be recommended");
                badJob.setRequiredSkills("Java");
                badJob.setLocation("Remote");
                badJob.setStatus(badStatus);
                jobRepository.save(badJob);
            }

            // Ineligible 6: Unapproved company active job
            Job unapprovedCoJob = new Job();
            unapprovedCoJob.setEmployerId(unapprovedEmployer.getId());
            unapprovedCoJob.setCompanyId(unapprovedCompany.getId());
            unapprovedCoJob.setCompanyName(unapprovedCompany.getName());
            unapprovedCoJob.setTitle("Unapproved Company Java Role " + sfx);
            unapprovedCoJob.setDescription("Pending company");
            unapprovedCoJob.setRequiredSkills("Java");
            unapprovedCoJob.setLocation("Mumbai");
            unapprovedCoJob.setStatus("ACTIVE");
            jobRepository.save(unapprovedCoJob);

            // Eligible lower-match job (2/4 skills -> 50%)
            Job lowerMatchJob = new Job();
            lowerMatchJob.setEmployerId(verifiedEmployer.getId());
            lowerMatchJob.setCompanyId(verifiedCompany.getId());
            lowerMatchJob.setCompanyName(verifiedCompany.getName());
            lowerMatchJob.setTitle("Polyglot Backend Returnship " + sfx);
            lowerMatchJob.setDescription("Multi-stack engineering");
            lowerMatchJob.setRequiredSkills("Java, Spring Boot, Rust, Scala");
            lowerMatchJob.setLocation("Hyderabad");
            lowerMatchJob.setStatus("ACTIVE");
            lowerMatchJob.setApplicationDeadline(Instant.now().plus(20, ChronoUnit.DAYS));
            lowerMatchJob = jobRepository.save(lowerMatchJob);

            // Eligible top-match job (2/2 skills -> 98%)
            Job topMatchJob = new Job();
            topMatchJob.setEmployerId(verifiedEmployer.getId());
            topMatchJob.setCompanyId(verifiedCompany.getId());
            topMatchJob.setCompanyName(verifiedCompany.getName());
            topMatchJob.setTitle("Spring Boot Backend Lead " + sfx);
            topMatchJob.setDescription("Core Spring Boot returnship");
            topMatchJob.setRequiredSkills("Java, Spring Boot");
            topMatchJob.setLocation("Bengaluru");
            topMatchJob.setStatus("ACTIVE");
            topMatchJob.setApplicationDeadline(Instant.now().plus(20, ChronoUnit.DAYS));
            topMatchJob = jobRepository.save(topMatchJob);

            MvcResult loginRes = mockMvc.perform(post("/api/auth/login")
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(objectMapper.writeValueAsString(Map.of(
                                    "email", candidate.getEmail(),
                                    "password", "Pass@1234"
                            ))))
                    .andExpect(status().isOk())
                    .andReturn();
            String token = objectMapper.readTree(loginRes.getResponse().getContentAsString()).get("token").asText();

            mockMvc.perform(get("/api/ai/recommended-jobs")
                            .header("Authorization", "Bearer " + token))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.recommendations[0].jobId").value(topMatchJob.getId()))
                    .andExpect(jsonPath("$.recommendations[1].jobId").value(lowerMatchJob.getId()))
                    .andExpect(jsonPath("$.recommendations[*].jobId", hasItem(topMatchJob.getId())))
                    .andExpect(jsonPath("$.recommendations[*].jobId", hasItem(lowerMatchJob.getId())))
                    .andExpect(jsonPath("$.recommendations[*].jobId", not(hasItem(expiredJob.getId()))))
                    .andExpect(jsonPath("$.recommendations[*].jobId", not(hasItem(unapprovedCoJob.getId()))))
                    .andExpect(jsonPath("$.recommendations[*].title", not(hasItem("INACTIVE Legacy Role " + sfx))))
                    .andExpect(jsonPath("$.recommendations[*].title", not(hasItem("DRAFT Legacy Role " + sfx))))
                    .andExpect(jsonPath("$.recommendations[*].title", not(hasItem("PAUSED Legacy Role " + sfx))))
                    .andExpect(jsonPath("$.recommendations[*].title", not(hasItem("ARCHIVED Legacy Role " + sfx))))
                    .andExpect(jsonPath("$.recommendations[*].title", not(hasItem("DELETED Legacy Role " + sfx))));
        } finally {
            String candId = candidate.getId();
            String empVerId = verifiedEmployer.getId();
            String empPendId = unapprovedEmployer.getId();
            transactionTemplate.executeWithoutResult(status -> {
                jobMatchScoreRepository.deleteByUserId(candId);
                jobRepository.deleteByEmployerId(empVerId);
                jobRepository.deleteByEmployerId(empPendId);
            });
        }
    }
}

    @Test
    void financeBudgetIsNullUntilUserCreatesOne() throws Exception {
        Map<String, Object> reg = Map.of(
                "email", "budget.empty@test.com",
                "password", "Password123!",
                "fullName", "Budget Empty",
                "role", "RETURNER",
                "lifeSituation", "CAREER_BREAK_RETURN",
                "previousRole", "Analyst",
                "breakDuration", "1 year",
                "breakReason", "CHILDCARE",
                "targetRole", "Data Analyst",
                "skills", "SQL, Excel"
        );
        MvcResult res = mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(reg)))
                .andExpect(status().isCreated()).andReturn();
        String token = objectMapper.readTree(res.getResponse().getContentAsString()).get("token").asText();

        // No fabricated placeholder budget for a new user
        mockMvc.perform(get("/api/finance/budget").header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.hasBudget").value(false))
                .andExpect(jsonPath("$.budget").doesNotExist())
                .andExpect(jsonPath("$.summary.totalIncome").value(0.0));
        // Calling GET again must still not have persisted anything
        mockMvc.perform(get("/api/finance/budget").header("Authorization", "Bearer " + token))
                .andExpect(jsonPath("$.hasBudget").value(false));

        // After the user saves a budget, it is returned with only their values
        mockMvc.perform(post("/api/finance/budget").header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"expectedReturnSalary\": 5000}"))
                .andExpect(status().isOk());
        mockMvc.perform(get("/api/finance/budget").header("Authorization", "Bearer " + token))
                .andExpect(jsonPath("$.hasBudget").value(true))
                .andExpect(jsonPath("$.budget.expectedReturnSalary").value(5000.0))
                .andExpect(jsonPath("$.budget.childcareExpense").value(0.0))
                .andExpect(jsonPath("$.summary.totalIncome").value(5000.0));
    }

    @Test
    void agentGatewayRequiresAuthAndValidatesInput() throws Exception {
        mockMvc.perform(post("/api/agents/career/chat").contentType(MediaType.APPLICATION_JSON).content("{\"message\":\"hi\"}"))
                .andExpect(status().isUnauthorized());

        MvcResult res = mockMvc.perform(post("/api/auth/demo-login").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"role\":\"RETURNER\"}"))
                .andExpect(status().isOk()).andReturn();
        String token = objectMapper.readTree(res.getResponse().getContentAsString()).get("token").asText();

        mockMvc.perform(get("/api/agents/unknown/history").header("Authorization", "Bearer " + token))
                .andExpect(status().isNotFound());
        mockMvc.perform(post("/api/agents/career/chat").header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON).content("{\"message\":\"   \"}"))
                .andExpect(status().isBadRequest());
        // AI service is not running in tests -> clear 503, never a fake answer
        mockMvc.perform(post("/api/agents/career/chat").header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON).content("{\"message\":\"hello\"}"))
                .andExpect(status().isServiceUnavailable());
        // the finance assistant is not connected to the app (kept as standalone code)
        mockMvc.perform(get("/api/agents/finance/history").header("Authorization", "Bearer " + token))
                .andExpect(status().isNotFound());
    }

    @Test
    void careerQuizGradingRequiresAuthAndValidAnswers() throws Exception {
        mockMvc.perform(post("/api/agents/career/quiz/q1/grade").contentType(MediaType.APPLICATION_JSON).content("{\"answers\":[0]}"))
                .andExpect(status().isUnauthorized());
        String token = objectMapper.readTree(mockMvc.perform(post("/api/auth/demo-login").contentType(MediaType.APPLICATION_JSON)
                .content("{\"role\":\"RETURNER\"}")).andReturn().getResponse().getContentAsString()).get("token").asText();
        mockMvc.perform(post("/api/agents/career/quiz/q1/grade").header("Authorization", "Bearer " + token)
                .contentType(MediaType.APPLICATION_JSON).content("{\"answers\":[7]}")).andExpect(status().isBadRequest());
        mockMvc.perform(post("/api/agents/career/quiz/q1/grade").header("Authorization", "Bearer " + token)
                .contentType(MediaType.APPLICATION_JSON).content("{\"answers\":[1,2]}")).andExpect(status().isServiceUnavailable());
    }

    @Test
    void agentStreamRequiresAuthAndReportsAiDown() throws Exception {
        mockMvc.perform(post("/api/agents/career/stream").contentType(MediaType.APPLICATION_JSON).content("{\"message\":\"hi\"}"))
                .andExpect(status().isUnauthorized());
        String token = objectMapper.readTree(mockMvc.perform(post("/api/auth/demo-login").contentType(MediaType.APPLICATION_JSON)
                .content("{\"role\":\"RETURNER\"}")).andReturn().getResponse().getContentAsString()).get("token").asText();
        mockMvc.perform(post("/api/agents/career/stream").header("Authorization", "Bearer " + token)
                .contentType(MediaType.APPLICATION_JSON).content("{\"message\":\"  \"}")).andExpect(status().isBadRequest());
        mockMvc.perform(post("/api/agents/career/stream").header("Authorization", "Bearer " + token)
                .contentType(MediaType.APPLICATION_JSON).content("{\"message\":\"hello\"}")).andExpect(status().isServiceUnavailable());
    }
}
