package com.careerbridge.profiles;

import com.careerbridge.companies.Company;
import com.careerbridge.companies.CompanyRepository;
import com.careerbridge.healthcare.HospitalStaff;
import com.careerbridge.healthcare.HospitalStaffRepository;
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
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

import java.util.List;
import java.util.Map;

import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.hasSize;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class ProfileApprovalWorkflowTests {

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
    private HospitalStaffRepository hospitalStaffRepository;

    @Autowired
    private ProfileRevisionRepository profileRevisionRepository;

    @Autowired
    private PasswordEncoder passwordEncoder;

    private String login(String email, String password) throws Exception {
        MvcResult result = mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "email", email,
                                "password", password
                        ))))
                .andExpect(status().isOk())
                .andReturn();
        return objectMapper.readTree(result.getResponse().getContentAsString()).get("token").asText();
    }

    private User createVerifiedUser(String email, String password, String fullName, String role) {
        User user = new User();
        user.setEmail(email);
        user.setPassword(passwordEncoder.encode(password));
        user.setRole(role);
        user.setStatus("ACTIVE");
        user.setPhoneVerified(true);
        user.setMustChangePassword(false);
        user = userRepository.save(user);

        Profile profile = new Profile();
        profile.setUserId(user.getId());
        profile.setFullName(fullName);
        profileRepository.save(profile);
        return user;
    }

    @Test
    void hospitalProfileRevisionRequiresAdminApprovalPreservesApprovedProfileAndSendsNotifications() throws Exception {
        createVerifiedUser("workflow.admin@careerbridge.com", "AdminPass@123", "Platform Admin", "ADMIN");
        String adminToken = login("workflow.admin@careerbridge.com", "AdminPass@123");

        // 1. Register Hospital Portal
        Map<String, Object> registerBody = Map.ofEntries(
                Map.entry("hospitalName", "Lotus Maternity Hospital"),
                Map.entry("registrationNumber", "REG-LOTUS-2026"),
                Map.entry("contactPersonName", "Dr. Meera Iyer"),
                Map.entry("email", "contact@lotushospital.org"),
                Map.entry("phone", "9876543210"),
                Map.entry("location", "42 Residency Road"),
                Map.entry("city", "Bengaluru"),
                Map.entry("state", "Karnataka"),
                Map.entry("username", "lotus_admin@lotushospital.org"),
                Map.entry("password", "Hospital@123"),
                Map.entry("confirmPassword", "Hospital@123"),
                Map.entry("registrationCertificateUrl", "https://example.org/cert-lotus.pdf")
        );

        MvcResult regResult = mockMvc.perform(post("/api/hospital/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(registerBody)))
                .andExpect(status().isCreated())
                .andReturn();
        JsonNode regJson = objectMapper.readTree(regResult.getResponse().getContentAsString());
        String hospitalToken = regJson.get("token").asText();
        String hospitalId = regJson.get("hospital").get("id").asText();

        // Admin verifies the newly registered hospital before it submits profile updates
        mockMvc.perform(put("/api/admin/facilities/" + hospitalId + "/verify")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"verificationStatus\":\"VERIFIED\",\"isVerified\":true}"))
                .andExpect(status().isOk());

        // Seed a non-admin DOCTOR staff member to verify RBAC enforcement
        User doctorUser = createVerifiedUser("doctor.lotus@lotushospital.org", "DoctorPass@123", "Dr. Kavya Menon", "DOCTOR");

        HospitalStaff staff = new HospitalStaff();
        staff.setHospitalId(hospitalId);
        staff.setUserId(doctorUser.getId());
        staff.setFullName("Dr. Kavya Menon");
        staff.setStaffRole("DOCTOR");
        staff.setSpecialization("OB-GYN");
        staff.setIsActive(true);
        hospitalStaffRepository.save(staff);

        String doctorToken = login("doctor.lotus@lotushospital.org", "DoctorPass@123");

        // Doctor cannot submit hospital profile revision
        mockMvc.perform(put("/api/hospital/profile")
                        .header("Authorization", "Bearer " + doctorToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "name", "Unauthorized Edit",
                                "facilityType", "HOSPITAL",
                                "location", "42 Residency Road",
                                "city", "Bengaluru",
                                "email", "contact@lotushospital.org",
                                "phone", "9876543210"
                        ))))
                .andExpect(status().isForbidden());

        // 2. Hospital Admin submits profile revision
        Map<String, Object> updateBody = Map.ofEntries(
                Map.entry("name", "Lotus Women & Maternity Institute"),
                Map.entry("registrationNumber", "REG-LOTUS-2026"),
                Map.entry("facilityType", "MATERNITY_CENTER"),
                Map.entry("location", "88 Indiranagar 100ft Rd"),
                Map.entry("city", "Bengaluru"),
                Map.entry("state", "Karnataka"),
                Map.entry("phone", "9876543210"),
                Map.entry("emergencyPhone", "9876500000"),
                Map.entry("email", "care@lotushospital.org"),
                Map.entry("websiteUrl", "https://lotushospital.org"),
                Map.entry("contactPersonName", "Dr. Meera Iyer"),
                Map.entry("description", "NABH accredited maternity and maternal wellness center."),
                Map.entry("specialties", List.of("High-Risk Obstetrics", "NICU Level III")),
                Map.entry("facilities", List.of("24x7 NICU", "Labor Suites", "Lactation Lounge"))
        );

        MvcResult submitRes = mockMvc.perform(put("/api/hospital/profile")
                        .header("Authorization", "Bearer " + hospitalToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(updateBody)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.profileStatus").value("PENDING_APPROVAL"))
                .andExpect(jsonPath("$.revision.status").value("PENDING_APPROVAL"))
                .andExpect(jsonPath("$.hospital.name").value("Lotus Maternity Hospital"))
                .andReturn();

        String revisionId = objectMapper.readTree(submitRes.getResponse().getContentAsString())
                .get("revision").get("id").asText();

        // Active approved profile must NOT be overwritten while pending
        mockMvc.perform(get("/api/hospital/profile")
                        .header("Authorization", "Bearer " + hospitalToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.hospital.name").value("Lotus Maternity Hospital"))
                .andExpect(jsonPath("$.hospital.location").value("42 Residency Road"))
                .andExpect(jsonPath("$.profileStatus").value("PENDING_APPROVAL"))
                .andExpect(jsonPath("$.pendingRevision.id").value(revisionId));

        // Duplicate pending submission must be blocked (409)
        mockMvc.perform(put("/api/hospital/profile")
                        .header("Authorization", "Bearer " + hospitalToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(updateBody)))
                .andExpect(status().isConflict());

        // Non-admin cannot approve
        mockMvc.perform(post("/api/admin/profile-revisions/" + revisionId + "/approve")
                        .header("Authorization", "Bearer " + hospitalToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{}"))
                .andExpect(status().isForbidden());

        // Admin received notification
        mockMvc.perform(get("/api/notifications")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.notifications[0].title").value(containsString("Profile Approval Request")));

        // Admin filters and inspects side-by-side detail
        mockMvc.perform(get("/api/admin/profile-revisions")
                        .param("organizationType", "HOSPITAL")
                        .param("status", "PENDING_APPROVAL")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.revisions[0].id").value(revisionId))
                .andExpect(jsonPath("$.revisions[0].changedFields").isArray());

        // Admin approves revision
        mockMvc.perform(post("/api/admin/profile-revisions/" + revisionId + "/approve")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"adminNotes\":\"Verified NABH update\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.revision.status").value("APPROVED"))
                .andExpect(jsonPath("$.revision.proposedData.name").value("Lotus Women & Maternity Institute"));

        // Hospital profile now reflects newly approved values
        mockMvc.perform(get("/api/hospital/profile")
                        .header("Authorization", "Bearer " + hospitalToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.hospital.name").value("Lotus Women & Maternity Institute"))
                .andExpect(jsonPath("$.hospital.location").value("88 Indiranagar 100ft Rd"))
                .andExpect(jsonPath("$.profileStatus").value("APPROVED"))
                .andExpect(jsonPath("$.history", hasSize(1)));

        // Hospital admin received approval notification
        mockMvc.perform(get("/api/notifications")
                        .header("Authorization", "Bearer " + hospitalToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.notifications[0].title").value(containsString("Hospital Profile Update Approved")));
    }

    @Test
    void companyProfileRejectionRequiresReasonPreservesApprovedAndSupportsResubmissionAndBlocksSelfApproval() throws Exception {
        User admin = createVerifiedUser("company.admin@careerbridge.com", "AdminPass@123", "Platform Admin", "ADMIN");
        String adminToken = login("company.admin@careerbridge.com", "AdminPass@123");

        User recruiter = createVerifiedUser("hr@acmehealth.io", "Recruiter@123", "Rhea Sharma", "EMPLOYER");

        Company company = new Company();
        company.setName("Acme Tech Solutions");
        company.setIndustry("Information Technology");
        company.setLocation("Hyderabad");
        company.setAddress("Hitec City Phase 2");
        company.setContactEmail("hr@acmehealth.io");
        company.setContactPerson("Rhea Sharma");
        company.setDescription("Return-to-work friendly tech firm.");
        company.setOwnerUserId(recruiter.getId());
        company.setVerificationStatus("VERIFIED");
        company.setProfileApprovalStatus("APPROVED");
        company = companyRepository.save(company);

        String recruiterToken = login("hr@acmehealth.io", "Recruiter@123");

        Map<String, Object> proposedCompany = Map.ofEntries(
                Map.entry("name", "Acme Returnship Labs Pvt Ltd"),
                Map.entry("registrationNumber", "CIN-U72900TG2026PTC"),
                Map.entry("industry", "FinTech & Cloud"),
                Map.entry("companySize", "201-500 employees"),
                Map.entry("address", "Financial District Tower B"),
                Map.entry("location", "Hyderabad"),
                Map.entry("contactPerson", "Rhea Sharma"),
                Map.entry("contactEmail", "talent@acmelabs.io"),
                Map.entry("contactPhone", "9888877777"),
                Map.entry("website", "https://acmelabs.io"),
                Map.entry("description", "Flexible hybrid returnship teams."),
                Map.entry("hiringInfo", "Hiring senior backend and product engineers with paid mentorship."),
                Map.entry("verificationDocumentsUrl", "https://acmelabs.io/inc.pdf")
        );

        MvcResult revRes = mockMvc.perform(put("/api/employer/company")
                        .header("Authorization", "Bearer " + recruiterToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(proposedCompany)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.profileStatus").value("PENDING_APPROVAL"))
                .andExpect(jsonPath("$.company.name").value("Acme Tech Solutions"))
                .andReturn();

        String revId = objectMapper.readTree(revRes.getResponse().getContentAsString())
                .get("revision").get("id").asText();

        // Reject without reason fails 400
        mockMvc.perform(post("/api/admin/profile-revisions/" + revId + "/reject")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"reason\":\"\"}"))
                .andExpect(status().isBadRequest());

        // Reject with reason succeeds and preserves approved company
        mockMvc.perform(post("/api/admin/profile-revisions/" + revId + "/reject")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"reason\":\"Please upload updated incorporation certificate.\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.revision.status").value("REJECTED"))
                .andExpect(jsonPath("$.revision.rejectionReason").value("Please upload updated incorporation certificate."));

        mockMvc.perform(get("/api/employer/company")
                        .header("Authorization", "Bearer " + recruiterToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.company.name").value("Acme Tech Solutions"))
                .andExpect(jsonPath("$.profileStatus").value("REJECTED"))
                .andExpect(jsonPath("$.latestRevision.rejectionReason").value("Please upload updated incorporation certificate."));

        // Self-approval guard: create a revision flagged as submittedByUserId = admin.getId()
        ProfileRevision adminSelfRev = new ProfileRevision();
        adminSelfRev.setOrganizationType("COMPANY");
        adminSelfRev.setOrganizationId(company.getId());
        adminSelfRev.setOrganizationName(company.getName());
        adminSelfRev.setSubmittedByUserId(admin.getId());
        adminSelfRev.setSubmittedByEmail(admin.getEmail());
        adminSelfRev.setStatus("PENDING_APPROVAL");
        adminSelfRev.setPreviousDataJson("{\"name\":\"Acme Tech Solutions\"}");
        adminSelfRev.setProposedDataJson("{\"name\":\"Self Approved Name\"}");
        adminSelfRev.setChangedFieldsJson("[\"name\"]");
        adminSelfRev = profileRevisionRepository.save(adminSelfRev);

        mockMvc.perform(post("/api/admin/profile-revisions/" + adminSelfRev.getId() + "/approve")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{}"))
                .andExpect(status().isForbidden());

        // Clean up the synthetic self-submitted pending revision and resubmit normally as recruiter
        profileRevisionRepository.delete(adminSelfRev);

        MvcResult resubRes = mockMvc.perform(put("/api/employer/company")
                        .header("Authorization", "Bearer " + recruiterToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(proposedCompany)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.profileStatus").value("PENDING_APPROVAL"))
                .andReturn();

        String rev2Id = objectMapper.readTree(resubRes.getResponse().getContentAsString())
                .get("revision").get("id").asText();

        mockMvc.perform(post("/api/admin/profile-revisions/" + rev2Id + "/approve")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.revision.status").value("APPROVED"));

        mockMvc.perform(get("/api/employer/company")
                        .header("Authorization", "Bearer " + recruiterToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.company.name").value("Acme Returnship Labs Pvt Ltd"))
                .andExpect(jsonPath("$.company.industry").value("FinTech & Cloud"))
                .andExpect(jsonPath("$.profileStatus").value("APPROVED"));
    }
}
