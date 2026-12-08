package com.careerbridge.learning;

import com.careerbridge.security.JwtService;
import com.careerbridge.users.User;
import com.careerbridge.users.UserRepository;
import org.junit.jupiter.api.BeforeEach;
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

import java.nio.charset.StandardCharsets;
import java.util.Map;

import static org.hamcrest.Matchers.hasSize;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class TutorialResourceLinksTests {

    @Autowired private MockMvc mockMvc;
    @Autowired private ObjectMapper objectMapper;
    @Autowired private UserRepository userRepository;
    @Autowired private PasswordEncoder passwordEncoder;
    @Autowired private JwtService jwtService;
    @Autowired private LessonResourceLinkRepository resourceLinkRepository;

    private String adminToken;
    private String learnerToken;

    @BeforeEach
    void setupUsers() {
        User admin = ensureUser("tut-admin@careerbridge.test", "ADMIN");
        User learner = ensureUser("tut-learner@careerbridge.test", "USER");
        adminToken = jwtService.generateToken(admin.getId(), admin.getEmail(), admin.getRole(), admin.getStatus());
        learnerToken = jwtService.generateToken(learner.getId(), learner.getEmail(), learner.getRole(), learner.getStatus());
    }

    private User ensureUser(String email, String role) {
        return userRepository.findByEmailIgnoreCase(email).orElseGet(() -> {
            User u = new User();
            u.setEmail(email);
            u.setPassword(passwordEncoder.encode("TestPass123!"));
            u.setRole(role);
            u.setStatus("ACTIVE");
            return userRepository.save(u);
        });
    }

    private JsonNode json(MvcResult res) throws Exception {
        return objectMapper.readTree(res.getResponse().getContentAsString(StandardCharsets.UTF_8));
    }

    @Test
    void learningResourcesValidateUrlsAndPreserveFullExternalUrlsForLearners() throws Exception {
        String youtubeUrl = "https://www.youtube.com/watch?v=HXV3zeQKqGY&t=120s";
        String sqlBoltUrl = "https://sqlbolt.com/lesson/select_queries_introduction";
        String docsUrl = "https://react.dev/learn/state-a-components-memory#adding-a-state-variable";

        // Reject unsafe protocols
        mockMvc.perform(post("/api/admin/learning/resources")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "title", "Bad JS Link",
                                "skill", "SQL",
                                "resource_url", "javascript:alert(1)"
                        ))))
                .andExpect(status().isBadRequest());

        mockMvc.perform(post("/api/admin/learning/resources")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "title", "Bad Data Link",
                                "skill", "SQL",
                                "resource_url", "data:text/html,<script>alert(1)</script>"
                        ))))
                .andExpect(status().isBadRequest());

        // Create valid YouTube, SQLBolt, and Documentation resources
        mockMvc.perform(post("/api/admin/learning/resources")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "title", "SQL Full Video Tutorial",
                                "skill", "SQL",
                                "category", "Data",
                                "platform", "YouTube",
                                "resource_type", "video",
                                "difficulty", "Beginner",
                                "resource_url", youtubeUrl,
                                "is_free", true
                        ))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.resource.resourceUrl").value(youtubeUrl));

        mockMvc.perform(post("/api/admin/learning/resources")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "title", "SQLBolt Interactive Queries",
                                "skill", "SQL",
                                "category", "Data",
                                "platform", "SQLBolt",
                                "resource_type", "interactive_exercise",
                                "difficulty", "Beginner",
                                "resource_url", sqlBoltUrl,
                                "is_free", true
                        ))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.resource.resourceUrl").value(sqlBoltUrl));

        mockMvc.perform(post("/api/admin/learning/resources")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "title", "React State Documentation",
                                "skill", "React",
                                "category", "Frontend",
                                "platform", "React Docs",
                                "resource_type", "documentation",
                                "difficulty", "Intermediate",
                                "resource_url", docsUrl,
                                "is_free", true
                        ))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.resource.resourceUrl").value(docsUrl));

        // Verify learner endpoint returns exact unmodified URLs
        MvcResult listRes = mockMvc.perform(get("/api/learning/resources"))
                .andExpect(status().isOk())
                .andReturn();
        String responseBody = listRes.getResponse().getContentAsString(StandardCharsets.UTF_8);
        assertTrue(responseBody.contains(youtubeUrl));
        assertTrue(responseBody.contains(sqlBoltUrl));
        assertTrue(responseBody.contains(docsUrl));
    }

    @Test
    void adminCanManageMultipleLessonResourceLinksAndLearnersSeeValidatedUpdates() throws Exception {
        String courseId = json(mockMvc.perform(post("/api/admin/learning/courses")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("title", "SQL & Web Foundations"))))
                .andExpect(status().isCreated())
                .andReturn()).get("course").get("id").asText();

        String moduleId = json(mockMvc.perform(post("/api/admin/learning/courses/" + courseId + "/modules")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("title", "Module 1"))))
                .andExpect(status().isCreated())
                .andReturn()).get("module").get("id").asText();

        String lessonId = json(mockMvc.perform(post("/api/admin/learning/modules/" + moduleId + "/lessons")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("title", "SQL SELECT Mastery", "isRequired", false))))
                .andExpect(status().isCreated())
                .andReturn()).get("lesson").get("id").asText();

        // Reject unsafe link and non-admin access
        mockMvc.perform(post("/api/admin/learning/lessons/" + lessonId + "/resource-links")
                        .header("Authorization", "Bearer " + learnerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "title", "Unauthorized Link",
                                "url", "https://sqlbolt.com",
                                "resourceType", "INTERACTIVE_EXERCISE"
                        ))))
                .andExpect(status().isForbidden());

        mockMvc.perform(post("/api/admin/learning/lessons/" + lessonId + "/resource-links")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "title", "Unsafe JS",
                                "url", "javascript:void(0)",
                                "resourceType", "EXTERNAL_TUTORIAL"
                        ))))
                .andExpect(status().isBadRequest());

        // Add multiple links: SQLBolt + YouTube + Documentation
        String sqlBoltLinkId = json(mockMvc.perform(post("/api/admin/learning/lessons/" + lessonId + "/resource-links")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "title", "SQLBolt Lesson 1",
                                "url", "https://sqlbolt.com/lesson/select_queries_introduction",
                                "resourceType", "INTERACTIVE_EXERCISE"
                        ))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.resourceLink.resourceType").value("INTERACTIVE_EXERCISE"))
                .andReturn()).get("resourceLink").get("id").asText();

        String ytLinkId = json(mockMvc.perform(post("/api/admin/learning/lessons/" + lessonId + "/resource-links")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "title", "SQL Crash Course Video",
                                "url", "https://www.youtube.com/watch?v=HXV3zeQKqGY&list=PLWKjhJtqVAbk2qRZtWSzCIN38JC_NdhW5",
                                "resourceType", "VIDEO"
                        ))))
                .andExpect(status().isCreated())
                .andReturn()).get("resourceLink").get("id").asText();

        String docsLinkId = json(mockMvc.perform(post("/api/admin/learning/lessons/" + lessonId + "/resource-links")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "title", "PostgreSQL SELECT Docs",
                                "url", "https://www.postgresql.org/docs/current/sql-select.html",
                                "resourceType", "DOCUMENTATION"
                        ))))
                .andExpect(status().isCreated())
                .andReturn()).get("resourceLink").get("id").asText();

        // Update link 1 title & url
        mockMvc.perform(put("/api/admin/learning/resource-links/" + sqlBoltLinkId)
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "title", "SQLBolt Select Queries (Updated)",
                                "url", "https://sqlbolt.com/lesson/select_queries_with_constraints"
                        ))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.resourceLink.title").value("SQLBolt Select Queries (Updated)"));

        // Remove documentation link -> 2 remain
        mockMvc.perform(delete("/api/admin/learning/resource-links/" + docsLinkId)
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk());

        // Verify learner curriculum endpoint reflects the exact 2 updated links
        mockMvc.perform(get("/api/learning/curriculum/courses/" + courseId)
                        .header("Authorization", "Bearer " + learnerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.courseTree.modules[0].lessons[0].resourceLinks", hasSize(2)))
                .andExpect(jsonPath("$.courseTree.modules[0].lessons[0].resourceLinks[0].title").value("SQLBolt Select Queries (Updated)"))
                .andExpect(jsonPath("$.courseTree.modules[0].lessons[0].resourceLinks[0].url").value("https://sqlbolt.com/lesson/select_queries_with_constraints"))
                .andExpect(jsonPath("$.courseTree.modules[0].lessons[0].resourceLinks[1].url").value("https://www.youtube.com/watch?v=HXV3zeQKqGY&list=PLWKjhJtqVAbk2qRZtWSzCIN38JC_NdhW5"));

        // Cleanup lesson removes its links
        mockMvc.perform(delete("/api/admin/learning/lessons/" + lessonId)
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk());
        assertEquals(0, resourceLinkRepository.findByLessonIdOrderBySortOrderAscCreatedAtAsc(lessonId).size());
        assertEquals(false, resourceLinkRepository.existsById(ytLinkId));
    }
}
