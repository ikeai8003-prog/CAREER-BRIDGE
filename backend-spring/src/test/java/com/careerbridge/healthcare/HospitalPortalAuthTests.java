package com.careerbridge.healthcare;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

import java.util.Map;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class HospitalPortalAuthTests {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Test
    void hospitalRegisterLoginAndChangePasswordShouldWork() throws Exception {
        Map<String, Object> registerBody = Map.ofEntries(
                Map.entry("hospitalName", "Sunshine Maternity Care"),
                Map.entry("registrationNumber", "REG-HOSP-2026-88"),
                Map.entry("contactPersonName", "Dr. Kavita Rao"),
                Map.entry("email", "admin@sunshinematernity.org"),
                Map.entry("phone", "9876501234"),
                Map.entry("location", "12 MG Road"),
                Map.entry("city", "Bengaluru"),
                Map.entry("state", "Karnataka"),
                Map.entry("username", "sunshine_admin@sunshinematernity.org"),
                Map.entry("password", "TempPass@123"),
                Map.entry("confirmPassword", "TempPass@123"),
                Map.entry("registrationCertificateUrl", "data:application/pdf;base64,JVBERi0xLjQ=")
        );

        mockMvc.perform(post("/api/hospital/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(registerBody)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.token").isNotEmpty())
                .andExpect(jsonPath("$.hospital.name").value("Sunshine Maternity Care"));

        // Invalid credentials must return 401
        mockMvc.perform(post("/api/hospital/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"sunshine_admin@sunshinematernity.org\",\"password\":\"WrongPass\"}"))
                .andExpect(status().isUnauthorized());

        // Valid hospital login returns token, user, hospital, staff, and mustChangePassword=false
        MvcResult loginRes = mockMvc.perform(post("/api/hospital/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"sunshine_admin@sunshinematernity.org\",\"password\":\"TempPass@123\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.token").isNotEmpty())
                .andExpect(jsonPath("$.hospital.name").value("Sunshine Maternity Care"))
                .andExpect(jsonPath("$.mustChangePassword").value(false))
                .andReturn();

        JsonNode json = objectMapper.readTree(loginRes.getResponse().getContentAsString());
        String token = json.get("token").asText();

        // Hospital change-password succeeds with valid Bearer JWT
        mockMvc.perform(post("/api/hospital/change-password")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"currentPassword\":\"TempPass@123\",\"newPassword\":\"NewPermPass@456\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.mustChangePassword").value(false));

        // New password works for subsequent login
        mockMvc.perform(post("/api/hospital/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"sunshine_admin@sunshinematernity.org\",\"password\":\"NewPermPass@456\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.token").isNotEmpty());
    }
}
