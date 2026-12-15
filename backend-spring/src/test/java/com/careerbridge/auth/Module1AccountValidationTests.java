package com.careerbridge.auth;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import tools.jackson.databind.ObjectMapper;

import java.util.Map;

import static org.hamcrest.Matchers.containsString;
import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class Module1AccountValidationTests {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Test
    void indiaPhoneValidationShouldRejectNumbersStartingWithZeroThroughFive() {
        for (String bad : new String[]{"0876543210", "1876543210", "2876543210", "3876543210", "4876543210", "5876543210", "98765"}) {
            assertThrows(Exception.class,
                    () -> ValidationUtils.parseAndValidatePhone(bad, "IN", "+91", bad),
                    "Expected rejection for " + bad);
        }
        ValidationUtils.ValidatedPhone ok = ValidationUtils.parseAndValidatePhone("9876543210", "IN", "+91", "9876543210");
        assertEquals("+919876543210", ok.e164());
        assertEquals("+91", ok.countryCallingCode());
        assertEquals("9876543210", ok.nationalNumber());
    }

    @Test
    void internationalPhoneValidationShouldFollowCountrySpecificRules() {
        ValidationUtils.ValidatedPhone us = ValidationUtils.parseAndValidatePhone("4155552671", "US", "+1", "4155552671");
        assertEquals("+14155552671", us.e164());
        assertEquals("+1", us.countryCallingCode());

        ValidationUtils.ValidatedPhone uk = ValidationUtils.parseAndValidatePhone("7911123456", "GB", "+44", "7911123456");
        assertEquals("+447911123456", uk.e164());

        // Starting with 4 in US/UK is valid if country rules allow, whereas 123 is invalid everywhere
        assertThrows(Exception.class, () -> ValidationUtils.parseAndValidatePhone("123", "US", "+1", "123"));
    }

    @Test
    void registerShouldRejectWeakPasswordAndInvalidIndiaMobileAndDuplicatePhone() throws Exception {
        // Weak password (missing special char)
        mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "fullName", "Weak Pass User",
                                "email", "weakpass@example.com",
                                "password", "WeakPass123",
                                "role", "EMPLOYER",
                                "phone", "9812345678",
                                "countryIso", "IN"
                        ))))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message", containsString("special character")));

        // Invalid India number starting with 5
        mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "fullName", "Bad Phone User",
                                "email", "badphone@example.com",
                                "password", "StrongPass@123",
                                "role", "EMPLOYER",
                                "phone", "5812345678",
                                "countryIso", "IN"
                        ))))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message", containsString("6, 7, 8 or 9")));

        // Valid employer registration with US phone
        mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "fullName", "Valid US Employer",
                                "email", "us.employer@example.com",
                                "password", "StrongPass@123",
                                "confirmPassword", "StrongPass@123",
                                "role", "EMPLOYER",
                                "phoneCountryCode", "+1",
                                "phoneNationalNumber", "4155552672",
                                "countryIso", "US"
                        ))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.user.phone").value("+14155552672"))
                .andExpect(jsonPath("$.user.phoneCountryCode").value("+1"))
                .andExpect(jsonPath("$.user.phoneNationalNumber").value("4155552672"));

        // Duplicate normalized phone rejected
        mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "fullName", "Duplicate US Employer",
                                "email", "us.employer2@example.com",
                                "password", "StrongPass@123",
                                "role", "EMPLOYER",
                                "phone", "+14155552672",
                                "countryIso", "US"
                        ))))
                .andExpect(status().isConflict());
    }
}
