package com.careerbridge.dashboard;

import com.careerbridge.profiles.Profile;
import com.careerbridge.profiles.ProfileRepository;
import com.careerbridge.users.User;
import com.careerbridge.users.UserRepository;
import com.careerbridge.security.JwtService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;

import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

/** Onboarding can only be completed with real consent, and stage answers are kept. */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class OnboardingConsentTests {

    @Autowired MockMvc mvc;
    @Autowired UserRepository users;
    @Autowired ProfileRepository profiles;
    @Autowired JwtService jwt;

    private User newUser() {
        User u = new User();
        u.setEmail("onb-" + UUID.randomUUID() + "@test.local");
        u.setPassword("x");
        u.setRole("RETURNER");
        u.setStatus("ACTIVE");
        u = users.save(u);
        Profile p = new Profile();
        p.setUserId(u.getId());
        p.setFullName("Test User");
        profiles.save(p);
        return u;
    }

    private String auth(User u) {
        return "Bearer " + jwt.generateToken(u.getId(), u.getEmail(), u.getRole(), u.getStatus());
    }

    @Test
    void newProfilesHaveNoAssumedConsentOrSkills() {
        Profile p = profiles.findByUserId(newUser().getId()).orElseThrow();
        assertThat(p.getConsentAccepted()).isFalse();
        assertThat(p.getSkills()).isNull();
    }

    @Test
    void savingNeedsWithoutConsentDoesNotCompleteOnboarding() throws Exception {
        User u = newUser();
        for (String url : new String[]{"/api/dashboard/preferences", "/api/onboarding/profile"}) {
            mvc.perform(put(url).header("Authorization", auth(u)).contentType(MediaType.APPLICATION_JSON)
                            .content("{\"lifeSituation\":\"PREGNANT\",\"selectedNeeds\":[\"HEALTHCARE_WELLNESS\"]}"))
                    .andExpect(status().isOk()).andExpect(jsonPath("$.isOnboardingCompleted").value(false));
        }
        mvc.perform(get("/api/onboarding/profile").header("Authorization", auth(u)))
                .andExpect(jsonPath("$.isOnboardingCompleted").value(false));
        mvc.perform(post("/api/onboarding/complete").header("Authorization", auth(u)).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"lifeSituation\":\"PREGNANT\",\"selectedNeeds\":[\"HEALTHCARE_WELLNESS\"],\"privacyAccepted\":true}"))
                .andExpect(status().isBadRequest());
        assertThat(profiles.findByUserId(u.getId()).orElseThrow().getOnboardingCompleted()).isFalse();
    }

    @Test
    void completingWithConsentSavesStageAnswers() throws Exception {
        User u = newUser();
        mvc.perform(post("/api/onboarding/complete").header("Authorization", auth(u)).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"lifeSituation\":\"PREGNANT\",\"selectedNeeds\":[\"PREGNANCY_MATERNITY\",\"CAREER_GUIDANCE\"],"
                                + "\"pregnancyStage\":\"Second Trimester\",\"expectedDeliveryDate\":\"2027-04-10\","
                                + "\"privacyAccepted\":true,\"termsAccepted\":true}"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.isOnboardingCompleted").value(true));
        Profile p = profiles.findByUserId(u.getId()).orElseThrow();
        assertThat(p.getExpectedDeliveryDate()).startsWith("2027-04-10");
        assertThat(p.getPregnancyStage()).isEqualTo("Second Trimester");
        assertThat(p.getConsentAccepted()).isTrue();
        mvc.perform(put("/api/dashboard/preferences").header("Authorization", auth(u)).contentType(MediaType.APPLICATION_JSON)
                .content("{\"expectedDeliveryDate\":\"not-a-date\"}")).andExpect(status().isBadRequest());
    }
}
