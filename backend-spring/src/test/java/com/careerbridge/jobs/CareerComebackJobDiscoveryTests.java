package com.careerbridge.jobs;

import com.careerbridge.applications.JobApplicationRepository;
import com.careerbridge.companies.Company;
import com.careerbridge.companies.CompanyRepository;
import com.careerbridge.profiles.Profile;
import com.careerbridge.profiles.ProfileRepository;
import com.careerbridge.users.User;
import com.careerbridge.users.UserRepository;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.transaction.support.TransactionTemplate;
import tools.jackson.databind.ObjectMapper;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Map;

import static org.hamcrest.Matchers.hasItem;
import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.not;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class CareerComebackJobDiscoveryTests {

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
    private JobRepository jobRepository;

    @Autowired
    private JobApplicationRepository jobApplicationRepository;

    @Autowired
    private SavedJobRepository savedJobRepository;

    @Autowired
    private TransactionTemplate transactionTemplate;

    @Autowired
    private PasswordEncoder passwordEncoder;

    private User seedUser(String email, String role, String fullName) {
        User u = new User();
        u.setEmail(email);
        u.setPassword(passwordEncoder.encode("Pass@1234"));
        u.setRole(role);
        u.setStatus("ACTIVE");
        u.setPhoneVerified(true);
        u.setMustChangePassword(false);
        u = userRepository.save(u);

        Profile p = new Profile();
        p.setUserId(u.getId());
        p.setFullName(fullName);
        profileRepository.save(p);
        return u;
    }

    private Company seedCompany(User owner, String companyName, String verificationStatus) {
        Company c = new Company();
        c.setOwnerUserId(owner.getId());
        c.setName(companyName);
        c.setIndustry("Technology");
        c.setVerificationStatus(verificationStatus);
        c.setProfileApprovalStatus("VERIFIED".equalsIgnoreCase(verificationStatus) ? "APPROVED" : "PENDING_APPROVAL");
        return companyRepository.save(c);
    }

    private String login(String email) throws Exception {
        MvcResult res = mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "email", email,
                                "password", "Pass@1234"
                        ))))
                .andExpect(status().isOk())
                .andReturn();
        return objectMapper.readTree(res.getResponse().getContentAsString()).get("token").asText();
    }

    @Test
    void fullEndToEndRecruiterPublishToCandidateDiscoveryFilterSaveAndApply() throws Exception {
        String suffix = String.valueOf(System.nanoTime());

        // 1. Seed Recruiter A (VERIFIED), Recruiter B (VERIFIED), Recruiter C (PENDING), and Candidate (RETURNER)
        User recruiterA = seedUser("rec-a-" + suffix + "@test.local", "EMPLOYER", "Recruiter Alpha");
        Company companyA = seedCompany(recruiterA, "TechNova Systems " + suffix, "VERIFIED");

        User recruiterB = seedUser("rec-b-" + suffix + "@test.local", "EMPLOYER", "Recruiter Beta");
        Company companyB = seedCompany(recruiterB, "CloudMatrix Labs " + suffix, "VERIFIED");

        User recruiterC = seedUser("rec-c-" + suffix + "@test.local", "EMPLOYER", "Recruiter Gamma");
        Company companyC = seedCompany(recruiterC, "Unapproved Stealth " + suffix, "PENDING");

        User candidate = seedUser("cand-" + suffix + "@test.local", "RETURNER", "Ananya Returner");

        try {
        String tokenA = login(recruiterA.getEmail());
        String tokenB = login(recruiterB.getEmail());
        String tokenCand = login(candidate.getEmail());

        // Configure Roles & Titles for Recruiter A & B
        for (Map<String, String> item : List.of(
                Map.of("configType", "JOB_ROLE", "name", "Software Engineering"),
                Map.of("configType", "JOB_TITLE", "name", "Java Developer"),
                Map.of("configType", "JOB_TITLE", "name", "Draft Architect"),
                Map.of("configType", "JOB_TITLE", "name", "Paused QA Engineer")
        )) {
            mockMvc.perform(post("/api/employer/job-configs")
                            .header("Authorization", "Bearer " + tokenA)
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(objectMapper.writeValueAsString(item)))
                    .andExpect(status().isCreated());
        }

        for (Map<String, String> item : List.of(
                Map.of("configType", "JOB_ROLE", "name", "Analytics"),
                Map.of("configType", "JOB_TITLE", "name", "Cloud Data Analyst")
        )) {
            mockMvc.perform(post("/api/employer/job-configs")
                            .header("Authorization", "Bearer " + tokenB)
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(objectMapper.writeValueAsString(item)))
                    .andExpect(status().isCreated());
        }

        // 2. Recruiter A publishes Java Developer (ACTIVE), saves a DRAFT job, and creates a PAUSED job
        MvcResult javaJobRes = mockMvc.perform(post("/api/employer/jobs")
                        .header("Authorization", "Bearer " + tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.ofEntries(
                                Map.entry("jobRole", "Software Engineering"),
                                Map.entry("title", "Java Developer"),
                                Map.entry("department", "Backend Platform"),
                                Map.entry("description", "<p>Build resilient Spring Boot microservices with structured returner mentorship.</p>"),
                                Map.entry("requiredSkills", "Java, Spring Boot, MySQL"),
                                Map.entry("location", "Bengaluru"),
                                Map.entry("workMode", "REMOTE"),
                                Map.entry("employmentType", "FULL_TIME"),
                                Map.entry("isReturnship", false),
                                Map.entry("careerBreakFriendly", true),
                                Map.entry("minExperienceYears", 3),
                                Map.entry("salaryRange", "14 - 20 LPA"),
                                Map.entry("applicationDeadline", Instant.now().plus(30, ChronoUnit.DAYS).toString().substring(0, 10))
                        ))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.job.status").value("ACTIVE"))
                .andExpect(jsonPath("$.job.companyName").value(companyA.getName()))
                .andReturn();
        String javaJobId = objectMapper.readTree(javaJobRes.getResponse().getContentAsString()).path("job").get("id").asText();

        MvcResult draftJobRes = mockMvc.perform(post("/api/employer/jobs")
                        .header("Authorization", "Bearer " + tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "jobRole", "Software Engineering",
                                "title", "Draft Architect",
                                "description", "<p>Unpublished architecture role draft for future quarter.</p>",
                                "requiredSkills", "Java, Architecture",
                                "location", "Pune",
                                "status", "DRAFT"
                        ))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.job.status").value("DRAFT"))
                .andReturn();
        String draftJobId = objectMapper.readTree(draftJobRes.getResponse().getContentAsString()).path("job").get("id").asText();

        MvcResult pausedJobRes = mockMvc.perform(post("/api/employer/jobs")
                        .header("Authorization", "Bearer " + tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "jobRole", "Software Engineering",
                                "title", "Paused QA Engineer",
                                "description", "<p>Paused QA role.</p>",
                                "requiredSkills", "Selenium, JUnit",
                                "location", "Chennai"
                        ))))
                .andExpect(status().isCreated())
                .andReturn();
        String pausedJobId = objectMapper.readTree(pausedJobRes.getResponse().getContentAsString()).path("job").get("id").asText();
        mockMvc.perform(put("/api/employer/jobs/" + pausedJobId + "/status")
                        .header("Authorization", "Bearer " + tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"status\":\"PAUSED\"}"))
                .andExpect(status().isOk());

        // Expired active job
        Job expiredJob = new Job();
        expiredJob.setEmployerId(recruiterA.getId());
        expiredJob.setCompanyId(companyA.getId());
        expiredJob.setCompanyName(companyA.getName());
        expiredJob.setJobRole("Software Engineering");
        expiredJob.setTitle("Expired Legacy Engineer");
        expiredJob.setDescription("<p>Expired deadline job.</p>");
        expiredJob.setRequiredSkills("Java");
        expiredJob.setLocation("Delhi");
        expiredJob.setStatus("ACTIVE");
        expiredJob.setApplicationDeadline(Instant.now().minus(2, ChronoUnit.DAYS));
        jobRepository.save(expiredJob);

        // Unapproved company job directly in DB
        Job unapprovedJob = new Job();
        unapprovedJob.setEmployerId(recruiterC.getId());
        unapprovedJob.setCompanyId(companyC.getId());
        unapprovedJob.setCompanyName(companyC.getName());
        unapprovedJob.setJobRole("Engineering");
        unapprovedJob.setTitle("Hidden Pending Company Role");
        unapprovedJob.setDescription("<p>Should stay hidden until company is approved.</p>");
        unapprovedJob.setRequiredSkills("Python");
        unapprovedJob.setLocation("Mumbai");
        unapprovedJob.setStatus("ACTIVE");
        jobRepository.save(unapprovedJob);

        // 3. Recruiter B publishes Cloud Data Analyst with null optional fields & part-time availability
        mockMvc.perform(post("/api/employer/jobs")
                        .header("Authorization", "Bearer " + tokenB)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.ofEntries(
                                Map.entry("jobRole", "Analytics"),
                                Map.entry("title", "Cloud Data Analyst"),
                                Map.entry("department", "Data Analytics"),
                                Map.entry("description", "<p>Analyze cloud telemetry and build dashboards.</p>"),
                                Map.entry("requiredSkills", "SQL, BigQuery"),
                                Map.entry("location", "Hyderabad"),
                                Map.entry("workMode", "HYBRID"),
                                Map.entry("employmentType", "FULL_TIME"),
                                Map.entry("partTimeAvailable", true),
                                Map.entry("isReturnship", false),
                                Map.entry("minExperienceYears", 6),
                                Map.entry("salaryRange", "22 LPA")
                        ))))
                .andExpect(status().isCreated());

        // 4. Candidate queries /api/jobs: sees Company A + Company B published jobs, excludes Draft, Paused, Expired, Unapproved Company
        mockMvc.perform(get("/api/jobs?limit=100")
                        .header("Authorization", "Bearer " + tokenCand))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.jobs[*].title", hasItem("Java Developer")))
                .andExpect(jsonPath("$.jobs[*].title", hasItem("Cloud Data Analyst")))
                .andExpect(jsonPath("$.jobs[*].title", not(hasItem("Draft Architect"))))
                .andExpect(jsonPath("$.jobs[*].title", not(hasItem("Paused QA Engineer"))))
                .andExpect(jsonPath("$.jobs[*].title", not(hasItem("Expired Legacy Engineer"))))
                .andExpect(jsonPath("$.jobs[*].title", not(hasItem("Hidden Pending Company Role"))));

        // 5. Verify both ?q= and ?search= plus filters work accurately
        mockMvc.perform(get("/api/jobs?q=Java&workMode=REMOTE&department=Backend&location=Bengaluru&careerBreakFriendly=true")
                        .header("Authorization", "Bearer " + tokenCand))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.jobs", hasSize(1)))
                .andExpect(jsonPath("$.jobs[0].title").value("Java Developer"))
                .andExpect(jsonPath("$.jobs[0].companyName").value(companyA.getName()));

        mockMvc.perform(get("/api/jobs?search=Analyst&partTimeAvailable=true&experienceLevel=SENIOR&salaryRange=22")
                        .header("Authorization", "Bearer " + tokenCand))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.jobs", hasSize(1)))
                .andExpect(jsonPath("$.jobs[0].title").value("Cloud Data Analyst"))
                .andExpect(jsonPath("$.jobs[0].companyName").value(companyB.getName()));

        // 6. Candidate cannot view Draft job via detail API, while publishing Draft makes it visible
        mockMvc.perform(get("/api/jobs/" + draftJobId)
                        .header("Authorization", "Bearer " + tokenCand))
                .andExpect(status().isNotFound());

        mockMvc.perform(put("/api/employer/jobs/" + draftJobId + "/status")
                        .header("Authorization", "Bearer " + tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"status\":\"ACTIVE\"}"))
                .andExpect(status().isOk());

        mockMvc.perform(get("/api/jobs/" + draftJobId)
                        .header("Authorization", "Bearer " + tokenCand))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.job.title").value("Draft Architect"));

        // 7. Candidate saves and applies to Java Developer -> Recruiter A receives applicant record
        mockMvc.perform(post("/api/jobs/" + javaJobId + "/save")
                        .header("Authorization", "Bearer " + tokenCand))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.saved").value(true));

        mockMvc.perform(get("/api/jobs/my/saved")
                        .header("Authorization", "Bearer " + tokenCand))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.savedJobs[0].jobId").value(javaJobId))
                .andExpect(jsonPath("$.savedJobs[0].job.title").value("Java Developer"));

        mockMvc.perform(post("/api/jobs/" + javaJobId + "/apply")
                        .header("Authorization", "Bearer " + tokenCand)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"coverLetter\":\"Ready to resume backend Java work!\",\"includePassport\":true}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.application.status").value("APPLIED"));

        // Duplicate apply blocked cleanly
        mockMvc.perform(post("/api/jobs/" + javaJobId + "/apply")
                        .header("Authorization", "Bearer " + tokenCand)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"coverLetter\":\"Duplicate\"}"))
                .andExpect(status().isConflict());

        // Candidate sees enriched job in My Applications, Recruiter A sees candidate in applicants
        mockMvc.perform(get("/api/jobs/my/applications")
                        .header("Authorization", "Bearer " + tokenCand))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.applications[0].job.title").value("Java Developer"))
                .andExpect(jsonPath("$.applications[0].job.companyName").value(companyA.getName()));

        mockMvc.perform(get("/api/employer/jobs/" + javaJobId + "/applicants")
                        .header("Authorization", "Bearer " + tokenA))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.applicants", hasSize(1)))
                .andExpect(jsonPath("$.applicants[0].user.email").value(candidate.getEmail()));
        } finally {
            transactionTemplate.executeWithoutResult(status -> {
                for (User emp : List.of(recruiterA, recruiterB, recruiterC)) {
                    for (Job j : jobRepository.findByEmployerIdOrderByCreatedAtDesc(emp.getId())) {
                        jobApplicationRepository.deleteByJobId(j.getId());
                        savedJobRepository.deleteByJobId(j.getId());
                    }
                    jobRepository.deleteByEmployerId(emp.getId());
                }
            });
        }
    }
}
