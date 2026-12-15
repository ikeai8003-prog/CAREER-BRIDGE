package com.careerbridge.healthcare;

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

import static org.hamcrest.Matchers.containsString;
import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class Module2HealthcareIntegrityTests {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private PasswordEncoder passwordEncoder;

    @Autowired
    private HealthcareFacilityRepository facilityRepository;

    @Test
    void rescheduleRejectionShouldPreserveOriginalConfirmedAppointmentAndSlotsHideUnavailable() throws Exception {
        // 1. Register verified hospital
        String hospEmail = "m2hosp" + System.currentTimeMillis() + "@care.org";
        MvcResult hReg = mockMvc.perform(post("/api/hospital/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.ofEntries(
                                Map.entry("hospitalName", "Grace Maternal Clinic"),
                                Map.entry("registrationNumber", "REG-M2-" + System.currentTimeMillis()),
                                Map.entry("contactPersonName", "Dr. Meera"),
                                Map.entry("email", hospEmail),
                                Map.entry("phone", "9876543219"),
                                Map.entry("location", "10 Residency Road"),
                                Map.entry("city", "Bengaluru"),
                                Map.entry("state", "Karnataka"),
                                Map.entry("username", hospEmail),
                                Map.entry("password", "StrongPass@123"),
                                Map.entry("confirmPassword", "StrongPass@123"),
                                Map.entry("registrationCertificateUrl", "data:application/pdf;base64,JVBERi0=")
                        ))))
                .andExpect(status().isCreated())
                .andReturn();
        JsonNode hNode = objectMapper.readTree(hReg.getResponse().getContentAsString());
        String hospToken = hNode.get("token").asText();
        String hospitalId = hNode.get("hospital").get("id").asText();

        HealthcareFacility fac = facilityRepository.findById(hospitalId).orElseThrow();
        fac.setVerificationStatus("APPROVED");
        fac.setIsVerified(true);
        facilityRepository.save(fac);

        // 2. Register patient
        String patRes = mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "fullName", "Neha Patient",
                                "email", "neha" + System.currentTimeMillis() + "@example.com",
                                "password", "StrongPass@123",
                                "role", "RETURNER",
                                "lifeSituation", "PREGNANT",
                                "pregnancyStage", "Second Trimester",
                                "expectedDeliveryDate", LocalDate.now().plusMonths(4).toString(),
                                "phone", "9876511122"
                        ))))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();
        JsonNode patNode = objectMapper.readTree(patRes);
        String patToken = patNode.get("token").asText();
        String patUserId = patNode.get("user").get("id").asText();

        // Associate patient with hospital and approve registration via hospital portal
        mockMvc.perform(post("/api/healthcare/hospital-register")
                        .header("Authorization", "Bearer " + patToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("hospitalId", hospitalId))))
                .andExpect(status().isOk());

        mockMvc.perform(post("/api/hospital/registration-requests/" + patUserId + "/approve")
                        .header("Authorization", "Bearer " + hospToken))
                .andExpect(status().isOk());

        HealthcareFacility fac2 = new HealthcareFacility();
        fac2.setName("Lotus Care Maternity");
        fac2.setFacilityType("HOSPITAL");
        fac2.setCity("Bengaluru");
        fac2.setState("Karnataka");
        fac2.setLocation("Indiranagar");
        fac2.setPhone("+919876540000");
        fac2.setSpecialties("Obstetrics & Gynecology");
        fac2.setVerificationStatus("APPROVED");
        fac2.setProfileApprovalStatus("APPROVED");
        fac2.setIsVerified(true);
        fac2.setIsActive(true);
        fac2 = facilityRepository.save(fac2);

        // Mandatory transfer reason validation: reject blank or trivial reason with explicit reason message
        mockMvc.perform(post("/api/healthcare/hospital-transfer")
                        .header("Authorization", "Bearer " + patToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "targetHospitalId", fac2.getId(),
                                "transferReason", "   "
                        ))))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message", containsString("transfer reason")));

        // 3. Check slots on a future date -> only available=true slots should be returned
        String origDate = LocalDate.now().plusDays(3).toString();
        String origTime = "10:00 AM";
        String reqNewDate = LocalDate.now().plusDays(4).toString();
        String reqNewTime = "11:30 AM";

        // Past date returns zero slots
        mockMvc.perform(get("/api/healthcare/facilities/" + hospitalId + "/slots")
                        .header("Authorization", "Bearer " + patToken)
                        .param("date", LocalDate.now().minusDays(2).toString()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.slots.length()").value(0));

        // 4. Patient books original appointment & hospital confirms
        String bookRes = mockMvc.perform(post("/api/appointments")
                        .header("Authorization", "Bearer " + patToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "hospitalId", hospitalId,
                                "appointmentDate", origDate,
                                "appointmentTime", origTime,
                                "visitType", "ANTENATAL_CHECKUP",
                                "purpose", "Routine checkup"
                        ))))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();
        String apptId = objectMapper.readTree(bookRes).get("appointmentId").asText();

        mockMvc.perform(patch("/api/hospital/appointments/" + apptId + "/status")
                        .header("Authorization", "Bearer " + hospToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("status", "CONFIRMED"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.appointment.status").value("CONFIRMED"));

        // Verify booked slot is HIDDEN from available slots
        MvcResult slotsAfterBook = mockMvc.perform(get("/api/healthcare/facilities/" + hospitalId + "/slots")
                        .header("Authorization", "Bearer " + patToken)
                        .param("date", origDate))
                .andExpect(status().isOk())
                .andReturn();
        JsonNode slotsArr = objectMapper.readTree(slotsAfterBook.getResponse().getContentAsString()).get("slots");
        for (JsonNode s : slotsArr) {
            assertTrue(s.get("available").asBoolean(), "Returned slot must always be available");
            assertNotEquals(origTime, s.get("time").asText(), "Already booked slot must be hidden");
        }

        // 5. Patient requests reschedule -> original CONFIRMED date/time must remain intact!
        mockMvc.perform(patch("/api/appointments/" + apptId + "/reschedule")
                        .header("Authorization", "Bearer " + patToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "appointmentDate", reqNewDate,
                                "appointmentTime", reqNewTime,
                                "notes", "Need morning checkup"
                        ))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.appointment.status").value("CONFIRMED"))
                .andExpect(jsonPath("$.appointment.appointmentDate").value(origDate))
                .andExpect(jsonPath("$.appointment.appointmentTime").value(origTime))
                .andExpect(jsonPath("$.appointment.rescheduleRequestStatus").value("RESCHEDULE_REQUEST_PENDING"))
                .andExpect(jsonPath("$.appointment.pendingRescheduleDate").value(reqNewDate))
                .andExpect(jsonPath("$.appointment.pendingRescheduleTime").value(reqNewTime));

        // 6. Hospital REJECTS reschedule -> original CONFIRMED appointment MUST remain CONFIRMED with origDate & origTime!
        mockMvc.perform(post("/api/hospital/appointments/" + apptId + "/reschedule-decision")
                        .header("Authorization", "Bearer " + hospToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "action", "REJECT",
                                "rejectionReason", "Doctor unavailable at requested new time"
                        ))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.appointment.status").value("CONFIRMED"))
                .andExpect(jsonPath("$.appointment.appointmentDate").value(origDate))
                .andExpect(jsonPath("$.appointment.appointmentTime").value(origTime))
                .andExpect(jsonPath("$.appointment.rescheduleRequestStatus").value("REJECTED"))
                .andExpect(jsonPath("$.appointment.rescheduleRejectionReason", containsString("Doctor unavailable")));

        // 7. Patient submits another reschedule and Hospital APPROVES -> date & time update and status remains CONFIRMED!
        mockMvc.perform(patch("/api/appointments/" + apptId + "/reschedule")
                        .header("Authorization", "Bearer " + patToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "appointmentDate", reqNewDate,
                                "appointmentTime", reqNewTime,
                                "notes", "Confirmed alternative"
                        ))))
                .andExpect(status().isOk());

        mockMvc.perform(post("/api/hospital/appointments/" + apptId + "/reschedule-decision")
                        .header("Authorization", "Bearer " + hospToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "action", "APPROVE"
                        ))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.appointment.status").value("CONFIRMED"))
                .andExpect(jsonPath("$.appointment.appointmentDate").value(reqNewDate))
                .andExpect(jsonPath("$.appointment.appointmentTime").value(reqNewTime))
                .andExpect(jsonPath("$.appointment.rescheduleRequestStatus").value("APPROVED"));
    }
}
