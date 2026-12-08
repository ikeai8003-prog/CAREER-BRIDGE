package com.careerbridge.learning;

import com.careerbridge.security.AuthenticatedUser;
import com.careerbridge.security.SecurityUtils;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import java.util.Map;

@RestController
@RequestMapping("/api/admin/youtube")
public class YouTubeVideoController {

    private final YouTubeIntegrationService youTubeIntegrationService;
    private final YouTubeApiService youTubeApiService;

    public YouTubeVideoController(
            YouTubeIntegrationService youTubeIntegrationService,
            YouTubeApiService youTubeApiService
    ) {
        this.youTubeIntegrationService = youTubeIntegrationService;
        this.youTubeApiService = youTubeApiService;
    }

    @PostMapping("/preview")
    public Map<String, Object> previewYouTubeVideo(@RequestBody Map<String, Object> body) {
        Object rawUrl = body != null ? (body.get("url") != null ? body.get("url") : body.get("videoId")) : null;
        if (rawUrl == null || rawUrl.toString().isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "YouTube URL or videoId is required.");
        }
        YouTubeVideoResponse metadata = youTubeIntegrationService.previewYouTubeVideo(rawUrl.toString());
        return Map.of("video", metadata.toMap(), "validation", metadata.toMap());
    }

    @GetMapping("/videos/{videoId}")
    public Map<String, Object> getYouTubeVideoMetadata(@PathVariable String videoId) {
        YouTubeVideoResponse metadata = youTubeApiService.fetchVideoMetadataById(videoId);
        return Map.of("video", metadata.toMap());
    }

    @PostMapping("/lessons/{lessonId}")
    @ResponseStatus(HttpStatus.CREATED)
    public Map<String, Object> saveConfirmedYouTubeVideo(
            @PathVariable String lessonId,
            @RequestBody Map<String, Object> body
    ) {
        AuthenticatedUser admin = SecurityUtils.requireCurrentUser();
        Object rawUrl = body != null ? (body.get("url") != null ? body.get("url") : body.get("videoId")) : null;
        if (rawUrl == null || rawUrl.toString().isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "YouTube URL or videoId is required.");
        }
        String customTitle = body.get("title") != null ? body.get("title").toString() : null;
        String customDescription = body.get("description") != null ? body.get("description").toString() : null;
        Integer fallbackDuration = body.get("durationSeconds") instanceof Number n ? n.intValue() : null;
        Boolean reqFlag = body.get("isRequiredForCompletion") instanceof Boolean b ? b : null;
        Boolean iframeVerified = body.get("iframeVerified") instanceof Boolean b ? b : Boolean.FALSE;

        return youTubeIntegrationService.attachYouTubeVideo(
                lessonId,
                rawUrl.toString(),
                customTitle,
                customDescription,
                fallbackDuration,
                reqFlag,
                iframeVerified,
                admin.getId()
        );
    }

    @GetMapping("/quota")
    public Map<String, Object> getQuotaSummary(@RequestParam(required = false) String refresh) {
        return Map.of("quota", youTubeApiService.getQuotaSummary());
    }
}
