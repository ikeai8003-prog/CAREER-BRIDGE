package com.careerbridge.notifications;

import com.careerbridge.healthcare.HealthcareFacility;
import com.careerbridge.healthcare.HealthcareFacilityRepository;
import com.careerbridge.healthcare.HospitalStaff;
import com.careerbridge.healthcare.HospitalStaffRepository;
import com.careerbridge.healthcare.MaternalPatient;
import com.careerbridge.healthcare.MaternalPatientRepository;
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
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

import java.time.LocalDate;
import java.util.Map;

import static org.hamcrest.Matchers.*;
import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class HospitalNotificationPipelineTests {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private ProfileRepository profileRepository;

    @Autowired
    private HealthcareFacilityRepository facilityRepository;

    @Autowired
    private HospitalStaffRepository staffRepository;

    @Autowired
    private MaternalPatientRepository patientRepository;

    @Autowired
    private PasswordEncoder passwordEncoder;

    private record HospitalAccount(User user, HealthcareFacility facility, HospitalStaff doctor) {}

    private HospitalAccount createVerifiedHospital(String suffix) {
        User u = new User();
        u.setEmail("hosp." + suffix + "@test.org");
        u.setPassword(passwordEncoder.encode("HospPass@123"));
        u.setRole("HOSPITAL_ADMIN");
        u.setStatus("ACTIVE");
        u.setMustChangePassword(false);
        u = userRepository.save(u);

        Profile p = new Profile();
        p.setUserId(u.getId());
        p.setFullName("Admin " + suffix);
        p.setLifeSituation("HOSPITAL");
        profileRepository.save(p);

        HealthcareFacility f = new HealthcareFacility();
        f.setOwnerUserId(u.getId());
        f.setName("Hospital " + suffix);
        f.setFacilityType("HOSPITAL");
        f.setCity("Bengaluru");
        f.setLocation("Main Road " + suffix);
        f.setRegistrationNumber("REG-" + suffix);
        f.setSpecialties("Obstetrics, Gynecology, Maternity & NICU");
        f.setEmail(u.getEmail());
        f.setPhone("980000" + suffix.hashCode());
        f.setVerificationStatus("VERIFIED");
        f.setIsVerified(true);
        f.setIsActive(true);
        f = facilityRepository.save(f);

        HospitalStaff adminStaff = new HospitalStaff();
        adminStaff.setHospitalId(f.getId());
        adminStaff.setUserId(u.getId());
        adminStaff.setStaffRole("HOSPITAL_ADMIN");
        adminStaff.setFullName("Admin " + suffix);
        adminStaff.setIsActive(true);
        staffRepository.save(adminStaff);

        HospitalStaff doc = new HospitalStaff();
        doc.setHospitalId(f.getId());
        doc.setUserId(u.getId());
        doc.setStaffRole("DOCTOR");
        doc.setFullName("Dr. Meera " + suffix);
        doc.setIsActive(true);
        doc.setConsultationDays("Monday - Sunday");
        doc.setConsultationTimings("08:00 AM - 08:00 PM");
        doc = staffRepository.save(doc);

        return new HospitalAccount(u, f, doc);
    }

    private String loginHospital(String email) throws Exception {
        MvcResult res = mockMvc.perform(post("/api/hospital/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("email", email, "password", "HospPass@123"))))
                .andExpect(status().isOk())
                .andReturn();
        return objectMapper.readTree(res.getResponse().getContentAsString()).get("token").asText();
    }

    private String registerPatient(String suffix) throws Exception {
        String email = "patient." + suffix + "@test.org";
        MvcResult res = mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "fullName", "Patient " + suffix,
                                "email", email,
                                "password", "PatPass@123",
                                "role", "RETURNER",
                                "lifeSituation", "PREGNANT",
                                "pregnancyStage", "Second Trimester",
                                "expectedDeliveryDate", LocalDate.now().plusDays(90).toString()))))
                .andExpect(status().isCreated())
                .andReturn();
        return objectMapper.readTree(res.getResponse().getContentAsString()).get("token").asText();
    }

    @Test
    void fullHospitalNotificationLifecycleAndIsolation() throws Exception {
        HospitalAccount hospA = createVerifiedHospital("alpha1");
        HospitalAccount hospB = createVerifiedHospital("beta2");

        String hospAToken = loginHospital(hospA.user().getEmail());
        String hospBToken = loginHospital(hospB.user().getEmail());
        String patientToken = registerPatient("one1");

        // Fresh hospitals should start with 0 notifications (no fake backfill)
        mockMvc.perform(get("/api/hospital/notifications").header("Authorization", "Bearer " + hospAToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.unreadCount").value(0))
                .andExpect(jsonPath("$.notifications", hasSize(0)));

        // Patient registers at Hospital A & approves so appointments/messages work
        mockMvc.perform(post("/api/healthcare/register-hospital")
                        .header("Authorization", "Bearer " + patientToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("hospitalId", hospA.facility().getId()))))
                .andExpect(status().isOk());

        User patientUser = userRepository.findByEmailIgnoreCase("patient.one1@test.org").orElseThrow();
        mockMvc.perform(post("/api/hospital/registration-requests/" + patientUser.getId() + "/approve")
                        .header("Authorization", "Bearer " + hospAToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{}"))
                .andExpect(status().isOk());

        // 1. Patient books appointment -> Hospital A notified
        String apptDate = LocalDate.now().plusDays(2).toString();
        MvcResult bookRes = mockMvc.perform(post("/api/healthcare/patient/appointments")
                        .header("Authorization", "Bearer " + patientToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "hospitalId", hospA.facility().getId(),
                                "doctorStaffId", hospA.doctor().getId(),
                                "appointmentDate", apptDate,
                                "appointmentTime", "10:30 AM",
                                "purpose", "Antenatal Checkup"))))
                .andExpect(status().isCreated())
                .andReturn();
        String apptId = objectMapper.readTree(bookRes.getResponse().getContentAsString()).get("appointment").get("id").asText();

        // 2. Patient cancels appointment -> Hospital A notified
        mockMvc.perform(patch("/api/appointments/" + apptId + "/cancel")
                        .header("Authorization", "Bearer " + patientToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"reason\":\"Need another slot\"}"))
                .andExpect(status().isOk());

        // 3. Patient sends message -> Hospital A notified ONLY (not Hospital B!)
        mockMvc.perform(post("/api/healthcare/patient/messages")
                        .header("Authorization", "Bearer " + patientToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "hospitalId", hospA.facility().getId(),
                                "messageText", "Hello doctor, quick question on vitamins."))))
                .andExpect(status().isCreated());

        // 4. Patient requests hospital transfer A -> B -> both A & B receive transfer notifications
        mockMvc.perform(post("/api/healthcare/patient/transfer-requests")
                        .header("Authorization", "Bearer " + patientToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "toHospitalId", hospB.facility().getId(),
                                "transferReason", "Relocating closer to Hospital B",
                                "medicalRecordConsent", true))))
                .andExpect(status().isCreated());

        // Verify Hospital A receives all notifications via GET /api/notifications/hospital
        MvcResult aNotifRes = mockMvc.perform(get("/api/notifications/hospital")
                        .header("Authorization", "Bearer " + hospAToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.platform").value("HOSPITAL"))
                .andExpect(jsonPath("$.unreadCount", greaterThanOrEqualTo(4)))
                .andExpect(jsonPath("$.notifications[*].title", hasItem(containsString("Cancelled"))))
                .andReturn();

        JsonNode aJson = objectMapper.readTree(aNotifRes.getResponse().getContentAsString());
        long initialUnread = aJson.get("unreadCount").asLong();
        String firstNotifId = aJson.get("notifications").get(0).get("id").asText();

        // Hospital B only has transfer notification from A->B, zero booking/message notifications from A
        mockMvc.perform(get("/api/notifications/hospital")
                        .header("Authorization", "Bearer " + hospBToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.notifications", hasSize(1)))
                .andExpect(jsonPath("$.notifications[0].title", containsString("Transfer")));

        // 5. Mark one read -> unread count decreases
        mockMvc.perform(put("/api/notifications/" + firstNotifId + "/read")
                        .header("Authorization", "Bearer " + hospAToken))
                .andExpect(status().isOk());
        mockMvc.perform(get("/api/notifications/hospital/unread-count")
                        .header("Authorization", "Bearer " + hospAToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.unreadCount").value(initialUnread - 1));

        // Isolation check: Hospital B cannot mark Hospital A's notification read
        mockMvc.perform(put("/api/notifications/" + firstNotifId + "/read")
                        .header("Authorization", "Bearer " + hospBToken))
                .andExpect(status().isNotFound());

        // 6. Mark all read -> unread count becomes 0
        mockMvc.perform(put("/api/notifications/read-all")
                        .header("Authorization", "Bearer " + hospAToken))
                .andExpect(status().isOk());
        mockMvc.perform(get("/api/notifications/hospital/unread-count")
                        .header("Authorization", "Bearer " + hospAToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.unreadCount").value(0));

        // 7 & 8. Re-login and re-fetch -> persisted notifications remain loaded, read state preserved
        String freshHospAToken = loginHospital(hospA.user().getEmail());
        mockMvc.perform(get("/api/hospital/notifications")
                        .header("Authorization", "Bearer " + freshHospAToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.unreadCount").value(0))
                .andExpect(jsonPath("$.notifications", hasSize(greaterThanOrEqualTo(4))));

        // 10. Patient cannot access hospital notifications endpoint (403) and only sees own patient notifications
        mockMvc.perform(get("/api/notifications/hospital")
                        .header("Authorization", "Bearer " + patientToken))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/api/notifications")
                        .header("Authorization", "Bearer " + patientToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.platform").value("PREGNANT"))
                .andExpect(jsonPath("$.notifications[*].platform", everyItem(equalTo("PREGNANT"))))
                .andExpect(jsonPath("$.notifications[*].title", hasItem(containsString("Registration Approved"))));
    }
}
