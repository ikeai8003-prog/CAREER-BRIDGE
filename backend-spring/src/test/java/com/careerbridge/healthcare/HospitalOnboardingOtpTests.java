package com.careerbridge.healthcare;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;

import static org.hamcrest.Matchers.containsString;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

/** Hospital applications are refused until the contact phone is verified by OTP. */
@SpringBootTest(properties = "careerbridge.hospital.require-phone-otp=true")
@AutoConfigureMockMvc
@ActiveProfiles("test")
class HospitalOnboardingOtpTests {
    @Autowired MockMvc mvc;

    @Test
    void applicationWithoutVerifiedPhoneIsRejected() throws Exception {
        String body = "{\"hospitalName\":\"OTP Test Hospital\",\"registrationNumber\":\"OTP-1\",\"contactPersonName\":\"A B\","
                + "\"email\":\"otp.hosp@test.local\",\"phone\":\"9876500001\",\"location\":\"Road\",\"city\":\"Pune\",\"state\":\"MH\","
                + "\"username\":\"otphosp\",\"password\":\"Passw0rd!\",\"confirmPassword\":\"Passw0rd!\","
                + "\"registrationCertificateUrl\":\"data:application/pdf;base64,AAAA\",\"otpVerificationToken\":\"fake-token\"}";
        mvc.perform(post("/api/hospital/register").contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isBadRequest())
                .andExpect(content().string(containsString("verify the hospital contact number")));
    }
}
