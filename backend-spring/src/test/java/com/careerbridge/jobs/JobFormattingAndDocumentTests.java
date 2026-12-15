package com.careerbridge.jobs;

import com.careerbridge.companies.Company;
import com.careerbridge.companies.CompanyRepository;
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
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

import java.io.ByteArrayOutputStream;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Map;
import java.util.zip.ZipEntry;
import java.util.zip.ZipOutputStream;

import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.not;
import static org.hamcrest.Matchers.nullValue;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class JobFormattingAndDocumentTests {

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
    private PasswordEncoder passwordEncoder;

    private String seedUserAndLogin(String email, String role, String fullName) throws Exception {
        if (userRepository.findByEmailIgnoreCase(email).isEmpty()) {
            User user = new User();
            user.setEmail(email);
            user.setPassword(passwordEncoder.encode("Pass@1234"));
            user.setRole(role);
            user.setStatus("ACTIVE");
            user.setPhoneVerified(true);
            user.setMustChangePassword(false);
            user = userRepository.save(user);

            Profile p = new Profile();
            p.setUserId(user.getId());
            p.setFullName(fullName);
            profileRepository.save(p);

            if ("EMPLOYER".equals(role)) {
                Company company = new Company();
                company.setOwnerUserId(user.getId());
                company.setName("Horizon Tech");
                company.setIndustry("Cloud & Engineering");
                company.setVerificationStatus("VERIFIED");
                company.setProfileApprovalStatus("APPROVED");
                company = companyRepository.save(company);

                for (String rName : List.of("Backend Engineering", "Platform Architect")) {
                    CompanyJobConfig rc = new CompanyJobConfig();
                    rc.setCompanyId(company.getId());
                    rc.setConfigType("JOB_ROLE");
                    rc.setName(rName);
                    rc.setIsActive(true);
                    companyJobConfigRepository.save(rc);
                }
                for (String tName : List.of("Senior Java Returnship Engineer", "Staff Java Returnship Engineer")) {
                    CompanyJobConfig tc = new CompanyJobConfig();
                    tc.setCompanyId(company.getId());
                    tc.setConfigType("JOB_TITLE");
                    tc.setName(tName);
                    tc.setIsActive(true);
                    companyJobConfigRepository.save(tc);
                }
            }
        }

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

    private byte[] createValidPdfBytes(String label) {
        String content = "%PDF-1.4\n1 0 obj\n<< /Type /Catalog >>\nendobj\n% " + label + "\n%%EOF";
        return content.getBytes(StandardCharsets.UTF_8);
    }

    private byte[] createValidDocxBytes() throws Exception {
        ByteArrayOutputStream baos = new ByteArrayOutputStream();
        try (ZipOutputStream zos = new ZipOutputStream(baos)) {
            zos.putNextEntry(new ZipEntry("[Content_Types].xml"));
            zos.write("<Types xmlns=\"http://schemas.openxmlformats.org/package/2006/content-types\"></Types>".getBytes(StandardCharsets.UTF_8));
            zos.closeEntry();
            zos.putNextEntry(new ZipEntry("word/document.xml"));
            zos.write("<w:document><w:body><w:p><w:r><w:t>Returnship Role</w:t></w:r></w:p></w:body></w:document>".getBytes(StandardCharsets.UTF_8));
            zos.closeEntry();
        }
        return baos.toByteArray();
    }

    @Test
    void fullJobFormattingDocumentUploadEditReplacementAndSecurityWorkflow() throws Exception {
        String recruiter1Token = seedUserAndLogin("recruiter1.docs@cb.in", "EMPLOYER", "Recruiter One");
        String recruiter2Token = seedUserAndLogin("recruiter2.docs@cb.in", "EMPLOYER", "Recruiter Two");
        String candidateToken = seedUserAndLogin("returner.docs@cb.in", "RETURNER", "Ananya Candidate");

        // 1. Reject invalid format & spoofed PDF signature
        MockMultipartFile exeFile = new MockMultipartFile(
                "file", "malware.exe", "application/octet-stream", "MZfake".getBytes(StandardCharsets.UTF_8)
        );
        mockMvc.perform(multipart("/api/employer/jobs/documents")
                        .file(exeFile)
                        .header("Authorization", "Bearer " + recruiter1Token))
                .andExpect(status().isBadRequest());

        MockMultipartFile spoofedPdf = new MockMultipartFile(
                "file", "spoofed.pdf", "application/pdf", "<script>alert(1)</script>".getBytes(StandardCharsets.UTF_8)
        );
        mockMvc.perform(multipart("/api/employer/jobs/documents")
                        .file(spoofedPdf)
                        .header("Authorization", "Bearer " + recruiter1Token))
                .andExpect(status().isBadRequest());

        // 2. Upload valid PDF document draft
        MockMultipartFile pdfFile = new MockMultipartFile(
                "file", "Returnship_JD.pdf", "application/pdf", createValidPdfBytes("FirstJD")
        );
        MvcResult uploadRes = mockMvc.perform(multipart("/api/employer/jobs/documents")
                        .file(pdfFile)
                        .header("Authorization", "Bearer " + recruiter1Token))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.document.originalFilename").value("Returnship_JD.pdf"))
                .andExpect(jsonPath("$.document.mimeType").value("application/pdf"))
                .andExpect(jsonPath("$.document.storageKey").doesNotExist())
                .andReturn();

        String docId = objectMapper.readTree(uploadRes.getResponse().getContentAsString())
                .get("document").get("id").asText();

        // Another recruiter cannot access or delete Recruiter 1's draft document
        mockMvc.perform(get("/api/employer/jobs/documents/" + docId)
                        .header("Authorization", "Bearer " + recruiter2Token))
                .andExpect(status().isForbidden());
        mockMvc.perform(delete("/api/employer/jobs/documents/" + docId)
                        .header("Authorization", "Bearer " + recruiter2Token))
                .andExpect(status().isForbidden());

        // 3. Create structured job with sanitized rich HTML + returnship pointers + attached document
        String dirtyHtml = "<h2 onclick=\"alert(1)\">Role Overview</h2><p>Join our <strong>inclusive team</strong> <script>alert('xss')</script>for cloud delivery.</p><ul><li>Flexible onboarding</li><li>Dedicated mentor</li></ul>";
        Map<String, Object> jobBody = Map.ofEntries(
                Map.entry("jobRole", "Backend Engineering"),
                Map.entry("title", "Senior Java Returnship Engineer"),
                Map.entry("department", "Platform Engineering"),
                Map.entry("location", "Bengaluru / Hybrid"),
                Map.entry("workMode", "HYBRID"),
                Map.entry("employmentType", "RETURNERSHIP"),
                Map.entry("description", dirtyHtml),
                Map.entry("responsibilitiesList", List.of("Design resilient APIs", "Mentor junior engineers")),
                Map.entry("requiredSkillsList", List.of("Java 17", "Spring Boot", "MySQL")),
                Map.entry("qualificationsList", List.of("B.Tech / B.E. in Computer Science", "3+ years backend engineering")),
                Map.entry("benefitsList", List.of("Creche reimbursement", "12-week ramp-up mentorship")),
                Map.entry("requiredExperience", "3–6 years (career gap welcome)"),
                Map.entry("minExperienceYears", 3),
                Map.entry("workingHours", "10:00 AM - 4:30 PM Core Window"),
                Map.entry("flexibleWorkingHours", true),
                Map.entry("partTimeAvailable", true),
                Map.entry("isReturnship", true),
                Map.entry("careerBreakFriendly", true),
                Map.entry("maternityReturnerFriendly", true),
                Map.entry("trainingAndRejoiningSupport", "Structured 8-week refresher bootcamp + 1:1 buddy."),
                Map.entry("salaryRange", "₹22,00,000 - ₹28,00,000 / year"),
                Map.entry("applicationDeadline", "2027-03-31"),
                Map.entry("documentId", docId)
        );

        MvcResult createRes = mockMvc.perform(post("/api/employer/jobs")
                        .header("Authorization", "Bearer " + recruiter1Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(jobBody)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.job.title").value("Senior Java Returnship Engineer"))
                .andExpect(jsonPath("$.job.description", not(containsString("<script"))))
                .andExpect(jsonPath("$.job.description", not(containsString("onclick"))))
                .andExpect(jsonPath("$.job.description", containsString("<strong>inclusive team</strong>")))
                .andExpect(jsonPath("$.job.responsibilitiesList", hasSize(2)))
                .andExpect(jsonPath("$.job.requiredSkillsList", hasSize(3)))
                .andExpect(jsonPath("$.job.maternityReturnerFriendly").value(true))
                .andExpect(jsonPath("$.job.document.id").value(docId))
                .andReturn();

        JsonNode createdJob = objectMapper.readTree(createRes.getResponse().getContentAsString()).get("job");
        String jobId = createdJob.get("id").asText();
        assertFalse(createdJob.get("document").has("storageKey"));

        // 4. Candidate sees formatted job and securely streams document
        mockMvc.perform(get("/api/jobs/" + jobId)
                        .header("Authorization", "Bearer " + candidateToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.job.partTimeAvailable").value(true))
                .andExpect(jsonPath("$.job.flexibleWorkingHours").value(true))
                .andExpect(jsonPath("$.job.document.originalFilename").value("Returnship_JD.pdf"));

        // Unauthenticated document download denied
        mockMvc.perform(get("/api/jobs/" + jobId + "/document"))
                .andExpect(status().isUnauthorized());

        // Candidate previews PDF inline
        mockMvc.perform(get("/api/jobs/" + jobId + "/document?disposition=inline")
                        .header("Authorization", "Bearer " + candidateToken))
                .andExpect(status().isOk())
                .andExpect(header().string("Content-Type", "application/pdf"))
                .andExpect(header().string("Content-Disposition", containsString("inline")))
                .andExpect(content().string(containsString("FirstJD")));

        // 5. Upload replacement DOCX and edit job preserving existing fields
        MockMultipartFile docxFile = new MockMultipartFile(
                "file",
                "Updated_JD.docx",
                "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
                createValidDocxBytes()
        );
        MvcResult docxRes = mockMvc.perform(multipart("/api/employer/jobs/documents")
                        .file(docxFile)
                        .header("Authorization", "Bearer " + recruiter1Token))
                .andExpect(status().isCreated())
                .andReturn();
        String newDocId = objectMapper.readTree(docxRes.getResponse().getContentAsString())
                .get("document").get("id").asText();

        mockMvc.perform(put("/api/employer/jobs/" + jobId)
                        .header("Authorization", "Bearer " + recruiter1Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "title", "Staff Java Returnship Engineer",
                                "documentId", newDocId
                        ))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.job.title").value("Staff Java Returnship Engineer"))
                .andExpect(jsonPath("$.job.department").value("Platform Engineering"))
                .andExpect(jsonPath("$.job.document.id").value(newDocId))
                .andExpect(jsonPath("$.job.document.originalFilename").value("Updated_JD.docx"));

        // Remove document during edit
        mockMvc.perform(put("/api/employer/jobs/" + jobId)
                        .header("Authorization", "Bearer " + recruiter1Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("removeDocument", true))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.job.document").value(nullValue()));

        // Cleanup test job so other test classes remain deterministic
        mockMvc.perform(delete("/api/employer/jobs/" + jobId)
                        .header("Authorization", "Bearer " + recruiter1Token))
                .andExpect(status().isOk());
    }
}
