package com.careerbridge.healthcare;

import com.careerbridge.notifications.Notification;
import com.careerbridge.notifications.NotificationRepository;
import com.careerbridge.profiles.Profile;
import com.careerbridge.profiles.ProfileRepository;
import com.careerbridge.security.JwtService;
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

import java.time.LocalDate;
import java.time.ZoneId;
import java.util.List;
import java.util.Map;

import static org.hamcrest.Matchers.hasItem;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class ComprehensiveWorkflowRbacTests {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private HealthcareFacilityRepository facilityRepository;

    @Autowired
    private HospitalStaffRepository hospitalStaffRepository;

    @Autowired
    private NotificationRepository notificationRepository;

    @Autowired
    private ProfileRepository profileRepository;

    @Autowired
    private PasswordEncoder passwordEncoder;

    @Autowired
    private JwtService jwtService;

    private User createUser(String email, String role) {
        User user = new User();
        user.setEmail(email);
        user.setPassword(passwordEncoder.encode("Pass@1234"));
        user.setRole(role);
        user.setStatus("ACTIVE");
        user.setPhoneVerified(true);
        return userRepository.save(user);
    }

    @Test
    void hospitalRegistrationApprovalTransfersSchedulingAndDoctorProfileOnlyWorkflow() throws Exception {
        String sfx = String.valueOf(System.nanoTime());

        User adminUser = createUser("wf-admin-" + sfx + "@test.local", "ADMIN");
        User patientUser = createUser("wf-patient-" + sfx + "@test.local", "USER");
        Profile patientProfile = new Profile();
        patientProfile.setUserId(patientUser.getId());
        patientProfile.setFullName("Ananya Patient");
        patientProfile.setLifeSituation("PREGNANT");
        profileRepository.save(patientProfile);
        String adminToken = jwtService.generateToken(adminUser.getId(), adminUser.getEmail(), adminUser.getRole(), adminUser.getStatus());
        String patientToken = jwtService.generateToken(patientUser.getId(), patientUser.getEmail(), patientUser.getRole(), patientUser.getStatus());

        // 1. Module 1: Self-registered Hospital A starts as PENDING_APPROVAL and creates ONE admin DB notification
        Map<String, Object> regBodyA = Map.ofEntries(
                Map.entry("hospitalName", "Lotus Care Hospital " + sfx),
                Map.entry("registrationNumber", "REG-LOTUS-" + sfx),
                Map.entry("contactPersonName", "Meera Nair"),
                Map.entry("email", "lotus-" + sfx + "@hosp.local"),
                Map.entry("phone", "9811100011"),
                Map.entry("location", "45 Residency Road"),
                Map.entry("city", "Bengaluru"),
                Map.entry("state", "Karnataka"),
                Map.entry("timezone", "Asia/Kolkata"),
                Map.entry("username", "lotus_admin_" + sfx),
                Map.entry("password", "TempPass@123"),
                Map.entry("confirmPassword", "TempPass@123"),
                Map.entry("registrationCertificateUrl", "data:application/pdf;base64,JVBERi0xLjQ=")
        );
        MvcResult regResA = mockMvc.perform(post("/api/hospital/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(regBodyA)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.hospital.verificationStatus").value("PENDING_APPROVAL"))
                .andExpect(jsonPath("$.hospital.isVerified").value(false))
                .andReturn();
        JsonNode regJsonA = objectMapper.readTree(regResA.getResponse().getContentAsString());
        String hospitalAId = regJsonA.path("hospital").path("id").asText();
        String hospitalAToken = regJsonA.path("token").asText();
        String hospitalAOwnerId = regJsonA.path("user").path("id").asText();

        // Duplicate registration number (with spaces) must return 409 Conflict
        Map<String, Object> dupRegBody = Map.ofEntries(
                Map.entry("hospitalName", "Duplicate Care " + sfx),
                Map.entry("registrationNumber", "  REG-LOTUS-" + sfx + "  "),
                Map.entry("contactPersonName", "Test"),
                Map.entry("email", "lotus-dup-" + sfx + "@hosp.local"),
                Map.entry("phone", "9811100099"),
                Map.entry("location", "Road 1"),
                Map.entry("city", "Bengaluru"),
                Map.entry("state", "Karnataka"),
                Map.entry("username", "lotus_dup_" + sfx),
                Map.entry("password", "TempPass@123"),
                Map.entry("confirmPassword", "TempPass@123"),
                Map.entry("registrationCertificateUrl", "data:application/pdf;base64,JVBERi0xLjQ=")
        );
        mockMvc.perform(post("/api/hospital/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(dupRegBody)))
                .andExpect(status().isConflict());

        // Self-registered Hospital B for rejection + later approval / transfer test
        Map<String, Object> regBodyB = Map.ofEntries(
                Map.entry("hospitalName", "Aster Maternity " + sfx),
                Map.entry("registrationNumber", "REG-ASTER-" + sfx),
                Map.entry("contactPersonName", "Dr. Shalini"),
                Map.entry("email", "aster-" + sfx + "@hosp.local"),
                Map.entry("phone", "9822200022"),
                Map.entry("location", "88 Jubilee Hills"),
                Map.entry("city", "Hyderabad"),
                Map.entry("state", "Telangana"),
                Map.entry("username", "aster_admin_" + sfx),
                Map.entry("password", "TempPass@123"),
                Map.entry("confirmPassword", "TempPass@123"),
                Map.entry("registrationCertificateUrl", "data:application/pdf;base64,JVBERi0xLjQ=")
        );
        MvcResult regResB = mockMvc.perform(post("/api/hospital/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(regBodyB)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.hospital.verificationStatus").value("PENDING_APPROVAL"))
                .andReturn();
        JsonNode regJsonB = objectMapper.readTree(regResB.getResponse().getContentAsString());
        String hospitalBId = regJsonB.path("hospital").path("id").asText();
        String hospitalBToken = regJsonB.path("token").asText();
        String hospitalBOwnerId = regJsonB.path("user").path("id").asText();

        // Single persisted notification for Admin targeting Hospital A
        List<Notification> adminNotifsA = notificationRepository.findTop50ByUserIdAndIsDeletedFalseOrderByCreatedAtDesc(adminUser.getId())
                .stream()
                .filter(n -> hospitalAId.equals(n.getReferenceId()) && "HOSPITAL_REGISTRATION_PENDING".equals(n.getType()))
                .toList();
        assertEquals(1, adminNotifsA.size());

        // Admin views Hospital A & B in /api/admin/hospital-registrations
        mockMvc.perform(get("/api/admin/hospital-registrations?status=PENDING_APPROVAL")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.registrations[*].id", hasItem(hospitalAId)))
                .andExpect(jsonPath("$.registrations[*].id", hasItem(hospitalBId)));

        // Non-admin CANNOT approve or view admin hospital registrations
        mockMvc.perform(put("/api/admin/hospital-registrations/" + hospitalAId + "/decision")
                        .header("Authorization", "Bearer " + patientToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"verificationStatus\":\"APPROVED\"}"))
                .andExpect(status().isForbidden());

        // Admin approves Hospital A -> APPROVED + isVerified=true + notifies Hospital A
        mockMvc.perform(put("/api/admin/hospital-registrations/" + hospitalAId + "/decision")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"verificationStatus\":\"APPROVED\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.facility.verificationStatus").value("APPROVED"))
                .andExpect(jsonPath("$.facility.isVerified").value(true));

        assertTrue(notificationRepository.findTop50ByUserIdAndIsDeletedFalseOrderByCreatedAtDesc(hospitalAOwnerId)
                .stream().anyMatch(n -> "HOSPITAL_REGISTRATION_APPROVED".equals(n.getType())));

        // Admin rejects Hospital B first -> REJECTED + reason preserved + notifies Hospital B
        mockMvc.perform(put("/api/admin/hospital-registrations/" + hospitalBId + "/decision")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"verificationStatus\":\"REJECTED\",\"rejectionReason\":\"Missing stamp\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.facility.verificationStatus").value("REJECTED"))
                .andExpect(jsonPath("$.facility.isVerified").value(false))
                .andExpect(jsonPath("$.facility.rejectionReason").value("Missing stamp"));

        assertTrue(notificationRepository.findTop50ByUserIdAndIsDeletedFalseOrderByCreatedAtDesc(hospitalBOwnerId)
                .stream().anyMatch(n -> "HOSPITAL_REGISTRATION_REJECTED".equals(n.getType())));

        // Separate Admin-created Hospital C is immediately active with NO pending registration notifications
        MvcResult directCreateRes = mockMvc.perform(post("/api/admin/healthcare/facilities")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "name", "Direct Admin Hospital " + sfx,
                                "location", "10 Anna Salai",
                                "phone", "9800001122",
                                "city", "Chennai",
                                "facilityType", "HOSPITAL",
                                "isVerified", true
                        ))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.facility.isVerified").value(true))
                .andReturn();
        String hospitalCId = objectMapper.readTree(directCreateRes.getResponse().getContentAsString())
                .path("facility").path("id").asText();
        assertTrue(notificationRepository.findTop50ByUserIdAndIsDeletedFalseOrderByCreatedAtDesc(adminUser.getId())
                .stream().noneMatch(n -> hospitalCId.equals(n.getReferenceId())));

        // Approve Hospital B now so it can receive patient transfers
        mockMvc.perform(put("/api/admin/hospital-registrations/" + hospitalBId + "/decision")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"verificationStatus\":\"APPROVED\"}"))
                .andExpect(status().isOk());

        // 2. Module 8: Simplified Hospital Staff Management (DOCTORS only, NO login accounts)
        MvcResult docRes = mockMvc.perform(post("/api/hospital/staff")
                        .header("Authorization", "Bearer " + hospitalAToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "fullName", "Dr. Kavya Menon",
                                "staffRole", "DOCTOR",
                                "specialization", "OB/GYN",
                                "qualifications", "MD (OBG)",
                                "experienceYears", 11,
                                "department", "Maternity Care",
                                "consultationDays", "Monday - Sunday"
                        ))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.staff.staffRole").value("DOCTOR"))
                .andReturn();
        String docId = objectMapper.readTree(docRes.getResponse().getContentAsString())
                .path("staff").path("id").asText();

        HospitalStaff savedDoc = hospitalStaffRepository.findById(docId).orElseThrow();
        assertNull(savedDoc.getUserId());

        // Creating NURSE / RECEPTIONIST is blocked
        mockMvc.perform(post("/api/hospital/staff")
                        .header("Authorization", "Bearer " + hospitalAToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"fullName\":\"Nurse Test\",\"staffRole\":\"NURSE\"}"))
                .andExpect(status().isBadRequest());

        // Legacy DOCTOR/NURSE user account cannot log into Hospital Portal (403 Forbidden)
        createUser("legacy-doc-" + sfx + "@hosp.local", "DOCTOR");
        mockMvc.perform(post("/api/hospital/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"legacy-doc-" + sfx + "@hosp.local\",\"password\":\"Pass@1234\"}"))
                .andExpect(status().isForbidden());

        // 3. Module 5: Dynamic timezone, past-date rejection, and future slot booking
        mockMvc.perform(put("/api/hospital/settings")
                        .header("Authorization", "Bearer " + hospitalAToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"timezone\":\"Asia/Kolkata\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.timezone").value("Asia/Kolkata"))
                .andExpect(jsonPath("$.settings.timezone").value("Asia/Kolkata"));

        // Patient registers initially at Hospital A & Hospital A approves association
        mockMvc.perform(post("/api/healthcare/preferred-facility")
                        .header("Authorization", "Bearer " + patientToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("facilityId", hospitalAId, "facilityName", "Lotus Care Hospital " + sfx))))
                .andExpect(status().isOk());
        mockMvc.perform(post("/api/healthcare/register-hospital")
                        .header("Authorization", "Bearer " + patientToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("hospitalId", hospitalAId, "assignedDoctor", "Dr. Kavya Menon"))))
                .andExpect(status().isOk());
        mockMvc.perform(post("/api/hospital/registration-requests/" + patientUser.getId() + "/approve")
                        .header("Authorization", "Bearer " + hospitalAToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{}"))
                .andExpect(status().isOk());

        LocalDate todayIst = LocalDate.now(ZoneId.of("Asia/Kolkata"));
        String yesterday = todayIst.minusDays(1).toString();
        String tomorrow = todayIst.plusDays(1).toString();

        // Booking in the past is rejected with 400
        mockMvc.perform(post("/api/appointments")
                        .header("Authorization", "Bearer " + patientToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "hospitalId", hospitalAId,
                                "doctorStaffId", docId,
                                "appointmentDate", yesterday,
                                "appointmentTime", "10:00 AM",
                                "purpose", "Past check"
                        ))))
                .andExpect(status().isBadRequest());

        // Leave in the past is rejected with 400
        mockMvc.perform(post("/api/hospital/doctors/" + docId + "/leave")
                        .header("Authorization", "Bearer " + hospitalAToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("date", yesterday, "reason", "Old"))))
                .andExpect(status().isBadRequest());

        // Valid future slot booking succeeds with timezone & scheduledAtUtc populated
        mockMvc.perform(post("/api/appointments")
                        .header("Authorization", "Bearer " + patientToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "hospitalId", hospitalAId,
                                "doctorStaffId", docId,
                                "appointmentDate", tomorrow,
                                "appointmentTime", "10:00 AM",
                                "purpose", "Trimester 2 checkup"
                        ))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.appointment.timezone").value("Asia/Kolkata"))
                .andExpect(jsonPath("$.appointment.scheduledAtUtc").isNotEmpty());

        // 4. Module 4: Hospital Switching requires destination approval & keeps current hospital active meanwhile
        // Direct bypass via preferred-facility returns 409 Conflict
        mockMvc.perform(post("/api/healthcare/preferred-facility")
                        .header("Authorization", "Bearer " + patientToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("facilityId", hospitalBId))))
                .andExpect(status().isConflict());

        // Direct bypass via PUT /api/profile returns 409 Conflict
        mockMvc.perform(put("/api/profile")
                        .header("Authorization", "Bearer " + patientToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("preferredHospitalId", hospitalBId))))
                .andExpect(status().isConflict());

        // Transfer request enters PENDING_APPROVAL and notifies Hospital B admin
        MvcResult txRes1 = mockMvc.perform(post("/api/healthcare/hospital-transfer")
                        .header("Authorization", "Bearer " + patientToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "targetHospitalId", hospitalBId,
                                "transferReason", "Relocated closer to Jubilee Hills"
                        ))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.pendingApproval").value(true))
                .andExpect(jsonPath("$.transferRequest.status").value("PENDING_APPROVAL"))
                .andReturn();
        String txReqId1 = objectMapper.readTree(txRes1.getResponse().getContentAsString())
                .path("transferRequest").path("id").asText();

        // Patient's current hospital MUST STILL BE Hospital A while pending
        mockMvc.perform(get("/api/healthcare/patient/registered-hospital")
                        .header("Authorization", "Bearer " + patientToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.hospitalId").value(hospitalAId));

        // Old Hospital A cannot approve a transfer meant for Hospital B (403)
        mockMvc.perform(post("/api/hospital/transfer-requests/" + txReqId1 + "/approve")
                        .header("Authorization", "Bearer " + hospitalAToken))
                .andExpect(status().isForbidden());

        // Destination Hospital B rejects -> current hospital remains Hospital A
        mockMvc.perform(post("/api/hospital/transfer-requests/" + txReqId1 + "/reject")
                        .header("Authorization", "Bearer " + hospitalBToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"reason\":\"Ward full this week\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.transferRequest.status").value("REJECTED"));

        mockMvc.perform(get("/api/healthcare/patient/registered-hospital")
                        .header("Authorization", "Bearer " + patientToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.hospitalId").value(hospitalAId));

        // New transfer request -> Hospital B approves -> APPROVED & Hospital B becomes active
        MvcResult txRes2 = mockMvc.perform(post("/api/healthcare/patient/transfer-requests")
                        .header("Authorization", "Bearer " + patientToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "toHospitalId", hospitalBId,
                                "transferReason", "Second request after ward capacity update"
                        ))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.transferRequest.status").value("PENDING_APPROVAL"))
                .andReturn();
        String txReqId2 = objectMapper.readTree(txRes2.getResponse().getContentAsString())
                .path("transferRequest").path("id").asText();

        mockMvc.perform(post("/api/hospital/transfer-requests/" + txReqId2 + "/approve")
                        .header("Authorization", "Bearer " + hospitalBToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.transferRequest.status").value("APPROVED"));

        mockMvc.perform(get("/api/healthcare/patient/registered-hospital")
                        .header("Authorization", "Bearer " + patientToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.hospitalId").value(hospitalBId));

        assertNotNull(facilityRepository.findById(hospitalBId).orElseThrow());
    }
}
