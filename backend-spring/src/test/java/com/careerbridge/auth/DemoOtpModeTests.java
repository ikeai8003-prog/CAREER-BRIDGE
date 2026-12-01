package com.careerbridge.auth;

import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

import java.time.Instant;
import java.util.Map;

import static org.hamcrest.Matchers.matchesPattern;
import static org.hamcrest.Matchers.not;
import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

class DemoOtpModeTests {

    @Nested
    @SpringBootTest
    @AutoConfigureMockMvc
    @ActiveProfiles("test")
    @TestPropertySource(properties = {
            "careerbridge.otp.mode=DEMO",
            "careerbridge.otp.resend-cooldown-seconds=30",
            "careerbridge.sms.otp-expiration-seconds=300",
            "careerbridge.sms.max-attempts=3"
    })
    class DemoModeFlows {

        @Autowired
        private MockMvc mockMvc;

        @Autowired
        private ObjectMapper objectMapper;

        @Autowired
        private MobileOtpVerificationRepository otpRepository;

        @Test
        void signupAndLoginWithDemoOtpShouldVerifyAndPreventReuse() throws Exception {
            String phone = "9811112233";
            String normalizedPhone = "+919811112233";

            // 1. Signup OTP send in DEMO mode returns random 6-digit demoOtp
            MvcResult sendRes = mockMvc.perform(post("/api/auth/otp/send")
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(objectMapper.writeValueAsString(Map.of("phone", phone, "purpose", "SIGNUP"))))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.otpMode").value("DEMO"))
                    .andExpect(jsonPath("$.demoOtp").value(matchesPattern("^[0-9]{6}$")))
                    .andExpect(jsonPath("$.expiresInSeconds").value(300))
                    .andReturn();

            JsonNode sendJson = objectMapper.readTree(sendRes.getResponse().getContentAsString());
            String demoOtp = sendJson.get("demoOtp").asText();
            assertNotEquals("123456", demoOtp);
            assertFalse(normalizedPhone.endsWith(demoOtp));

            // Stored OTP in DB must be hashed (BCrypt), never plaintext
            MobileOtpVerification stored = otpRepository
                    .findTopByPhoneAndPurposeOrderByCreatedAtDesc(normalizedPhone, "SIGNUP")
                    .orElseThrow();
            assertNotEquals(demoOtp, stored.getOtpHash());
            assertTrue(stored.getOtpHash().startsWith("$2"));

            // 2. Verify Signup OTP
            MvcResult verRes = mockMvc.perform(post("/api/auth/otp/verify")
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(objectMapper.writeValueAsString(Map.of("phone", phone, "otp", demoOtp, "purpose", "SIGNUP"))))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.verified").value(true))
                    .andReturn();
            String token = objectMapper.readTree(verRes.getResponse().getContentAsString()).get("otpVerificationToken").asText();

            // Complete registration
            mockMvc.perform(post("/api/auth/register-mobile")
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(objectMapper.writeValueAsString(Map.of(
                                    "fullName", "Demo OTP User",
                                    "phone", phone,
                                    "otpVerificationToken", token))))
                    .andExpect(status().isCreated())
                    .andExpect(jsonPath("$.token").isNotEmpty());

            // 3. Reusing consumed signup token must fail
            mockMvc.perform(post("/api/auth/register-mobile")
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(objectMapper.writeValueAsString(Map.of(
                                    "fullName", "Replay User",
                                    "phone", phone,
                                    "otpVerificationToken", token))))
                    .andExpect(status().isBadRequest());

            // 4. Login with Demo OTP
            MvcResult loginSendRes = mockMvc.perform(post("/api/auth/otp/send")
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(objectMapper.writeValueAsString(Map.of("phone", phone, "purpose", "LOGIN"))))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.otpMode").value("DEMO"))
                    .andExpect(jsonPath("$.demoOtp").value(matchesPattern("^[0-9]{6}$")))
                    .andReturn();
            String loginOtp = objectMapper.readTree(loginSendRes.getResponse().getContentAsString()).get("demoOtp").asText();

            // Verify login OTP returns JWT
            MvcResult loginVerRes = mockMvc.perform(post("/api/auth/otp/verify")
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(objectMapper.writeValueAsString(Map.of("phone", phone, "otp", loginOtp, "purpose", "LOGIN"))))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.verified").value(true))
                    .andExpect(jsonPath("$.token").isNotEmpty())
                    .andReturn();
            String userJwt = objectMapper.readTree(loginVerRes.getResponse().getContentAsString()).get("token").asText();

            // Mobile-only user (email == null) can load /api/healthcare/patient without NullPointerException
            mockMvc.perform(get("/api/healthcare/patient")
                            .header("Authorization", "Bearer " + userJwt))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.patient").exists());

            // 5. Reusing verified LOGIN OTP must be rejected (OTP reuse prevention)
            mockMvc.perform(post("/api/auth/otp/verify")
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(objectMapper.writeValueAsString(Map.of("phone", phone, "otp", loginOtp, "purpose", "LOGIN"))))
                    .andExpect(status().isBadRequest());
        }

        @Test
        void incorrectAndAttemptLimitedOtpShouldBeRejected() throws Exception {
            String phone = "9822223344";
            MvcResult res = mockMvc.perform(post("/api/auth/otp/send")
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(objectMapper.writeValueAsString(Map.of("phone", phone, "purpose", "SIGNUP"))))
                    .andExpect(status().isOk())
                    .andReturn();

            String demoOtp = objectMapper.readTree(res.getResponse().getContentAsString()).get("demoOtp").asText();
            String wrongOtp = "000000".equals(demoOtp) ? "999999" : "000000";

            for (int i = 0; i < 3; i++) {
                mockMvc.perform(post("/api/auth/otp/verify")
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(objectMapper.writeValueAsString(Map.of("phone", phone, "otp", wrongOtp, "purpose", "SIGNUP"))))
                        .andExpect(status().isBadRequest());
            }

            // 4th attempt exceeds max-attempts=3 even with correct code
            mockMvc.perform(post("/api/auth/otp/verify")
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(objectMapper.writeValueAsString(Map.of("phone", phone, "otp", demoOtp, "purpose", "SIGNUP"))))
                    .andExpect(status().isTooManyRequests());
        }

        @Test
        void expiredOtpShouldBeRejected() throws Exception {
            String phone = "9833334455";
            String normalizedPhone = "+919833334455";
            MvcResult res = mockMvc.perform(post("/api/auth/otp/send")
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(objectMapper.writeValueAsString(Map.of("phone", phone, "purpose", "SIGNUP"))))
                    .andExpect(status().isOk())
                    .andReturn();

            String demoOtp = objectMapper.readTree(res.getResponse().getContentAsString()).get("demoOtp").asText();
            MobileOtpVerification stored = otpRepository
                    .findTopByPhoneAndPurposeOrderByCreatedAtDesc(normalizedPhone, "SIGNUP")
                    .orElseThrow();
            stored.setExpiresAt(Instant.now().minusSeconds(10));
            otpRepository.save(stored);

            mockMvc.perform(post("/api/auth/otp/verify")
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(objectMapper.writeValueAsString(Map.of("phone", phone, "otp", demoOtp, "purpose", "SIGNUP"))))
                    .andExpect(status().isBadRequest())
                    .andExpect(jsonPath("$.message").value(org.hamcrest.Matchers.containsString("expired")));
        }

        @Test
        void resendCooldownEnforcedAndMultipleUsersGetDifferentOtps() throws Exception {
            String phone1 = "9844445566";
            String phone2 = "9855556677";

            MvcResult r1 = mockMvc.perform(post("/api/auth/otp/send")
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(objectMapper.writeValueAsString(Map.of("phone", phone1, "purpose", "SIGNUP"))))
                    .andExpect(status().isOk())
                    .andReturn();
            String otp1 = objectMapper.readTree(r1.getResponse().getContentAsString()).get("demoOtp").asText();

            // Immediate resend within 30s cooldown returns 429
            mockMvc.perform(post("/api/auth/otp/send")
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(objectMapper.writeValueAsString(Map.of("phone", phone1, "purpose", "SIGNUP"))))
                    .andExpect(status().isTooManyRequests());

            // Different user receives an independent OTP
            MvcResult r2 = mockMvc.perform(post("/api/auth/otp/send")
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(objectMapper.writeValueAsString(Map.of("phone", phone2, "purpose", "SIGNUP"))))
                    .andExpect(status().isOk())
                    .andReturn();
            String otp2 = objectMapper.readTree(r2.getResponse().getContentAsString()).get("demoOtp").asText();

            // Cross-verification with User 1's OTP for User 2 must fail
            if (!otp1.equals(otp2)) {
                mockMvc.perform(post("/api/auth/otp/verify")
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(objectMapper.writeValueAsString(Map.of("phone", phone2, "otp", otp1, "purpose", "SIGNUP"))))
                        .andExpect(status().isBadRequest());
            }
        }
        @Test
        void emailRegisteredUserWithPhoneCanLoginViaOtp() throws Exception {
            mockMvc.perform(post("/api/auth/register")
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(objectMapper.writeValueAsString(Map.of(
                                    "fullName", "Email Phone User",
                                    "email", "emailphone.test@example.com",
                                    "phone", "9899887766",
                                    "password", "Secret@123",
                                    "role", "RETURNER",
                                    "lifeSituation", "OTHER"))))
                    .andExpect(status().isCreated());

            mockMvc.perform(post("/api/auth/otp/send")
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(objectMapper.writeValueAsString(Map.of("phone", "9899887766", "purpose", "LOGIN"))))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.otpMode").value("DEMO"))
                    .andExpect(jsonPath("$.demoOtp").value(matchesPattern("^[0-9]{6}$")));
        }
    }

    @Nested
    @SpringBootTest
    @AutoConfigureMockMvc
    @ActiveProfiles("test")
    @TestPropertySource(properties = {
            "careerbridge.otp.mode=SMS",
            "careerbridge.sms.provider=dev"
    })
    class SmsModeDoesNotExposeOtp {

        @Autowired
        private MockMvc mockMvc;

        @Test
        void smsModeNeverExposesDemoOtp() throws Exception {
            mockMvc.perform(post("/api/auth/otp/send")
                            .contentType(MediaType.APPLICATION_JSON)
                            .content("{\"phone\":\"9866667788\",\"purpose\":\"SIGNUP\"}"))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.otpMode").value("SMS"))
                    .andExpect(jsonPath("$.demoOtp").doesNotExist());
        }
    }

    @Nested
    @SpringBootTest
    @AutoConfigureMockMvc
    @ActiveProfiles({"test", "prod"})
    @TestPropertySource(properties = {
            "careerbridge.otp.mode=DEMO",
            "careerbridge.sms.provider=dev"
    })
    class ProductionProfileNeverExposesOtp {

        @Autowired
        private MockMvc mockMvc;

        @Test
        void productionProfileIgnoresDemoModeAndBlocksDevGateway() throws Exception {
            mockMvc.perform(post("/api/auth/otp/send")
                            .contentType(MediaType.APPLICATION_JSON)
                            .content("{\"phone\":\"9877778899\",\"purpose\":\"SIGNUP\"}"))
                    .andExpect(status().isServiceUnavailable())
                    .andExpect(jsonPath("$.demoOtp").doesNotExist());
        }
    }
}
