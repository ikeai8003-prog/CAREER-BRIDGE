package com.careerbridge.recruiters;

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
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import tools.jackson.databind.ObjectMapper;

import java.io.ByteArrayOutputStream;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Map;
import java.util.zip.ZipEntry;
import java.util.zip.ZipOutputStream;

import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.hasSize;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class JobConfigurationAndCompanyAssociationTests {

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
    private PasswordEncoder passwordEncoder;

    private User seedEmployer(String email, String companyName, String verificationStatus) {
        User u = new User();
        u.setEmail(email);
        u.setPassword(passwordEncoder.encode("Pass@1234"));
        u.setRole("EMPLOYER");
        u.setStatus("ACTIVE");
        u.setPhoneVerified(true);
        u.setMustChangePassword(false);
        u = userRepository.save(u);

        Profile p = new Profile();
        p.setUserId(u.getId());
        p.setFullName(companyName + " HR");
        profileRepository.save(p);

        if (companyName != null) {
            Company c = new Company();
            c.setOwnerUserId(u.getId());
            c.setName(companyName);
            c.setIndustry("Technology");
            c.setVerificationStatus(verificationStatus);
            c.setProfileApprovalStatus("VERIFIED".equalsIgnoreCase(verificationStatus) ? "APPROVED" : "PENDING_APPROVAL");
            companyRepository.save(c);
        }
        return u;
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

    private byte[] createXlsxRolesFile() throws Exception {
        ByteArrayOutputStream baos = new ByteArrayOutputStream();
        try (ZipOutputStream zos = new ZipOutputStream(baos)) {
            zos.putNextEntry(new ZipEntry("xl/sharedStrings.xml"));
            zos.write("""
                    <?xml version="1.0" encoding="UTF-8" standalone="yes"?>
                    <sst xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
                      <si><t>Job Roles</t></si>
                      <si><t>Software Engineering</t></si>
                      <si><t>Product Management</t></si>
                    </sst>
                    """.getBytes(StandardCharsets.UTF_8));
            zos.closeEntry();
            zos.putNextEntry(new ZipEntry("xl/worksheets/sheet1.xml"));
            zos.write("""
                    <?xml version="1.0" encoding="UTF-8" standalone="yes"?>
                    <worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
                      <sheetData>
                        <row r="1"><c r="A1" t="s"><v>0</v></c></row>
                        <row r="2"><c r="A2" t="s"><v>1</v></c></row>
                        <row r="3"><c r="A3" t="s"><v>2</v></c></row>
                      </sheetData>
                    </worksheet>
                    """.getBytes(StandardCharsets.UTF_8));
            zos.closeEntry();
        }
        return baos.toByteArray();
    }

    private byte[] createDocxTitlesFile() throws Exception {
        ByteArrayOutputStream baos = new ByteArrayOutputStream();
        try (ZipOutputStream zos = new ZipOutputStream(baos)) {
            zos.putNextEntry(new ZipEntry("word/document.xml"));
            zos.write("""
                    <?xml version="1.0" encoding="UTF-8"?>
                    <w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
                      <w:body>
                        <w:p><w:r><w:t>Job Titles</w:t></w:r></w:p>
                        <w:p><w:r><w:t>Senior Backend Returner</w:t></w:r></w:p>
                        <w:p><w:r><w:t>Lead Product Associate</w:t></w:r></w:p>
                      </w:body>
                    </w:document>
                    """.getBytes(StandardCharsets.UTF_8));
            zos.closeEntry();
        }
        return baos.toByteArray();
    }

    @Test
    void enforcesApprovedCompanyAutoAssociationAndCompanyJobRoleTitleConfig() throws Exception {
        // 1. Recruiter without an approved/completed company profile cannot post jobs
        seedEmployer("unconfigured.co@cb.in", null, null);
        String unconfiguredToken = login("unconfigured.co@cb.in");

        mockMvc.perform(get("/api/employer/job-configs")
                        .header("Authorization", "Bearer " + unconfiguredToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.hasApprovedCompany").value(false));

        mockMvc.perform(post("/api/employer/jobs")
                        .header("Authorization", "Bearer " + unconfiguredToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "jobRole", "Engineering",
                                "title", "Developer",
                                "description", "Attempting to post without approved company profile.",
                                "requiredSkills", "Java",
                                "location", "Remote"
                        ))))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.error").value(containsString("Settings")));

        // 2. Approved company recruiter without configs gets Settings prompt
        seedEmployer("approved.co@cb.in", "Registered Aurora Labs", "VERIFIED");
        String approvedToken = login("approved.co@cb.in");

        seedEmployer("other.co@cb.in", "Separate Org Ltd", "VERIFIED");
        String otherToken = login("other.co@cb.in");

        mockMvc.perform(post("/api/employer/jobs")
                        .header("Authorization", "Bearer " + approvedToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "jobRole", "Any Role",
                                "title", "Any Title",
                                "description", "Valid job description text exceeding ten chars.",
                                "requiredSkills", "Java",
                                "location", "Remote"
                        ))))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error").value("Please configure Job Roles and Job Titles in Settings before posting a job."));

        // 3. Extract Job Roles from Excel (.xlsx) - preview does NOT auto-save yet
        MockMultipartFile xlsxFile = new MockMultipartFile(
                "file",
                "roles.xlsx",
                "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
                createXlsxRolesFile()
        );
        mockMvc.perform(multipart("/api/employer/job-configs/extract")
                        .file(xlsxFile)
                        .param("configType", "JOB_ROLE")
                        .header("Authorization", "Bearer " + approvedToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.extractedCount").value(2))
                .andExpect(jsonPath("$.extractedItems[0].name").value("Software Engineering"));

        mockMvc.perform(get("/api/employer/job-configs")
                        .header("Authorization", "Bearer " + approvedToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.roles", hasSize(0)));

        // Confirm and save extracted roles
        mockMvc.perform(post("/api/employer/job-configs/bulk")
                        .header("Authorization", "Bearer " + approvedToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "configType", "JOB_ROLE",
                                "sourceDocumentName", "roles.xlsx",
                                "items", List.of("Software Engineering", "Product Management")
                        ))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.savedCount").value(2));

        // 4. Extract Job Titles from DOCX and confirm, plus manual add/edit/deactivate/delete
        MockMultipartFile docxFile = new MockMultipartFile(
                "file",
                "titles.docx",
                "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
                createDocxTitlesFile()
        );
        mockMvc.perform(multipart("/api/employer/job-configs/extract")
                        .file(docxFile)
                        .param("configType", "JOB_TITLE")
                        .header("Authorization", "Bearer " + approvedToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.extractedCount").value(2))
                .andExpect(jsonPath("$.extractedItems[0].name").value("Senior Backend Returner"));

        mockMvc.perform(post("/api/employer/job-configs/bulk")
                        .header("Authorization", "Bearer " + approvedToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "configType", "JOB_TITLE",
                                "sourceDocumentName", "titles.docx",
                                "items", List.of("Senior Backend Returner", "Lead Product Associate")
                        ))))
                .andExpect(status().isCreated());

        // Manual add an extra title, deactivate it, verify cross-company 403 isolation
        MvcResult manualRes = mockMvc.perform(post("/api/employer/job-configs")
                        .header("Authorization", "Bearer " + approvedToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"configType\":\"JOB_TITLE\",\"name\":\"Deprecated Role Title\"}"))
                .andExpect(status().isCreated())
                .andReturn();
        String inactiveTitleId = objectMapper.readTree(manualRes.getResponse().getContentAsString())
                .get("item").get("id").asText();

        mockMvc.perform(put("/api/employer/job-configs/" + inactiveTitleId)
                        .header("Authorization", "Bearer " + approvedToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"isActive\":false}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.item.isActive").value(false));

        // Another company cannot mutate or delete this configuration
        mockMvc.perform(delete("/api/employer/job-configs/" + inactiveTitleId)
                        .header("Authorization", "Bearer " + otherToken))
                .andExpect(status().isForbidden());

        // Posting with inactive title is rejected
        mockMvc.perform(post("/api/employer/jobs")
                        .header("Authorization", "Bearer " + approvedToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "jobRole", "Software Engineering",
                                "title", "Deprecated Role Title",
                                "description", "Build inclusive returnship platform features.",
                                "requiredSkills", "Java, React",
                                "location", "Remote"
                        ))))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error").value(containsString("not active or configured")));

        // 5. Posting with valid active role & title ignores spoofed companyName/companyId and uses registered company
        MvcResult createdRes = mockMvc.perform(post("/api/employer/jobs")
                        .header("Authorization", "Bearer " + approvedToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "companyId", "spoofed-company-id",
                                "companyName", "Spoofed Fake Corp",
                                "jobRole", "Software Engineering",
                                "title", "Senior Backend Returner",
                                "description", "<p>Join our <strong>engineering</strong> team with flexible returnship pacing.</p>",
                                "requiredSkills", "Java, Spring Boot",
                                "location", "Bengaluru / Hybrid"
                        ))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.job.companyName").value("Registered Aurora Labs"))
                .andExpect(jsonPath("$.job.jobRole").value("Software Engineering"))
                .andExpect(jsonPath("$.job.title").value("Senior Backend Returner"))
                .andReturn();

        String createdJobId = objectMapper.readTree(createdRes.getResponse().getContentAsString())
                .get("job").get("id").asText();

        // Candidate job view shows consistent registered company, role, and title
        mockMvc.perform(get("/api/jobs/" + createdJobId))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.job.companyName").value("Registered Aurora Labs"))
                .andExpect(jsonPath("$.job.jobRole").value("Software Engineering"))
                .andExpect(jsonPath("$.job.title").value("Senior Backend Returner"));

        // Cleanup extra inactive config & test job
        mockMvc.perform(delete("/api/employer/job-configs/" + inactiveTitleId)
                        .header("Authorization", "Bearer " + approvedToken))
                .andExpect(status().isOk());
        mockMvc.perform(delete("/api/employer/jobs/" + createdJobId)
                        .header("Authorization", "Bearer " + approvedToken))
                .andExpect(status().isOk());
    }
}
