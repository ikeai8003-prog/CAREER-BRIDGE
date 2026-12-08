package com.careerbridge.learning;

import com.careerbridge.infrastructure.ObjectStorageService;
import com.careerbridge.security.JwtService;
import com.careerbridge.users.User;
import com.careerbridge.users.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Instant;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class CourseAndLessonDeletionTests {

    @Autowired private MockMvc mockMvc;
    @Autowired private ObjectMapper objectMapper;
    @Autowired private UserRepository userRepository;
    @Autowired private PasswordEncoder passwordEncoder;
    @Autowired private JwtService jwtService;
    @Autowired private ObjectStorageService objectStorageService;
    @Autowired private CourseRepository courseRepository;
    @Autowired private LearningModuleRepository moduleRepository;
    @Autowired private LearningLessonRepository lessonRepository;
    @Autowired private LearningVideoRepository videoRepository;
    @Autowired private VideoAudioTrackRepository audioTrackRepository;
    @Autowired private VideoProgressRepository videoProgressRepository;
    @Autowired private LearningProgressRepository learningProgressRepository;

    private User adminUser;
    private User learnerUser;
    private User employerUser;
    private String adminToken;
    private String learnerToken;
    private String employerToken;

    @BeforeEach
    void setupUsers() {
        adminUser = ensureUser("del-admin@careerbridge.test", "ADMIN");
        learnerUser = ensureUser("del-learner@careerbridge.test", "USER");
        employerUser = ensureUser("del-employer@careerbridge.test", "EMPLOYER");
        adminToken = jwtService.generateToken(adminUser.getId(), adminUser.getEmail(), adminUser.getRole(), adminUser.getStatus());
        learnerToken = jwtService.generateToken(learnerUser.getId(), learnerUser.getEmail(), learnerUser.getRole(), learnerUser.getStatus());
        employerToken = jwtService.generateToken(employerUser.getId(), employerUser.getEmail(), employerUser.getRole(), employerUser.getStatus());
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

    private byte[] minimalMp4Bytes() {
        return new byte[]{0x00, 0x00, 0x00, 0x18, 'f', 't', 'y', 'p', 'm', 'p', '4', '2', 0x00, 0x00, 0x00, 0x00};
    }

    @Test
    void nonAdminsReceiveForbiddenOnCourseAndLessonDeletion() throws Exception {
        MvcResult courseRes = mockMvc.perform(post("/api/admin/learning/courses")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("title", "Protected Course"))))
                .andExpect(status().isCreated())
                .andReturn();
        String courseId = json(courseRes).get("course").get("id").asText();

        MvcResult modRes = mockMvc.perform(post("/api/admin/learning/courses/" + courseId + "/modules")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("title", "Protected Module"))))
                .andExpect(status().isCreated())
                .andReturn();
        String moduleId = json(modRes).get("module").get("id").asText();

        MvcResult lessonRes = mockMvc.perform(post("/api/admin/learning/modules/" + moduleId + "/lessons")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("title", "Protected Lesson"))))
                .andExpect(status().isCreated())
                .andReturn();
        String lessonId = json(lessonRes).get("lesson").get("id").asText();

        // Unauthenticated
        mockMvc.perform(delete("/api/admin/learning/lessons/" + lessonId))
                .andExpect(status().isUnauthorized());
        mockMvc.perform(delete("/api/admin/learning/courses/" + courseId))
                .andExpect(status().isUnauthorized());

        // Non-admin learner
        mockMvc.perform(delete("/api/admin/learning/lessons/" + lessonId)
                        .header("Authorization", "Bearer " + learnerToken))
                .andExpect(status().isForbidden());
        mockMvc.perform(delete("/api/admin/learning/courses/" + courseId)
                        .header("Authorization", "Bearer " + learnerToken))
                .andExpect(status().isForbidden());

        // Non-admin employer/instructor role
        mockMvc.perform(delete("/api/admin/learning/lessons/" + lessonId)
                        .header("Authorization", "Bearer " + employerToken))
                .andExpect(status().isForbidden());
        mockMvc.perform(delete("/api/admin/learning/courses/" + courseId)
                        .header("Authorization", "Bearer " + employerToken))
                .andExpect(status().isForbidden());

        assertTrue(courseRepository.existsById(courseId));
        assertTrue(lessonRepository.existsById(lessonId));
    }

    @Test
    void individualLessonAndCourseDeletionAreScopedAndCleanUpFilesAndProgressSafely() throws Exception {
        // Course A with Module A -> Lesson A1 (video + audio + completed progress) & Lesson A2 (video + incomplete progress)
        String courseAId = createCourse("Course Alpha Deletion Test");
        String moduleAId = createModule(courseAId, "Module A");
        String lessonA1Id = createLesson(moduleAId, "Lesson A1 Delete Me");
        String lessonA2Id = createLesson(moduleAId, "Lesson A2 Keep After Lesson Delete");

        // Unrelated Course B with Module B -> Lesson B1
        String courseBId = createCourse("Course Beta Unrelated");
        String moduleBId = createModule(courseBId, "Module B");
        String lessonB1Id = createLesson(moduleBId, "Lesson B1 Untouched");

        // Upload videos to A1 and A2
        MockMultipartFile mp4A1 = new MockMultipartFile("file", "a1.mp4", "video/mp4", minimalMp4Bytes());
        String videoA1Id = json(mockMvc.perform(multipart("/api/admin/learning/lessons/" + lessonA1Id + "/videos/upload")
                        .file(mp4A1)
                        .param("title", "Video A1")
                        .param("durationSeconds", "100")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isCreated())
                .andReturn()).get("video").get("id").asText();

        MockMultipartFile mp4A2 = new MockMultipartFile("file", "a2.mp4", "video/mp4", minimalMp4Bytes());
        String videoA2Id = json(mockMvc.perform(multipart("/api/admin/learning/lessons/" + lessonA2Id + "/videos/upload")
                        .file(mp4A2)
                        .param("title", "Video A2")
                        .param("durationSeconds", "100")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isCreated())
                .andReturn()).get("video").get("id").asText();

        // Add audio track & HLS marker dir on Video A1
        MockMultipartFile mp3A1 = new MockMultipartFile("file", "hi.mp3", "audio/mpeg", "ID3-AUDIO".getBytes(StandardCharsets.UTF_8));
        mockMvc.perform(multipart("/api/admin/learning/videos/" + videoA1Id + "/audio-tracks")
                        .file(mp3A1)
                        .param("languageCode", "hi")
                        .param("languageLabel", "Hindi")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isCreated());

        LearningVideo videoA1 = videoRepository.findById(videoA1Id).orElseThrow();
        Path rawA1Path = objectStorageService.resolvePrivateDirectory(VideoTranscodingWorker.RAW_VIDEO_FOLDER)
                .resolve(videoA1.getStorageKey());
        assertTrue(Files.exists(rawA1Path));

        Path hlsDirA1 = objectStorageService.resolvePrivateDirectory(VideoTranscodingWorker.HLS_VIDEO_FOLDER).resolve(videoA1Id);
        Files.createDirectories(hlsDirA1);
        Files.writeString(hlsDirA1.resolve("master.m3u8"), "#EXTM3U");

        // Create progress records for Course A (both lessons) and Course B
        VideoProgress vpA1 = new VideoProgress();
        vpA1.setUserId(learnerUser.getId());
        vpA1.setCourseId(courseAId);
        vpA1.setModuleId(moduleAId);
        vpA1.setLessonId(lessonA1Id);
        vpA1.setVideoId(videoA1Id);
        vpA1.setCompletionPercentage(45.0);
        vpA1.setCompletionStatus("IN_PROGRESS");
        vpA1.setLastWatchedAt(Instant.now());
        videoProgressRepository.save(vpA1);

        VideoProgress vpA2 = new VideoProgress();
        vpA2.setUserId(learnerUser.getId());
        vpA2.setCourseId(courseAId);
        vpA2.setModuleId(moduleAId);
        vpA2.setLessonId(lessonA2Id);
        vpA2.setVideoId(videoA2Id);
        vpA2.setCompletionPercentage(100.0);
        vpA2.setCompletionStatus("COMPLETED");
        vpA2.setCompletedAt(Instant.now());
        vpA2.setLastWatchedAt(Instant.now());
        videoProgressRepository.save(vpA2);

        LearningProgress lpA = new LearningProgress();
        lpA.setUserId(learnerUser.getId());
        lpA.setCourseId(courseAId);
        lpA.setCompletedLessons(1);
        lpA.setTotalLessons(2);
        lpA.setProgressPercent(50);
        lpA.setStatus("IN_PROGRESS");
        lpA.setLastWatchedLessonId(lessonA1Id);
        lpA.setLastWatchedAt(Instant.now());
        learningProgressRepository.save(lpA);

        LearningProgress lpB = new LearningProgress();
        lpB.setUserId(learnerUser.getId());
        lpB.setCourseId(courseBId);
        lpB.setCompletedLessons(1);
        lpB.setTotalLessons(1);
        lpB.setProgressPercent(100);
        lpB.setStatus("COMPLETED");
        lpB.setLastWatchedLessonId(lessonB1Id);
        lpB.setLastWatchedAt(Instant.now());
        learningProgressRepository.save(lpB);

        // 1. Delete Lesson A1 individually
        mockMvc.perform(delete("/api/admin/learning/lessons/" + lessonA1Id)
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.lessonId").value(lessonA1Id));

        assertFalse(lessonRepository.existsById(lessonA1Id));
        assertFalse(videoRepository.existsById(videoA1Id));
        assertTrue(audioTrackRepository.findByVideoIdOrderByIsDefaultDescLanguageLabelAsc(videoA1Id).isEmpty());
        assertTrue(videoProgressRepository.findByVideoId(videoA1Id).isEmpty());
        assertFalse(Files.exists(rawA1Path));
        assertFalse(Files.exists(hlsDirA1));

        // Parent Course A, Module A, Lesson A2 & Course B remain intact
        assertTrue(courseRepository.existsById(courseAId));
        assertTrue(moduleRepository.existsById(moduleAId));
        assertTrue(lessonRepository.existsById(lessonA2Id));
        assertTrue(videoRepository.existsById(videoA2Id));
        assertTrue(courseRepository.existsById(courseBId));

        // Course A progress recalculated accurately (now only Lesson A2 remains -> 100%)
        LearningProgress updatedLpA = learningProgressRepository.findByUserIdAndCourseId(learnerUser.getId(), courseAId).orElseThrow();
        assertNull(updatedLpA.getLastWatchedLessonId());
        assertEquals(1, updatedLpA.getTotalLessons());
        assertEquals(1, updatedLpA.getCompletedLessons());
        assertEquals(100, updatedLpA.getProgressPercent());

        // 2. Delete Course A individually -> Course B must remain completely intact
        mockMvc.perform(delete("/api/admin/learning/courses/" + courseAId)
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.courseId").value(courseAId));

        assertFalse(courseRepository.existsById(courseAId));
        assertTrue(moduleRepository.findByCourseIdOrderBySortOrderAsc(courseAId).isEmpty());
        assertTrue(lessonRepository.findByCourseIdOrderBySortOrderAsc(courseAId).isEmpty());
        assertFalse(videoRepository.existsById(videoA2Id));
        assertTrue(learningProgressRepository.findByCourseId(courseAId).isEmpty());

        // Verify Course B and its progress were not touched
        assertTrue(courseRepository.existsById(courseBId));
        assertTrue(lessonRepository.existsById(lessonB1Id));
        assertTrue(learningProgressRepository.findByUserIdAndCourseId(learnerUser.getId(), courseBId).isPresent());
    }

    private String createCourse(String title) throws Exception {
        MvcResult res = mockMvc.perform(post("/api/admin/learning/courses")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("title", title))))
                .andExpect(status().isCreated())
                .andReturn();
        return json(res).get("course").get("id").asText();
    }

    private String createModule(String courseId, String title) throws Exception {
        MvcResult res = mockMvc.perform(post("/api/admin/learning/courses/" + courseId + "/modules")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("title", title))))
                .andExpect(status().isCreated())
                .andReturn();
        return json(res).get("module").get("id").asText();
    }

    private String createLesson(String moduleId, String title) throws Exception {
        MvcResult res = mockMvc.perform(post("/api/admin/learning/modules/" + moduleId + "/lessons")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("title", title, "isRequired", true))))
                .andExpect(status().isCreated())
                .andReturn();
        return json(res).get("lesson").get("id").asText();
    }
}
