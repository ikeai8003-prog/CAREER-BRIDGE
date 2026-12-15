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
import java.util.List;
import java.util.Map;

import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.greaterThanOrEqualTo;
import static org.hamcrest.Matchers.hasItem;
import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.not;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class LearningVideoManagementTests {

    @Autowired private MockMvc mockMvc;
    @Autowired private ObjectMapper objectMapper;
    @Autowired private UserRepository userRepository;
    @Autowired private PasswordEncoder passwordEncoder;
    @Autowired private JwtService jwtService;
    @Autowired private ObjectStorageService objectStorageService;
    @Autowired private LearningVideoRepository videoRepository;
    @Autowired private YouTubeIntegrationService youTubeService;

    private String adminToken;
    private String learnerAToken;
    private String learnerBToken;

    @BeforeEach
    void setupUsers() {
        User admin = ensureUser("video-admin@careerbridge.test", "ADMIN");
        User learnerA = ensureUser("learner-a@careerbridge.test", "USER");
        User learnerB = ensureUser("learner-b@careerbridge.test", "USER");
        adminToken = jwtService.generateToken(admin.getId(), admin.getEmail(), admin.getRole(), admin.getStatus());
        learnerAToken = jwtService.generateToken(learnerA.getId(), learnerA.getEmail(), learnerA.getRole(), learnerA.getStatus());
        learnerBToken = jwtService.generateToken(learnerB.getId(), learnerB.getEmail(), learnerB.getRole(), learnerB.getStatus());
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

    private byte[] createMinimalValidMp4HeaderBytes() {
        return new byte[]{0x00, 0x00, 0x00, 0x18, 'f', 't', 'y', 'p', 'm', 'p', '4', '2', 0x00, 0x00, 0x00, 0x00};
    }

    @Test
    void videoUploadValidation_SrtToVtt_SignedHlsStreaming_90PercentCompletion_AndAnalytics() throws Exception {
        // 1. Admin creates Skill -> Course -> Module -> Required Lesson & Optional Lesson
        MvcResult skillRes = mockMvc.perform(post("/api/admin/learning/skills")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("name", "Fullstack React"))))
                .andExpect(status().isCreated())
                .andReturn();
        String skillId = json(skillRes).path("skill").path("id").asText();

        MvcResult courseRes = mockMvc.perform(post("/api/admin/learning/courses")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "title", "React Returnship Track",
                                "skillId", skillId,
                                "description", ""
                        ))))
                .andExpect(status().isCreated())
                .andReturn();
        String courseId = json(courseRes).path("course").path("id").asText();

        MvcResult modRes = mockMvc.perform(post("/api/admin/learning/courses/" + courseId + "/modules")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("title", "Module 1: Hooks & State", "passingQuizScore", 70))))
                .andExpect(status().isCreated())
                .andReturn();
        String moduleId = json(modRes).path("module").path("id").asText();

        // Add Module Practice Question (must stay locked until required lessons >=90%)
        mockMvc.perform(post("/api/admin/learning/modules/" + moduleId + "/practice-questions")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "questionText", "Which hook manages local component state?",
                                "options", List.of("useState", "useSQL", "useTable", "useNone"),
                                "correctOptionIndex", 0,
                                "explanation", "useState stores reactive component state."
                        ))))
                .andExpect(status().isCreated());

        MvcResult reqLessonRes = mockMvc.perform(post("/api/admin/learning/modules/" + moduleId + "/lessons")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("title", "Lesson 1: State Mastery", "isRequired", true))))
                .andExpect(status().isCreated())
                .andReturn();
        String reqLessonId = json(reqLessonRes).path("lesson").path("id").asText();

        MvcResult optLessonRes = mockMvc.perform(post("/api/admin/learning/modules/" + moduleId + "/lessons")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("title", "Optional Live Walkthrough", "isRequired", false))))
                .andExpect(status().isCreated())
                .andReturn();
        String optLessonId = json(optLessonRes).path("lesson").path("id").asText();

        // 2. Reject spoofed video signature / unsupported extension
        MockMultipartFile badSignature = new MockMultipartFile("file", "malware.mp4", "video/mp4", "MZ_FAKE_EXECUTABLE_BYTES".getBytes(StandardCharsets.UTF_8));
        mockMvc.perform(multipart("/api/admin/learning/lessons/" + reqLessonId + "/videos/upload")
                        .file(badSignature)
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isBadRequest());

        // 3. Upload valid MP4 for Required Lesson
        MockMultipartFile validMp4 = new MockMultipartFile("file", "hooks.mp4", "video/mp4", createMinimalValidMp4HeaderBytes());
        MvcResult uploadRes = mockMvc.perform(multipart("/api/admin/learning/lessons/" + reqLessonId + "/videos/upload")
                        .file(validMp4)
                        .param("title", "State Mastery HLS")
                        .param("defaultAudioLanguage", "en")
                        .param("durationSeconds", "100")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.video.sourceType").value("UPLOADED"))
                .andExpect(jsonPath("$.video.trackingCapability").value("STRICT_HLS"))
                .andReturn();
        String reqVideoId = json(uploadRes).path("video").path("id").asText();

        // Retry synchronously when ffmpeg is absent -> transitions cleanly to FAILED & blocks publish
        mockMvc.perform(post("/api/admin/learning/videos/" + reqVideoId + "/retry?sync=true")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.video.processingStatus").value("FAILED"));

        mockMvc.perform(post("/api/admin/learning/videos/" + reqVideoId + "/publish")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isBadRequest());

        // Write synthetic HLS segments into private storage & mark READY so streaming + publish flow is verified end-to-end
        Path hlsDir = objectStorageService.resolvePrivateDirectory(VideoTranscodingWorker.HLS_VIDEO_FOLDER).resolve(reqVideoId);
        Files.createDirectories(hlsDir.resolve("720p"));
        Files.writeString(hlsDir.resolve("master.m3u8"), "#EXTM3U\n#EXT-X-STREAM-INF:BANDWIDTH=3000000,RESOLUTION=1280x720\n720p/index.m3u8\n");
        Files.writeString(hlsDir.resolve("720p/index.m3u8"), "#EXTM3U\n#EXTINF:10.0,\nseg_000.ts\n#EXT-X-ENDLIST\n");
        Files.write(hlsDir.resolve("720p/seg_000.ts"), new byte[]{0x47, 0x40, 0x00, 0x10});
        Files.write(hlsDir.resolve("thumb.jpg"), new byte[]{(byte) 0xFF, (byte) 0xD8, (byte) 0xFF, (byte) 0xD9});

        LearningVideo readyVideo = videoRepository.findById(reqVideoId).orElseThrow();
        readyVideo.setProcessingStatus("READY");
        readyVideo.setProcessingError(null);
        readyVideo.setHlsMasterKey(reqVideoId + "/master.m3u8");
        readyVideo.setThumbnailKey(reqVideoId + "/thumb.jpg");
        readyVideo.setDurationSeconds(100);
        readyVideo.setAvailableQualitiesJson("[\"720p\"]");
        videoRepository.save(readyVideo);

        // 4. Upload SRT subtitle & additional Hindi audio track + test SRT->VTT conversion
        String srtContent = "1\n00:00:01,500 --> 00:00:05,000\nWelcome to React state hooks.\n\n2\n00:00:06,000 --> 00:00:10,000\nAlways avoid stale closures.\n";
        MockMultipartFile srtFile = new MockMultipartFile("file", "captions.srt", "text/plain", srtContent.getBytes(StandardCharsets.UTF_8));
        mockMvc.perform(multipart("/api/admin/learning/videos/" + reqVideoId + "/subtitle-tracks")
                        .file(srtFile)
                        .param("languageCode", "en")
                        .param("languageLabel", "English")
                        .param("isDefault", "true")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.subtitleTrack.sourceFormat").value("SRT"))
                .andExpect(jsonPath("$.subtitleTrack.vttContent", containsString("WEBVTT")))
                .andExpect(jsonPath("$.subtitleTrack.vttContent", containsString("00:00:01.500 --> 00:00:05.000")));

        MockMultipartFile audioFile = new MockMultipartFile("file", "hindi-audio.mp3", "audio/mpeg", new byte[]{0x49, 0x44, 0x33});
        mockMvc.perform(multipart("/api/admin/learning/videos/" + reqVideoId + "/audio-tracks")
                        .file(audioFile)
                        .param("languageCode", "hi")
                        .param("languageLabel", "Hindi")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.audioTrack.languageCode").value("hi"));

        // Publish required video
        mockMvc.perform(post("/api/admin/learning/videos/" + reqVideoId + "/publish")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.video.publicationStatus").value("PUBLISHED"));

        // 5. Enforce Strict Tracking Policy: YouTube blocked on Required Lesson, allowed on Optional Lesson
        mockMvc.perform(post("/api/admin/learning/lessons/" + reqLessonId + "/videos/youtube")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("url", "https://www.youtube.com/watch?v=dQw4w9WgXcQ"))))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message", containsString("Strict Tracking Policy")));

        MvcResult ytAttachRes = mockMvc.perform(post("/api/admin/learning/lessons/" + optLessonId + "/videos/youtube")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "url", "https://youtu.be/dQw4w9WgXcQ",
                                "durationSeconds", 120,
                                "iframeVerified", true
                        ))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.video.externalVideoId").value("dQw4w9WgXcQ"))
                .andExpect(jsonPath("$.video.trackingCapability").value("PROVIDER_OBSERVED_OPTIONAL"))
                .andReturn();
        String optVideoId = json(ytAttachRes).path("video").path("id").asText();
        mockMvc.perform(post("/api/admin/learning/videos/" + optVideoId + "/publish")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk());

        // 6. Unauthorized / unsigned HLS access rejected; signed learner token streams master playlist, variant, .ts segment & VTT subtitle
        mockMvc.perform(get("/api/learning/media/videos/" + reqVideoId + "/hls/master.m3u8"))
                .andExpect(status().isUnauthorized());

        MvcResult playbackRes = mockMvc.perform(get("/api/learning/lessons/" + reqLessonId + "/playback")
                        .header("Authorization", "Bearer " + learnerAToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.playback.transcriptCues", hasSize(2)))
                .andExpect(jsonPath("$.playback.audioTracks", hasSize(1)))
                .andExpect(jsonPath("$.playback.subtitleTracks", hasSize(1)))
                .andReturn();
        JsonNode pb = json(playbackRes).path("playback");
        String hlsUrl = pb.path("hlsManifestUrl").asText();
        String vttUrl = pb.path("subtitleTracks").get(0).path("vttUrl").asText();
        String audioUrl = pb.path("audioTracks").get(0).path("streamUrl").asText();

        mockMvc.perform(get(hlsUrl))
                .andExpect(status().isOk())
                .andExpect(header().string("Content-Disposition", "inline"))
                .andExpect(content().string(containsString("/api/learning/media/videos/" + reqVideoId + "/hls/720p/index.m3u8?token=")));

        // Extract token from signed URL to verify child playlist + ts segment + VTT + audio streaming
        String signedToken = hlsUrl.substring(hlsUrl.indexOf("token=") + 6);
        mockMvc.perform(get("/api/learning/media/videos/" + reqVideoId + "/hls/720p/index.m3u8?token=" + signedToken))
                .andExpect(status().isOk())
                .andExpect(content().string(containsString("seg_000.ts?token=")));
        mockMvc.perform(get("/api/learning/media/videos/" + reqVideoId + "/hls/720p/seg_000.ts?token=" + signedToken))
                .andExpect(status().isOk());
        mockMvc.perform(get(vttUrl))
                .andExpect(status().isOk())
                .andExpect(content().string(containsString("WEBVTT")));
        mockMvc.perform(get(audioUrl))
                .andExpect(status().isOk());

        // Searchable transcript filter
        mockMvc.perform(get("/api/learning/videos/" + reqVideoId + "/transcript?q=closures")
                        .header("Authorization", "Bearer " + learnerAToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.cues", hasSize(1)));

        // 7. Practice Quiz must stay LOCKED (<90% watched) & skip deltas >20s rejected
        mockMvc.perform(get("/api/learning/modules/" + moduleId + "/practice")
                        .header("Authorization", "Bearer " + learnerAToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.practiceUnlocked").value(false));

        mockMvc.perform(post("/api/learning/modules/" + moduleId + "/practice")
                        .header("Authorization", "Bearer " + learnerAToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("selectedOptionIndices", List.of(0)))))
                .andExpect(status().isForbidden());

        // Skip delta of 0..95s in one step rejected
        mockMvc.perform(post("/api/learning/videos/" + reqVideoId + "/progress")
                        .header("Authorization", "Bearer " + learnerAToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "currentPositionSeconds", 95,
                                "watchedDeltas", List.of(Map.of("startSecond", 0, "endSecond", 95)),
                                "deviceId", "laptop-1"
                        ))))
                .andExpect(status().isBadRequest());

        // Replay deduplication: watching 0..18 and 0..18 three times keeps 18s (18%), not 54s!
        mockMvc.perform(post("/api/learning/videos/" + reqVideoId + "/progress")
                        .header("Authorization", "Bearer " + learnerAToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "currentPositionSeconds", 18,
                                "watchedDeltas", List.of(
                                        Map.of("startSecond", 0, "endSecond", 18),
                                        Map.of("startSecond", 0, "endSecond", 18)
                                ),
                                "syncVersion", 0,
                                "deviceId", "laptop-1"
                        ))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.videoProgress.uniqueWatchedSeconds").value(18))
                .andExpect(jsonPath("$.videoProgress.completionStatus").value("IN_PROGRESS"));

        // Laptop watches through 80s (still <90%, not completed)
        mockMvc.perform(post("/api/learning/videos/" + reqVideoId + "/progress")
                        .header("Authorization", "Bearer " + learnerAToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "currentPositionSeconds", 80,
                                "watchedDeltas", List.of(
                                        Map.of("startSecond", 18, "endSecond", 35),
                                        Map.of("startSecond", 35, "endSecond", 52),
                                        Map.of("startSecond", 52, "endSecond", 70),
                                        Map.of("startSecond", 70, "endSecond", 80)
                                ),
                                "syncVersion", 1,
                                "deviceId", "laptop-1"
                        ))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.videoProgress.uniqueWatchedSeconds").value(80))
                .andExpect(jsonPath("$.videoProgress.completionStatus").value("IN_PROGRESS"));

        // Phone sends stale syncVersion=1 at position 20 with new interval 80..92 -> merges intervals monotonically to 92s (92% -> COMPLETED!)
        // and preserves authoritative position 80 via conflictResolved=true!
        mockMvc.perform(post("/api/learning/videos/" + reqVideoId + "/progress")
                        .header("Authorization", "Bearer " + learnerAToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "currentPositionSeconds", 20,
                                "watchedDeltas", List.of(Map.of("startSecond", 80, "endSecond", 92)),
                                "syncVersion", 1,
                                "deviceId", "phone-2"
                        ))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.conflictResolved").value(true))
                .andExpect(jsonPath("$.videoProgress.lastPlaybackPosition").value(80.0))
                .andExpect(jsonPath("$.videoProgress.uniqueWatchedSeconds").value(92))
                .andExpect(jsonPath("$.videoProgress.completionStatus").value("COMPLETED"))
                .andExpect(jsonPath("$.courseProgress.progressPercent").value(100));

        // 8. Practice Quiz now UNLOCKED & passes!
        mockMvc.perform(get("/api/learning/modules/" + moduleId + "/practice")
                        .header("Authorization", "Bearer " + learnerAToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.practiceUnlocked").value(true))
                .andExpect(jsonPath("$.questions", hasSize(1)));

        mockMvc.perform(post("/api/learning/modules/" + moduleId + "/practice")
                        .header("Authorization", "Bearer " + learnerAToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("selectedOptionIndices", List.of(0)))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.attempt.scorePercent").value(100))
                .andExpect(jsonPath("$.attempt.passed").value(true));

        // 9. Private Bookmark & Note isolation between Learner A and Learner B
        MvcResult bmRes = mockMvc.perform(post("/api/learning/bookmarks")
                        .header("Authorization", "Bearer " + learnerAToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("videoId", reqVideoId, "timestampSeconds", 42, "title", "Important state rule"))))
                .andExpect(status().isCreated())
                .andReturn();
        String bmId = json(bmRes).path("bookmark").path("id").asText();

        mockMvc.perform(get("/api/learning/bookmarks?videoId=" + reqVideoId)
                        .header("Authorization", "Bearer " + learnerBToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.bookmarks", hasSize(0)));

        mockMvc.perform(delete("/api/learning/bookmarks/" + bmId)
                        .header("Authorization", "Bearer " + learnerBToken))
                .andExpect(status().isNotFound());

        // 10. Language preferences persistence + Level 4 Dashboard summary
        mockMvc.perform(put("/api/learning/preferences")
                        .header("Authorization", "Bearer " + learnerAToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "preferredAudioLanguage", "hi",
                                "preferredSubtitleLanguage", "en",
                                "preferredPlaybackSpeed", 1.25,
                                "weeklyGoalMinutes", 150
                        ))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.preferences.preferredAudioLanguage").value("hi"));

        mockMvc.perform(get("/api/learning/dashboard")
                        .header("Authorization", "Bearer " + learnerAToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.dashboard.weeklyGoalMinutes").value(150))
                .andExpect(jsonPath("$.dashboard.continueLearning.lessonId").value(reqLessonId));

        // 11. Admin Analytics separates Strict HLS metrics vs Provider-Observed YouTube metrics
        mockMvc.perform(get("/api/admin/learning/analytics")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.summary.verifiedStrictCompletions", greaterThanOrEqualTo(1)))
                .andExpect(jsonPath("$.strictHlsVideoMetrics[*].videoId", hasItem(reqVideoId)))
                .andExpect(jsonPath("$.strictHlsVideoMetrics[?(@.videoId == '" + reqVideoId + "')].completionRatePercent", hasItem(100.0)))
                .andExpect(jsonPath("$.strictHlsVideoMetrics[*].videoId", not(hasItem(optVideoId))))
                .andExpect(jsonPath("$.providerObservedYoutubeMetrics[*].videoId", hasItem(optVideoId)))
                .andExpect(jsonPath("$.providerObservedYoutubeMetrics[?(@.videoId == '" + optVideoId + "')].sourceType", hasItem("YOUTUBE")))
                .andExpect(jsonPath("$.providerObservedYoutubeMetrics[?(@.videoId == '" + optVideoId + "')].trackingCapability", hasItem("PROVIDER_OBSERVED_OPTIONAL")))
                .andExpect(jsonPath("$.providerObservedYoutubeMetrics[*].videoId", not(hasItem(reqVideoId))));
    }

    @Test
    void youtubeUrlExtractorAndOfficialDataApiParserHandleEdgeCases() {
        assertEquals("dQw4w9WgXcQ", youTubeService.extractVideoId("https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=12s"));
        assertEquals("dQw4w9WgXcQ", youTubeService.extractVideoId("https://youtu.be/dQw4w9WgXcQ"));
        assertEquals("dQw4w9WgXcQ", youTubeService.extractVideoId("https://www.youtube.com/embed/dQw4w9WgXcQ"));
        assertEquals("dQw4w9WgXcQ", youTubeService.extractVideoId("https://www.youtube.com/shorts/dQw4w9WgXcQ"));
        assertEquals(4532, youTubeService.parseIsoDurationToSeconds("PT1H15M32S"));

        // Valid API JSON with India restriction warning
        String apiJson = """
                {
                  "items": [{
                    "snippet": {"title": "Career Returnship Q&A", "description": "Tips", "channelTitle": "Tech"},
                    "contentDetails": {
                      "duration": "PT12M30S",
                      "contentRating": {},
                      "regionRestriction": {"blocked": ["IN"]}
                    },
                    "status": {"privacyStatus": "public", "embeddable": true}
                  }]
                }
                """;
        Map<String, Object> parsed = youTubeService.interpretYouTubeApiResponseJson(apiJson, "dQw4w9WgXcQ");
        assertEquals(750, parsed.get("durationSeconds"));
        assertNotNull(parsed.get("warning"));
        assertTrue(String.valueOf(parsed.get("warning")).contains("India"));

        // Deleted / empty items throws 400
        assertThrows(RuntimeException.class, () -> youTubeService.interpretYouTubeApiResponseJson("{\"items\":[]}", "dQw4w9WgXcQ"));

        // Embed disabled throws 400
        String embedDisabled = """
                {"items":[{"snippet":{"title":"X"},"contentDetails":{"duration":"PT5M"},"status":{"privacyStatus":"public","embeddable":false}}]}
                """;
        assertThrows(RuntimeException.class, () -> youTubeService.interpretYouTubeApiResponseJson(embedDisabled, "dQw4w9WgXcQ"));
    }
}
