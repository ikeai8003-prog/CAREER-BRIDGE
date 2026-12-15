package com.careerbridge.learning;

import java.util.LinkedHashMap;
import java.util.Map;

public class YouTubeVideoResponse {

    private String videoId;
    private String externalVideoId;
    private String title;
    private String description;
    private String channelTitle;
    private String publishedAt;
    private String durationIso;
    private Integer durationSeconds;
    private String durationFormatted;
    private Long viewCount;
    private String thumbnailUrl;
    private Map<String, String> thumbnails = new LinkedHashMap<>();
    private String embedUrl;
    private String privacyStatus;
    private Boolean embeddable;
    private Boolean ageRestricted;
    private Boolean apiConfigured;
    private Boolean verifiedByApi;
    private String validationStatus;
    private String warning;

    public String getVideoId() { return videoId; }
    public void setVideoId(String videoId) { this.videoId = videoId; }
    public String getExternalVideoId() { return externalVideoId; }
    public void setExternalVideoId(String externalVideoId) { this.externalVideoId = externalVideoId; }
    public String getTitle() { return title; }
    public void setTitle(String title) { this.title = title; }
    public String getDescription() { return description; }
    public void setDescription(String description) { this.description = description; }
    public String getChannelTitle() { return channelTitle; }
    public void setChannelTitle(String channelTitle) { this.channelTitle = channelTitle; }
    public String getPublishedAt() { return publishedAt; }
    public void setPublishedAt(String publishedAt) { this.publishedAt = publishedAt; }
    public String getDurationIso() { return durationIso; }
    public void setDurationIso(String durationIso) { this.durationIso = durationIso; }
    public Integer getDurationSeconds() { return durationSeconds; }
    public void setDurationSeconds(Integer durationSeconds) { this.durationSeconds = durationSeconds; }
    public String getDurationFormatted() { return durationFormatted; }
    public void setDurationFormatted(String durationFormatted) { this.durationFormatted = durationFormatted; }
    public Long getViewCount() { return viewCount; }
    public void setViewCount(Long viewCount) { this.viewCount = viewCount; }
    public String getThumbnailUrl() { return thumbnailUrl; }
    public void setThumbnailUrl(String thumbnailUrl) { this.thumbnailUrl = thumbnailUrl; }
    public Map<String, String> getThumbnails() { return thumbnails; }
    public void setThumbnails(Map<String, String> thumbnails) { this.thumbnails = thumbnails; }
    public String getEmbedUrl() { return embedUrl; }
    public void setEmbedUrl(String embedUrl) { this.embedUrl = embedUrl; }
    public String getPrivacyStatus() { return privacyStatus; }
    public void setPrivacyStatus(String privacyStatus) { this.privacyStatus = privacyStatus; }
    public Boolean getEmbeddable() { return embeddable; }
    public void setEmbeddable(Boolean embeddable) { this.embeddable = embeddable; }
    public Boolean getAgeRestricted() { return ageRestricted; }
    public void setAgeRestricted(Boolean ageRestricted) { this.ageRestricted = ageRestricted; }
    public Boolean getApiConfigured() { return apiConfigured; }
    public void setApiConfigured(Boolean apiConfigured) { this.apiConfigured = apiConfigured; }
    public Boolean getVerifiedByApi() { return verifiedByApi; }
    public void setVerifiedByApi(Boolean verifiedByApi) { this.verifiedByApi = verifiedByApi; }
    public String getValidationStatus() { return validationStatus; }
    public void setValidationStatus(String validationStatus) { this.validationStatus = validationStatus; }
    public String getWarning() { return warning; }
    public void setWarning(String warning) { this.warning = warning; }

    public Map<String, Object> toMap() {
        Map<String, Object> map = new LinkedHashMap<>();
        map.put("videoId", videoId);
        map.put("externalVideoId", externalVideoId != null ? externalVideoId : videoId);
        map.put("title", title);
        map.put("description", description);
        map.put("channelTitle", channelTitle);
        map.put("publishedAt", publishedAt);
        map.put("durationIso", durationIso);
        map.put("durationSeconds", durationSeconds);
        map.put("durationFormatted", durationFormatted);
        map.put("viewCount", viewCount);
        map.put("thumbnailUrl", thumbnailUrl);
        map.put("thumbnails", thumbnails);
        map.put("embedUrl", embedUrl);
        map.put("privacyStatus", privacyStatus);
        map.put("embeddable", embeddable);
        map.put("ageRestricted", ageRestricted);
        map.put("apiConfigured", apiConfigured);
        map.put("verifiedByApi", verifiedByApi);
        map.put("validationStatus", validationStatus);
        if (warning != null && !warning.isBlank()) {
            map.put("warning", warning);
        }
        return map;
    }
}
