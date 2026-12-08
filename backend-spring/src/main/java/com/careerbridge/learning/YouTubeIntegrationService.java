package com.careerbridge.learning;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.LinkedHashMap;
import java.util.Map;

@Service
public class YouTubeIntegrationService {

    private final YouTubeApiService youTubeApiService;
    private final LearningLessonRepository lessonRepository;
    private final LearningVideoRepository videoRepository;

    public YouTubeIntegrationService(
            YouTubeApiService youTubeApiService,
            LearningLessonRepository lessonRepository,
            LearningVideoRepository videoRepository
    ) {
        this.youTubeApiService = youTubeApiService;
        this.lessonRepository = lessonRepository;
        this.videoRepository = videoRepository;
    }

    public String extractVideoId(String urlOrId) {
        return youTubeApiService.extractVideoId(urlOrId);
    }

    public int parseIsoDurationToSeconds(String isoDuration) {
        return youTubeApiService.parseIsoDurationToSeconds(isoDuration);
    }

    public void assertYoutubeAllowedForLesson(LearningLesson lesson, Boolean requestedRequiredFlag) {
        boolean lessonRequired = Boolean.TRUE.equals(lesson.getIsRequired());
        boolean requestedRequired = Boolean.TRUE.equals(requestedRequiredFlag);
        if (lessonRequired || requestedRequired) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Strict Tracking Policy: Mandatory lessons (isRequired = true) MUST use CareerBridge-uploaded HLS videos. YouTube videos are permitted only for optional lessons (isRequired = false)."
            );
        }
    }

    public Map<String, Object> validateWithYouTubeDataApi(String externalVideoId) {
        return youTubeApiService.fetchVideoMetadataById(externalVideoId).toMap();
    }

    public YouTubeVideoResponse previewYouTubeVideo(String urlOrId) {
        return youTubeApiService.fetchVideoMetadata(urlOrId);
    }

    public Map<String, Object> interpretYouTubeApiResponseJson(String jsonBody, String externalVideoId) {
        return youTubeApiService.interpretYouTubeApiResponseJson(jsonBody, externalVideoId).toMap();
    }

    @Transactional
    public Map<String, Object> attachYouTubeVideo(
            String lessonId,
            String youtubeUrl,
            String customTitle,
            String customDescription,
            Integer fallbackDurationSeconds,
            Boolean requestedRequiredFlag,
            Boolean iframeVerified,
            String adminId
    ) {
        LearningLesson lesson = lessonRepository.findById(lessonId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Lesson not found."));

        assertYoutubeAllowedForLesson(lesson, requestedRequiredFlag);

        String externalVideoId = youTubeApiService.extractVideoId(youtubeUrl);
        YouTubeVideoResponse preview = youTubeApiService.fetchVideoMetadataById(externalVideoId);

        LearningVideo video = videoRepository.findByLessonId(lessonId).orElseGet(LearningVideo::new);
        video.setLessonId(lessonId);
        video.setSourceType("YOUTUBE");
        video.setExternalProvider("YOUTUBE");
        video.setExternalVideoId(externalVideoId);
        video.setExternalUrl("https://www.youtube.com/watch?v=" + externalVideoId);

        String apiTitle = preview.getTitle() != null ? preview.getTitle() : "";
        String apiDesc = preview.getDescription() != null ? preview.getDescription() : "";
        video.setTitle(customTitle != null && !customTitle.isBlank()
                ? customTitle.trim()
                : (!apiTitle.isBlank() ? apiTitle : lesson.getTitle()));
        video.setDescription(customDescription != null && !customDescription.isBlank()
                ? customDescription.trim()
                : (!apiDesc.isBlank() ? apiDesc : lesson.getDescription()));

        int duration = preview.getDurationSeconds() != null && preview.getDurationSeconds() > 0
                ? preview.getDurationSeconds()
                : (fallbackDurationSeconds != null && fallbackDurationSeconds > 0 ? fallbackDurationSeconds : 0);
        video.setDurationSeconds(duration);
        if (duration > 0) {
            lesson.setDurationSeconds(duration);
            lessonRepository.save(lesson);
        }

        video.setThumbnailKey(preview.getThumbnailUrl() != null
                ? preview.getThumbnailUrl()
                : "https://i.ytimg.com/vi/" + externalVideoId + "/hqdefault.jpg");
        video.setIsRequiredForCompletion(false);
        video.setTrackingCapability("PROVIDER_OBSERVED_OPTIONAL");
        video.setProcessingStatus("READY");
        video.setProcessingError(preview.getWarning());
        // Always require explicit Admin Publish step; never auto-publish on attach
        video.setPublicationStatus("DRAFT");
        if (adminId != null && !adminId.isBlank()) {
            video.setCreatedByAdminId(adminId);
        }

        video = videoRepository.save(video);

        Map<String, Object> result = new LinkedHashMap<>();
        result.put("video", video);
        result.put("validation", preview.toMap());
        return result;
    }

    public Map<String, Object> getQuotaSummary() {
        return youTubeApiService.getQuotaSummary();
    }
}
