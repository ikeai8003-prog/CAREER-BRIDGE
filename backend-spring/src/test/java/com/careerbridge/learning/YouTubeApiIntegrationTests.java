package com.careerbridge.learning;

import com.careerbridge.security.JwtService;
import com.careerbridge.users.User;
import com.careerbridge.users.UserRepository;
import org.junit.jupiter.api.AfterEach;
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
import tools.jackson.databind.ObjectMapper;

import java.io.IOException;
import java.net.http.HttpTimeoutException;
import java.nio.charset.StandardCharsets;
import java.util.Map;
import java.util.concurrent.atomic.AtomicReference;

import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.not;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class YouTubeApiIntegrationTests {

    @Autowired private MockMvc mockMvc;
    @Autowired private ObjectMapper objectMapper;
    @Autowired private UserRepository userRepository;
    @Autowired private PasswordEncoder passwordEncoder;
    @Autowired private JwtService jwtService;
    @Autowired private YouTubeApiConfiguration apiConfig;
    @Autowired private YouTubeApiService youTubeApiService;
    @Autowired private LearningVideoRepository videoRepository;

    private String adminToken;
    private String prevKey;

    @BeforeEach
    void setup() {
        User admin = userRepository.findByEmailIgnoreCase("yt-admin@careerbridge.test").orElseGet(() -> {
            User u = new User();
            u.setEmail("yt-admin@careerbridge.test");
            u.setPassword(passwordEncoder.encode("TestPass123!"));
            u.setRole("ADMIN");
            u.setStatus("ACTIVE");
            return userRepository.save(u);
        });
        adminToken = jwtService.generateToken(admin.getId(), admin.getEmail(), admin.getRole(), admin.getStatus());
        prevKey = apiConfig.getKey();
    }

    @AfterEach
    void restore() {
        apiConfig.setKey(prevKey == null ? "" : prevKey);
        youTubeApiService.setTransportExecutorForTesting(null);
    }

    @Test
    void handlesMissingApiKeyGracefullyWithoutCrashing() throws Exception {
        apiConfig.setKey("");
        mockMvc.perform(post("/api/admin/youtube/preview")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("url", "https://youtu.be/dQw4w9WgXcQ"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.video.videoId").value("dQw4w9WgXcQ"))
                .andExpect(jsonPath("$.video.apiConfigured").value(false))
                .andExpect(jsonPath("$.video.validationStatus").value("API_KEY_NOT_CONFIGURED"));
    }

    @Test
    void rejectsMalformedOrUnsupportedYoutubeUrls() throws Exception {
        for (String badUrl : new String[]{
                "",
                "https://vimeo.com/123456789",
                "https://www.youtube.com/watch?v=short",
                "ftp://www.youtube.com/watch?v=dQw4w9WgXcQ"
        }) {
            mockMvc.perform(post("/api/admin/youtube/preview")
                            .header("Authorization", "Bearer " + adminToken)
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(objectMapper.writeValueAsString(Map.of("url", badUrl))))
                    .andExpect(status().isBadRequest());
        }
    }

    @Test
    void retrievesOfficialMetadataAndSavesConfirmedDraftWithoutLeakingApiKey() throws Exception {
        String fakeSecret = "AIzaSyTEST_SECRET_KEY_MUST_NOT_LEAK";
        apiConfig.setKey(fakeSecret);

        AtomicReference<String> capturedUrl = new AtomicReference<>();
        String googleJson = """
                {
                  "items": [{
                    "id": "dQw4w9WgXcQ",
                    "snippet": {
                      "publishedAt": "2024-06-15T10:30:00Z",
                      "title": "Modern Spring Boot Architecture",
                      "description": "Clean backend guide for returners.",
                      "channelTitle": "CareerBridge Official",
                      "thumbnails": {
                        "default": {"url": "https://i.ytimg.com/vi/dQw4w9WgXcQ/default.jpg"},
                        "medium": {"url": "https://i.ytimg.com/vi/dQw4w9WgXcQ/mqdefault.jpg"},
                        "high": {"url": "https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg"}
                      }
                    },
                    "contentDetails": {
                      "duration": "PT14M25S"
                    },
                    "statistics": {
                      "viewCount": "45210"
                    },
                    "status": {
                      "privacyStatus": "public",
                      "embeddable": true
                    }
                  }]
                }
                """;
        youTubeApiService.setTransportExecutorForTesting((url, timeout) -> {
            capturedUrl.set(url);
            return new YouTubeApiService.HttpTransportResult(200, googleJson);
        });

        MvcResult previewRes = mockMvc.perform(post("/api/admin/youtube/preview")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("url", "https://www.youtube.com/embed/dQw4w9WgXcQ"))))
                .andExpect(status().isOk())
                .andExpect(content().string(not(containsString(fakeSecret))))
                .andExpect(jsonPath("$.video.videoId").value("dQw4w9WgXcQ"))
                .andExpect(jsonPath("$.video.title").value("Modern Spring Boot Architecture"))
                .andExpect(jsonPath("$.video.channelTitle").value("CareerBridge Official"))
                .andExpect(jsonPath("$.video.publishedAt").value("2024-06-15T10:30:00Z"))
                .andExpect(jsonPath("$.video.durationSeconds").value(865))
                .andExpect(jsonPath("$.video.durationFormatted").value("14:25"))
                .andExpect(jsonPath("$.video.viewCount").value(45210))
                .andExpect(jsonPath("$.video.thumbnails.high").value("https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg"))
                .andReturn();

        assertTrue(capturedUrl.get().contains("part=snippet,contentDetails,statistics,status"));
        assertTrue(capturedUrl.get().contains("id=dQw4w9WgXcQ"));
        assertTrue(capturedUrl.get().contains("key=" + fakeSecret));

        // Verify toString() and sanitization never leak secret
        assertFalse(apiConfig.toString().contains(fakeSecret));
        assertFalse(YouTubeApiService.sanitizeSecrets("GET https://api?key=" + fakeSecret + " failed", fakeSecret).contains(fakeSecret));

        // Create optional lesson & confirm attach -> saves DRAFT in MySQL without auto-publishing
        MvcResult courseRes = mockMvc.perform(post("/api/admin/learning/courses")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("title", "YouTube Test Course"))))
                .andExpect(status().isCreated())
                .andReturn();
        String courseId = objectMapper.readTree(courseRes.getResponse().getContentAsString(StandardCharsets.UTF_8))
                .path("course").path("id").asText();

        MvcResult modRes = mockMvc.perform(post("/api/admin/learning/courses/" + courseId + "/modules")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("title", "Optional Talks"))))
                .andExpect(status().isCreated())
                .andReturn();
        String moduleId = objectMapper.readTree(modRes.getResponse().getContentAsString(StandardCharsets.UTF_8))
                .path("module").path("id").asText();

        MvcResult lessonRes = mockMvc.perform(post("/api/admin/learning/modules/" + moduleId + "/lessons")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("title", "Tech Talk", "isRequired", false))))
                .andExpect(status().isCreated())
                .andReturn();
        String lessonId = objectMapper.readTree(lessonRes.getResponse().getContentAsString(StandardCharsets.UTF_8))
                .path("lesson").path("id").asText();

        MvcResult attachRes = mockMvc.perform(post("/api/admin/youtube/lessons/" + lessonId)
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("url", "https://www.youtube.com/watch?v=dQw4w9WgXcQ"))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.video.externalVideoId").value("dQw4w9WgXcQ"))
                .andExpect(jsonPath("$.video.publicationStatus").value("DRAFT"))
                .andExpect(jsonPath("$.video.trackingCapability").value("PROVIDER_OBSERVED_OPTIONAL"))
                .andReturn();
        String videoId = objectMapper.readTree(attachRes.getResponse().getContentAsString(StandardCharsets.UTF_8))
                .path("video").path("id").asText();
        assertEquals("Modern Spring Boot Architecture", videoRepository.findById(videoId).orElseThrow().getTitle());
    }

    @Test
    void handlesGoogleApiErrorCasesCleanlyWithoutExposingKey() throws Exception {
        String fakeSecret = "AIzaSyFAKE_DO_NOT_EXPOSURE_999";
        apiConfig.setKey(fakeSecret);

        // 1. Invalid API key from Google
        youTubeApiService.setTransportExecutorForTesting((url, t) -> new YouTubeApiService.HttpTransportResult(
                400,
                "{\"error\":{\"code\":400,\"message\":\"API key not valid: " + fakeSecret + "\",\"errors\":[{\"reason\":\"keyInvalid\"}]}}"
        ));
        mockMvc.perform(get("/api/admin/youtube/videos/dQw4w9WgXcQ")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isBadGateway())
                .andExpect(content().string(not(containsString(fakeSecret))))
                .andExpect(jsonPath("$.message", containsString("Verify YOUTUBE_API_KEY")));

        // 2. Quota exceeded (403 quotaExceeded)
        youTubeApiService.setTransportExecutorForTesting((url, t) -> new YouTubeApiService.HttpTransportResult(
                403,
                "{\"error\":{\"code\":403,\"errors\":[{\"reason\":\"quotaExceeded\"}]}}"
        ));
        mockMvc.perform(get("/api/admin/youtube/videos/dQw4w9WgXcQ")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isTooManyRequests())
                .andExpect(jsonPath("$.message", containsString("quota")));

        // 3. Unavailable / deleted video
        youTubeApiService.setTransportExecutorForTesting((url, t) -> new YouTubeApiService.HttpTransportResult(200, "{\"items\":[]}"));
        mockMvc.perform(get("/api/admin/youtube/videos/dQw4w9WgXcQ")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message", containsString("not found")));

        // 4. API timeout
        youTubeApiService.setTransportExecutorForTesting((url, t) -> {
            throw new HttpTimeoutException("timed out calling ?key=" + fakeSecret);
        });
        mockMvc.perform(get("/api/admin/youtube/videos/dQw4w9WgXcQ")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isGatewayTimeout())
                .andExpect(content().string(not(containsString(fakeSecret))));

        // 5. Network failure
        youTubeApiService.setTransportExecutorForTesting((url, t) -> {
            throw new IOException("Connection refused to url?key=" + fakeSecret);
        });
        mockMvc.perform(get("/api/admin/youtube/videos/dQw4w9WgXcQ")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isBadGateway())
                .andExpect(content().string(not(containsString(fakeSecret))));
    }
}
