package com.careerbridge.learning;

import com.careerbridge.config.AppProperties;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

import java.io.IOException;
import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.net.http.HttpTimeoutException;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.LocalDate;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

@Service
public class YouTubeApiService {

    private static final Logger log = LoggerFactory.getLogger(YouTubeApiService.class);
    private static final Pattern YOUTUBE_ID_PATTERN = Pattern.compile("^[A-Za-z0-9_-]{11}$");
    private static final Pattern ISO_DURATION_PATTERN = Pattern.compile("^PT(?:(\\d+)H)?(?:(\\d+)M)?(?:(\\d+)S)?$");
    private static final Pattern KEY_QUERY_PARAM_PATTERN = Pattern.compile("([?&]key=)[^&\\s\"']+", Pattern.CASE_INSENSITIVE);

    @FunctionalInterface
    public interface TransportExecutor {
        HttpTransportResult get(String url, Duration timeout) throws IOException, InterruptedException;
    }

    public record HttpTransportResult(int statusCode, String body) {}

    private final YouTubeApiConfiguration apiConfig;
    private final AppProperties appProperties;
    private final YouTubeApiQuotaLogRepository quotaLogRepository;
    private final ObjectMapper objectMapper;
    private final HttpClient httpClient;
    private volatile TransportExecutor transportExecutor;

    @Autowired
    public YouTubeApiService(
            YouTubeApiConfiguration apiConfig,
            AppProperties appProperties,
            YouTubeApiQuotaLogRepository quotaLogRepository,
            ObjectMapper objectMapper
    ) {
        this.apiConfig = apiConfig;
        this.appProperties = appProperties;
        this.quotaLogRepository = quotaLogRepository;
        this.objectMapper = objectMapper;
        int timeoutMs = Math.max(2000, apiConfig.getTimeoutMs());
        this.httpClient = HttpClient.newBuilder()
                .connectTimeout(Duration.ofMillis(timeoutMs))
                .build();
        this.transportExecutor = (url, timeout) -> {
            HttpRequest request = HttpRequest.newBuilder()
                    .uri(URI.create(url))
                    .timeout(timeout)
                    .GET()
                    .build();
            HttpResponse<String> response = this.httpClient.send(request, HttpResponse.BodyHandlers.ofString(StandardCharsets.UTF_8));
            return new HttpTransportResult(response.statusCode(), response.body());
        };
    }

    void setTransportExecutorForTesting(TransportExecutor executor) {
        this.transportExecutor = executor;
    }

    public String extractVideoId(String urlOrId) {
        if (urlOrId == null || urlOrId.isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "YouTube URL or video ID is required.");
        }
        String trimmed = urlOrId.trim();
        if (YOUTUBE_ID_PATTERN.matcher(trimmed).matches()) {
            return trimmed;
        }
        URI uri;
        try {
            uri = URI.create(trimmed);
        } catch (Exception ex) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid YouTube URL format.");
        }

        String scheme = uri.getScheme() == null ? "" : uri.getScheme().toLowerCase();
        if (!"https".equals(scheme) && !"http".equals(scheme)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "YouTube URL must use http or https.");
        }

        String host = uri.getHost() == null ? "" : uri.getHost().toLowerCase();
        String path = uri.getPath() == null ? "" : uri.getPath();

        if ("youtu.be".equals(host) || host.endsWith(".youtu.be")) {
            String candidate = path.replaceAll("^/+", "").split("/")[0];
            if (YOUTUBE_ID_PATTERN.matcher(candidate).matches()) {
                return candidate;
            }
        } else if ("youtube.com".equals(host) || host.endsWith(".youtube.com") || host.endsWith("youtube-nocookie.com")) {
            if ("/watch".equals(path) || path.startsWith("/watch/")) {
                String query = uri.getRawQuery() == null ? "" : uri.getRawQuery();
                for (String param : query.split("&")) {
                    int eq = param.indexOf('=');
                    if (eq > 0 && "v".equals(param.substring(0, eq))) {
                        String candidate = param.substring(eq + 1);
                        if (YOUTUBE_ID_PATTERN.matcher(candidate).matches()) {
                            return candidate;
                        }
                    }
                }
            } else if (path.startsWith("/embed/") || path.startsWith("/shorts/") || path.startsWith("/live/")) {
                String[] segs = path.replaceAll("^/+", "").split("/");
                if (segs.length >= 2 && YOUTUBE_ID_PATTERN.matcher(segs[1]).matches()) {
                    return segs[1];
                }
            }
        }

        throw new ResponseStatusException(
                HttpStatus.BAD_REQUEST,
                "Invalid YouTube URL or malformed 11-character video ID. Supported formats: youtube.com/watch?v=..., youtu.be/..., youtube.com/embed/...."
        );
    }

    public int parseIsoDurationToSeconds(String isoDuration) {
        if (isoDuration == null || isoDuration.isBlank()) {
            return 0;
        }
        Matcher m = ISO_DURATION_PATTERN.matcher(isoDuration.trim());
        if (!m.matches()) {
            return 0;
        }
        int h = m.group(1) != null ? Integer.parseInt(m.group(1)) : 0;
        int min = m.group(2) != null ? Integer.parseInt(m.group(2)) : 0;
        int sec = m.group(3) != null ? Integer.parseInt(m.group(3)) : 0;
        return h * 3600 + min * 60 + sec;
    }

    public String formatDuration(int totalSeconds) {
        if (totalSeconds <= 0) return "0:00";
        int h = totalSeconds / 3600;
        int m = (totalSeconds % 3600) / 60;
        int s = totalSeconds % 60;
        if (h > 0) {
            return String.format("%d:%02d:%02d", h, m, s);
        }
        return String.format("%d:%02d", m, s);
    }

    public YouTubeVideoResponse fetchVideoMetadata(String urlOrId) {
        String videoId = extractVideoId(urlOrId);
        return fetchVideoMetadataById(videoId);
    }

    public YouTubeVideoResponse fetchVideoMetadataById(String externalVideoId) {
        String apiKey = apiConfig.resolveApiKey(appProperties);
        if (apiKey == null || apiKey.isBlank()) {
            YouTubeVideoResponse unconfigured = new YouTubeVideoResponse();
            unconfigured.setVideoId(externalVideoId);
            unconfigured.setExternalVideoId(externalVideoId);
            unconfigured.setEmbedUrl("https://www.youtube.com/embed/" + externalVideoId);
            unconfigured.setThumbnailUrl("https://i.ytimg.com/vi/" + externalVideoId + "/hqdefault.jpg");
            unconfigured.setThumbnails(Map.of("high", "https://i.ytimg.com/vi/" + externalVideoId + "/hqdefault.jpg"));
            unconfigured.setDurationSeconds(0);
            unconfigured.setDurationFormatted("0:00");
            unconfigured.setApiConfigured(false);
            unconfigured.setVerifiedByApi(false);
            unconfigured.setValidationStatus("API_KEY_NOT_CONFIGURED");
            unconfigured.setWarning("YOUTUBE_API_KEY is not configured on the backend server. Metadata preview is limited; test playback via the YouTube IFrame Player before saving.");
            return unconfigured;
        }

        String today = LocalDate.now().toString();
        int dailyLimit = apiConfig.resolveQuotaDailyLimit(appProperties);
        int usedQuota = quotaLogRepository.sumQuotaCostByUsageDate(today);
        if (usedQuota >= dailyLimit) {
            logQuota(today, "videos.list", 0, externalVideoId, false, "Daily quota budget reached");
            throw new ResponseStatusException(
                    HttpStatus.TOO_MANY_REQUESTS,
                    "Configured daily YouTube Data API v3 quota limit reached (" + usedQuota + " / " + dailyLimit + " units)."
            );
        }

        String baseUrl = apiConfig.resolveBaseUrl(appProperties);
        String url = baseUrl + "/videos?part=snippet,contentDetails,statistics,status&id="
                + URLEncoder.encode(externalVideoId, StandardCharsets.UTF_8)
                + "&key=" + URLEncoder.encode(apiKey, StandardCharsets.UTF_8);

        try {
            Duration timeout = Duration.ofMillis(Math.max(2000, apiConfig.getTimeoutMs()));
            HttpTransportResult response = transportExecutor.get(url, timeout);

            if (response.statusCode() < 200 || response.statusCode() >= 300) {
                throw mapGoogleApiHttpError(response.statusCode(), response.body(), today, externalVideoId, apiKey);
            }

            logQuota(today, "videos.list", 1, externalVideoId, true, null);
            return interpretYouTubeApiResponseJson(response.body(), externalVideoId);
        } catch (ResponseStatusException ex) {
            throw ex;
        } catch (HttpTimeoutException ex) {
            logQuota(today, "videos.list", 1, externalVideoId, false, "Request timeout");
            log.warn("YouTube Data API timeout for video {}", externalVideoId);
            throw new ResponseStatusException(
                    HttpStatus.GATEWAY_TIMEOUT,
                    "YouTube Data API v3 request timed out. Please try again in a few moments."
            );
        } catch (IOException ex) {
            String safeErr = sanitizeSecrets(ex.getMessage(), apiKey);
            logQuota(today, "videos.list", 1, externalVideoId, false, "Network failure: " + safeErr);
            log.warn("YouTube Data API network failure for video {}: {}", externalVideoId, safeErr);
            throw new ResponseStatusException(
                    HttpStatus.BAD_GATEWAY,
                    "Unable to reach YouTube Data API v3 due to a network error. Please verify internet connectivity."
            );
        } catch (InterruptedException ex) {
            Thread.currentThread().interrupt();
            logQuota(today, "videos.list", 1, externalVideoId, false, "Interrupted");
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "YouTube Data API lookup was interrupted.");
        } catch (Exception ex) {
            String safeErr = sanitizeSecrets(ex.getMessage(), apiKey);
            logQuota(today, "videos.list", 1, externalVideoId, false, safeErr);
            log.warn("Unexpected error querying YouTube Data API for video {}: {}", externalVideoId, safeErr);
            throw new ResponseStatusException(
                    HttpStatus.BAD_GATEWAY,
                    "Failed to retrieve YouTube video metadata. Check server configuration."
            );
        }
    }

    public YouTubeVideoResponse interpretYouTubeApiResponseJson(String jsonBody, String externalVideoId) {
        if (jsonBody == null || jsonBody.isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "YouTube Data API returned an empty response.");
        }
        try {
            JsonNode root = objectMapper.readTree(jsonBody);
            JsonNode items = root.path("items");
            if (!items.isArray() || items.isEmpty()) {
                throw new ResponseStatusException(
                        HttpStatus.BAD_REQUEST,
                        "YouTube video '" + externalVideoId + "' was not found, has been deleted, or is set to Private."
                );
            }
            JsonNode item = items.get(0);
            JsonNode snippet = item.path("snippet");
            JsonNode contentDetails = item.path("contentDetails");
            JsonNode statistics = item.path("statistics");
            JsonNode status = item.path("status");

            if (snippet.isMissingNode() || snippet.path("title").asText("").isBlank()) {
                throw new ResponseStatusException(
                        HttpStatus.BAD_GATEWAY,
                        "YouTube Data API returned incomplete metadata (missing title/snippet) for video '" + externalVideoId + "'."
                );
            }

            boolean embeddable = status.path("embeddable").asBoolean(true);
            String privacyStatus = status.path("privacyStatus").asText("public");
            if ("private".equalsIgnoreCase(privacyStatus)) {
                throw new ResponseStatusException(
                        HttpStatus.BAD_REQUEST,
                        "YouTube video '" + externalVideoId + "' is Private and cannot be embedded for learners."
                );
            }
            if (!embeddable) {
                throw new ResponseStatusException(
                        HttpStatus.BAD_REQUEST,
                        "Embedding is disabled by the uploader for YouTube video '" + externalVideoId + "'."
                );
            }

            boolean ageRestricted = "ytAgeRestricted".equalsIgnoreCase(
                    contentDetails.path("contentRating").path("ytRating").asText("")
            );
            String regionWarning = null;
            JsonNode regionRestriction = contentDetails.path("regionRestriction");
            if (regionRestriction.has("blocked")) {
                for (JsonNode code : regionRestriction.path("blocked")) {
                    if ("IN".equalsIgnoreCase(code.asText())) {
                        regionWarning = "This YouTube video reports a region block for India (IN).";
                    }
                }
            }
            if (regionRestriction.has("allowed")) {
                boolean allowedInIndia = false;
                for (JsonNode code : regionRestriction.path("allowed")) {
                    if ("IN".equalsIgnoreCase(code.asText())) {
                        allowedInIndia = true;
                        break;
                    }
                }
                if (!allowedInIndia) {
                    regionWarning = "This YouTube video restricts playback outside specific allowed countries (India not listed).";
                }
            }

            String title = snippet.path("title").asText("");
            String description = snippet.path("description").asText("");
            String channelTitle = snippet.path("channelTitle").asText("");
            String publishedAt = snippet.path("publishedAt").asText("");
            String isoDuration = contentDetails.path("duration").asText("");
            int durationSeconds = parseIsoDurationToSeconds(isoDuration);

            Map<String, String> thumbnails = new LinkedHashMap<>();
            JsonNode thumbNode = snippet.path("thumbnails");
            for (String size : List.of("default", "medium", "high", "standard", "maxres")) {
                String url = thumbNode.path(size).path("url").asText("");
                if (!url.isBlank()) {
                    thumbnails.put(size, url);
                }
            }
            String bestThumb = thumbnails.getOrDefault(
                    "high",
                    thumbnails.getOrDefault(
                            "medium",
                            thumbnails.getOrDefault("default", "https://i.ytimg.com/vi/" + externalVideoId + "/hqdefault.jpg")
                    )
            );
            if (thumbnails.isEmpty()) {
                thumbnails.put("high", bestThumb);
            }

            Long viewCount = null;
            if (statistics.has("viewCount") && !statistics.path("viewCount").asText("").isBlank()) {
                try {
                    viewCount = Long.parseLong(statistics.path("viewCount").asText().trim());
                } catch (NumberFormatException ignored) {
                    viewCount = null;
                }
            }

            YouTubeVideoResponse dto = new YouTubeVideoResponse();
            dto.setVideoId(externalVideoId);
            dto.setExternalVideoId(externalVideoId);
            dto.setTitle(title);
            dto.setDescription(description);
            dto.setChannelTitle(channelTitle);
            dto.setPublishedAt(publishedAt);
            dto.setDurationIso(isoDuration);
            dto.setDurationSeconds(durationSeconds);
            dto.setDurationFormatted(formatDuration(durationSeconds));
            dto.setViewCount(viewCount);
            dto.setThumbnailUrl(bestThumb);
            dto.setThumbnails(thumbnails);
            dto.setEmbedUrl("https://www.youtube.com/embed/" + externalVideoId);
            dto.setPrivacyStatus(privacyStatus);
            dto.setEmbeddable(embeddable);
            dto.setAgeRestricted(ageRestricted);
            dto.setApiConfigured(true);
            dto.setVerifiedByApi(true);
            dto.setValidationStatus(ageRestricted || regionWarning != null ? "VERIFIED_WITH_WARNINGS" : "VERIFIED");
            if (ageRestricted) {
                dto.setWarning("YouTube flagged this video as age-restricted; signed-out learners may see a YouTube sign-in gate.");
            } else if (regionWarning != null) {
                dto.setWarning(regionWarning);
            }
            return dto;
        } catch (ResponseStatusException ex) {
            throw ex;
        } catch (Exception ex) {
            throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "Failed to parse YouTube Data API v3 metadata response.");
        }
    }

    public Map<String, Object> getQuotaSummary() {
        String today = LocalDate.now().toString();
        int used = quotaLogRepository.sumQuotaCostByUsageDate(today);
        int limit = apiConfig.resolveQuotaDailyLimit(appProperties);
        String apiKey = apiConfig.resolveApiKey(appProperties);
        boolean apiConfigured = apiKey != null && !apiKey.isBlank();
        Map<String, Object> summary = new LinkedHashMap<>();
        summary.put("usageDate", today);
        summary.put("usedQuotaUnits", used);
        summary.put("dailyQuotaLimit", limit);
        summary.put("remainingQuotaUnits", Math.max(0, limit - used));
        summary.put("apiConfigured", apiConfigured);
        return summary;
    }

    private ResponseStatusException mapGoogleApiHttpError(
            int statusCode,
            String responseBody,
            String today,
            String videoId,
            String apiKey
    ) {
        String reason = "";
        if (responseBody != null && !responseBody.isBlank()) {
            try {
                JsonNode err = objectMapper.readTree(responseBody).path("error");
                JsonNode errors = err.path("errors");
                if (errors.isArray() && !errors.isEmpty()) {
                    reason = errors.get(0).path("reason").asText("");
                }
            } catch (Exception ignored) {
                // ignore malformed error JSON
            }
        }

        if ("quotaExceeded".equalsIgnoreCase(reason)
                || "dailyLimitExceeded".equalsIgnoreCase(reason)
                || "rateLimitExceeded".equalsIgnoreCase(reason)
                || statusCode == 429) {
            logQuota(today, "videos.list", 1, videoId, false, "Quota exceeded (" + statusCode + ")");
            log.warn("YouTube Data API v3 quota exceeded while checking video {}", videoId);
            return new ResponseStatusException(
                    HttpStatus.TOO_MANY_REQUESTS,
                    "YouTube Data API v3 quota has been exceeded. Please try again later."
            );
        }

        if ("keyInvalid".equalsIgnoreCase(reason)
                || "ipRefererBlocked".equalsIgnoreCase(reason)
                || "accessNotConfigured".equalsIgnoreCase(reason)
                || statusCode == 400
                || statusCode == 401
                || statusCode == 403) {
            String safeReason = sanitizeSecrets(reason.isBlank() ? ("HTTP " + statusCode) : reason, apiKey);
            logQuota(today, "videos.list", 1, videoId, false, "API authorization/config error: " + safeReason);
            log.warn("YouTube Data API v3 authorization error ({}) for video {}", safeReason, videoId);
            return new ResponseStatusException(
                    HttpStatus.BAD_GATEWAY,
                    "YouTube Data API v3 rejected the server API key or permissions. Verify YOUTUBE_API_KEY in backend configuration."
            );
        }

        logQuota(today, "videos.list", 1, videoId, false, "HTTP " + statusCode);
        return new ResponseStatusException(
                HttpStatus.BAD_GATEWAY,
                "YouTube Data API v3 returned HTTP " + statusCode + "."
        );
    }

    private void logQuota(String usageDate, String endpoint, int cost, String videoId, boolean success, String error) {
        YouTubeApiQuotaLog logEntry = new YouTubeApiQuotaLog();
        logEntry.setUsageDate(usageDate);
        logEntry.setEndpointName(endpoint);
        logEntry.setQuotaCost(cost);
        logEntry.setExternalVideoId(videoId);
        logEntry.setSuccess(success);
        logEntry.setErrorReason(sanitizeSecrets(error, apiConfig.resolveApiKey(appProperties)));
        quotaLogRepository.save(logEntry);
    }

    static String sanitizeSecrets(String message, String apiKey) {
        if (message == null) return null;
        String clean = KEY_QUERY_PARAM_PATTERN.matcher(message).replaceAll("$1[REDACTED]");
        if (apiKey != null && !apiKey.isBlank()) {
            clean = clean.replace(apiKey, "[REDACTED]");
        }
        return clean;
    }
}
