package com.careerbridge.ai;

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

import java.util.UUID;

import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.greaterThan;
import static org.hamcrest.Matchers.hasItem;
import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.is;
import static org.hamcrest.Matchers.not;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class Module4SkillGapAndInterviewTests {

    @Autowired private MockMvc mockMvc;
    @Autowired private UserRepository userRepository;
    @Autowired private ProfileRepository profileRepository;
    @Autowired private PasswordEncoder passwordEncoder;
    @Autowired private JwtService jwtService;
    @Autowired private ObjectMapper objectMapper;

    private record AuthAccount(User user, String token) {}

    private AuthAccount createAccount(String prefix, String role, String skills) {
        User u = new User();
        u.setId(UUID.randomUUID().toString());
        u.setEmail(prefix + "-" + UUID.randomUUID().toString().substring(0, 6) + "@careerbridge.test");
        u.setPassword(passwordEncoder.encode("StrongPass!123"));
        u.setRole(role);
        u.setStatus("ACTIVE");
        userRepository.save(u);

        Profile p = new Profile();
        p.setId(UUID.randomUUID().toString());
        p.setUserId(u.getId());
        p.setFullName("Test " + prefix);
        p.setSkills(skills);
        p.setProfileVisibility("PUBLIC");
        p.setReadinessScore(75);
        profileRepository.save(p);

        return new AuthAccount(u, jwtService.generateToken(u.getId(), u.getEmail(), role, "PUBLIC"));
    }

    @Test
    void dynamicSkillGapSupportsTechnicalAndNonTechnicalRolesWithIndependentRoadmapSteps() throws Exception {
        AuthAccount candidate = createAccount("hr-cand", "RETURNER", "Talent Acquisition, Communication");

        mockMvc.perform(post("/api/ai/skill-gap")
                        .header("Authorization", "Bearer " + candidate.token())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "targetRole": "HR Manager",
                                  "assessmentResponses": [
                                    {"skill": "HR Operations", "confidence": "HIGH"}
                                  ]
                                }
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.targetRole", is("HR Manager")))
                .andExpect(jsonPath("$.roleCategory", containsString("Human Resources")))
                .andExpect(jsonPath("$.matchedSkills", hasItem("Talent Acquisition")))
                .andExpect(jsonPath("$.matchedSkills", hasItem("HR Operations")))
                .andExpect(jsonPath("$.missingSkills", not(hasItem("Spring Boot"))))
                .andExpect(jsonPath("$.recommendations", hasSize(greaterThan(0))))
                .andExpect(jsonPath("$.recommendations[0].roadmapSteps", hasSize(greaterThan(0))));
    }

    @Test
    void adaptiveMockInterviewEnforcesTurnFlowOwnershipAndExplicitHrSharingConsent() throws Exception {
        AuthAccount candidate = createAccount("int-cand", "RETURNER", "Java, Spring Boot, SQL");
        AuthAccount peer = createAccount("peer-cand", "RETURNER", "React");
        AuthAccount employer = createAccount("hr-emp", "EMPLOYER", "");

        // 1. Start 2-question adaptive mock interview session
        MvcResult startRes = mockMvc.perform(post("/api/ai/interview/sessions/start")
                        .header("Authorization", "Bearer " + candidate.token())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "targetRole": "Java Backend Developer",
                                  "maxQuestions": 2
                                }
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.completed", is(false)))
                .andExpect(jsonPath("$.currentQuestion.questionNumber", is(1)))
                .andExpect(jsonPath("$.session.shareWithHrConsent", is(false)))
                .andReturn();

        JsonNode startJson = objectMapper.readTree(startRes.getResponse().getContentAsString());
        String sessionId = startJson.get("session").get("id").asText();

        // Cross-user cannot submit answers to someone else's session
        mockMvc.perform(post("/api/ai/interview/sessions/" + sessionId + "/answer")
                        .header("Authorization", "Bearer " + peer.token())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"answer\":\"Stealing attempt\"}"))
                .andExpect(status().isForbidden());

        // 2. Submit brief Q1 answer -> adaptive FOLLOW_UP generated for Q2
        mockMvc.perform(post("/api/ai/interview/sessions/" + sessionId + "/answer")
                        .header("Authorization", "Bearer " + candidate.token())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"answer\":\"I built APIs in Java.\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.completed", is(false)))
                .andExpect(jsonPath("$.currentQuestion.questionNumber", is(2)))
                .andExpect(jsonPath("$.currentQuestion.questionType", is("FOLLOW_UP")));

        // 3. Submit detailed Q2 answer -> weighted evaluation completed, consent still false
        mockMvc.perform(post("/api/ai/interview/sessions/" + sessionId + "/answer")
                        .header("Authorization", "Bearer " + candidate.token())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"answer\":\"I redesigned our payment microservice in Spring Boot and MySQL, reduced p95 latency by 35%, and led 4 team code reviews weekly.\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.completed", is(true)))
                .andExpect(jsonPath("$.session.status", is("COMPLETED")))
                .andExpect(jsonPath("$.session.shareWithHrConsent", is(false)))
                .andExpect(jsonPath("$.evaluation.overallScore", greaterThan(30)));

        // 4. Employer MUST NOT see unconsented interview report
        mockMvc.perform(get("/api/employer/candidates/" + candidate.user().getId() + "/passport")
                        .header("Authorization", "Bearer " + employer.token()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.candidate.sharedInterviewReports", hasSize(0)));

        // 5. Cross-user cannot toggle consent; candidate grants explicit consent
        mockMvc.perform(put("/api/ai/interview/sessions/" + sessionId + "/consent")
                        .header("Authorization", "Bearer " + peer.token())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"shareWithHrConsent\": true}"))
                .andExpect(status().isForbidden());

        mockMvc.perform(put("/api/ai/interview/sessions/" + sessionId + "/consent")
                        .header("Authorization", "Bearer " + candidate.token())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"shareWithHrConsent\": true}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.session.shareWithHrConsent", is(true)));

        // 6. Employer CAN now see ONLY consented report
        mockMvc.perform(get("/api/employer/candidates/" + candidate.user().getId() + "/passport")
                        .header("Authorization", "Bearer " + employer.token()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.candidate.sharedInterviewReports", hasSize(1)))
                .andExpect(jsonPath("$.candidate.sharedInterviewReports[0].sessionId", is(sessionId)))
                .andExpect(jsonPath("$.candidate.sharedInterviewReports[0].targetRole", is("Java Backend Developer")));
    }
}
