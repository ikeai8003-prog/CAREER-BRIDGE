package com.careerbridge.learning;

import com.careerbridge.profiles.PassportRepository;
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

import static org.hamcrest.Matchers.hasSize;
import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class Module3And4LmsTests {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private PasswordEncoder passwordEncoder;

    @Autowired
    private PassportRepository passportRepository;

    private String loginToken(String email, String role) throws Exception {
        User user = userRepository.findByEmailIgnoreCase(email).orElseGet(() -> {
            User u = new User();
            u.setEmail(email);
            u.setPassword(passwordEncoder.encode("StrongPass@123"));
            u.setRole(role);
            u.setStatus("ACTIVE");
            return userRepository.save(u);
        });
        MvcResult res = mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("email", user.getEmail(), "password", "StrongPass@123"))))
                .andExpect(status().isOk())
                .andReturn();
        return objectMapper.readTree(res.getResponse().getContentAsString()).get("token").asText();
    }

    @Test
    void manualPassportCreationBlockedAndVerifiedAssignmentPassGeneratesPassportAndCourseCompletion() throws Exception {
        String adminToken = loginToken("m3admin@careerbridge.org", "ADMIN");
        String learnerToken = loginToken("m3learner@careerbridge.org", "RETURNER");

        // 1. Manual passport creation/edit/delete MUST return 403 Forbidden
        mockMvc.perform(post("/api/passport")
                        .header("Authorization", "Bearer " + learnerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "category", "CERTIFICATION",
                                "title", "Self Reported Cert",
                                "description", "Manual entry should fail"
                        ))))
                .andExpect(status().isForbidden());

        // 2. Admin creates course with difficulty = Expert and edits to Easy
        String cRes = mockMvc.perform(post("/api/admin/learning/courses")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "title", "Cloud Architecture Returnship",
                                "difficulty", "Expert",
                                "skillName", "AWS & Docker",
                                "description", "Hands-on cloud course"
                        ))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.course.difficulty").value("Expert"))
                .andReturn().getResponse().getContentAsString();
        String courseId = objectMapper.readTree(cRes).get("course").get("id").asText();

        mockMvc.perform(put("/api/admin/learning/courses/" + courseId)
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("difficulty", "Easy"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.course.difficulty").value("Easy"));

        // Learner curriculum filters by difficulty = Easy
        mockMvc.perform(get("/api/learning/curriculum")
                        .header("Authorization", "Bearer " + learnerToken)
                        .param("difficulty", "Easy"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.courses[?(@.course.id == '" + courseId + "')]").exists());

        // 3. Admin creates assignment-required module with passing score 80% + document lesson + quiz question
        String mRes = mockMvc.perform(post("/api/admin/learning/courses/" + courseId + "/modules")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "title", "Containers Fundamentals",
                                "passingQuizScore", 80,
                                "assignmentRequired", true,
                                "assignmentTitle", "Docker Assessment"
                        ))))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();
        String moduleId = objectMapper.readTree(mRes).get("module").get("id").asText();

        String lRes = mockMvc.perform(post("/api/admin/learning/modules/" + moduleId + "/lessons")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "title", "Container Architecture Guide",
                                "lessonType", "DOCUMENT",
                                "isRequired", true
                        ))))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();
        String lessonId = objectMapper.readTree(lRes).get("lesson").get("id").asText();

        mockMvc.perform(post("/api/admin/learning/modules/" + moduleId + "/practice-questions")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "questionText", "Which command builds a Docker image?",
                                "options", List.of("docker build", "docker run"),
                                "correctOptionIndex", 0
                        ))))
                .andExpect(status().isCreated());

        // 4. Learner marks document lesson complete -> 50% (NOT 100% because assignment is required!)
        mockMvc.perform(post("/api/learning/lessons/" + lessonId + "/complete")
                        .header("Authorization", "Bearer " + learnerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.courseProgress.progressPercent").value(50))
                .andExpect(jsonPath("$.courseProgress.status").value("IN_PROGRESS"));

        // 5. Failing assignment attempt -> 0%, NO passport generated, still 50% IN_PROGRESS
        mockMvc.perform(post("/api/learning/modules/" + moduleId + "/practice")
                        .header("Authorization", "Bearer " + learnerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("selectedOptionIndices", List.of(1)))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.attempt.passed").value(false))
                .andExpect(jsonPath("$.passportGenerated").value(false))
                .andExpect(jsonPath("$.courseProgress.progressPercent").value(50));

        User learner = userRepository.findByEmailIgnoreCase("m3learner@careerbridge.org").orElseThrow();
        assertEquals(0, passportRepository.countByUserId(learner.getId()));

        // 6. Passing assignment attempt -> 100%, COMPLETED course, AND verified Career Gap Passport entry generated!
        mockMvc.perform(post("/api/learning/modules/" + moduleId + "/practice")
                        .header("Authorization", "Bearer " + learnerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("selectedOptionIndices", List.of(0)))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.attempt.passed").value(true))
                .andExpect(jsonPath("$.passportGenerated").value(true))
                .andExpect(jsonPath("$.passportEntry.verifiedByAssignment").value(true))
                .andExpect(jsonPath("$.passportEntry.scorePercent").value(100))
                .andExpect(jsonPath("$.passportEntry.passingThresholdPercent").value(80))
                .andExpect(jsonPath("$.courseProgress.progressPercent").value(100))
                .andExpect(jsonPath("$.courseProgress.status").value("COMPLETED"));

        mockMvc.perform(get("/api/passport")
                        .header("Authorization", "Bearer " + learnerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.entries", hasSize(1)));

        // 7. Save & remove learning item without duplicates
        mockMvc.perform(post("/api/learning/saved")
                        .header("Authorization", "Bearer " + learnerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("itemType", "COURSE", "itemId", courseId))))
                .andExpect(status().isCreated());
        mockMvc.perform(post("/api/learning/saved")
                        .header("Authorization", "Bearer " + learnerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("itemType", "COURSE", "itemId", courseId))))
                .andExpect(status().isCreated());
        mockMvc.perform(get("/api/learning/saved")
                        .header("Authorization", "Bearer " + learnerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.savedItems", hasSize(1)));
        mockMvc.perform(delete("/api/learning/saved/COURSE/" + courseId)
                        .header("Authorization", "Bearer " + learnerToken))
                .andExpect(status().isOk());
        mockMvc.perform(get("/api/learning/saved")
                        .header("Authorization", "Bearer " + learnerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.savedItems", hasSize(0)));
    }
}
