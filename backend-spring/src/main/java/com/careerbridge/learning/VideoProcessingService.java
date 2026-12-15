package com.careerbridge.learning;

import com.careerbridge.config.AppProperties;
import com.careerbridge.infrastructure.ObjectStorageService;
import tools.jackson.core.type.TypeReference;
import tools.jackson.databind.ObjectMapper;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.nio.file.Path;
import java.time.Instant;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

@Service
public class VideoProcessingService {

    private static final Set<String> ALLOWED_VIDEO_EXTENSIONS = Set.of(".mp4", ".mov", ".webm");
    private static final Set<String> ALLOWED_VIDEO_MIMES = Set.of(
            "video/mp4", "video/quicktime", "video/webm", "application/octet-stream"
    );
    private static final Set<String> ALLOWED_AUDIO_EXTENSIONS = Set.of(".mp3", ".aac", ".m4a", ".wav", ".ogg");
    private static final Set<String> ALLOWED_SUBTITLE_EXTENSIONS = Set.of(".srt", ".vtt");

    private static final Pattern SRT_TIMESTAMP_PATTERN = Pattern.compile(
            "^(\\d{1,2}:\\d{2}:\\d{2})[,.](\\d{3})\\s*-->\\s*(\\d{1,2}:\\d{2}:\\d{2})[,.](\\d{3})(.*)$"
    );
    private static final Pattern VTT_SHORT_TIMESTAMP_PATTERN = Pattern.compile(
            "^(\\d{1,2}:\\d{2})\\.(\\d{3})\\s*-->\\s*(\\d{1,2}:\\d{2})\\.(\\d{3})(.*)$"
    );
    private static final Pattern URI_ATTR_PATTERN = Pattern.compile("URI=\"([^\"]+)\"");

    private final AppProperties appProperties;
    private final ObjectStorageService objectStorageService;
    private final LearningLessonRepository lessonRepository;
    private final LearningVideoRepository videoRepository;
    private final VideoAudioTrackRepository audioTrackRepository;
    private final VideoSubtitleTrackRepository subtitleTrackRepository;
    private final VideoProcessingJobRepository jobRepository;
    private final VideoTranscodingWorker transcodingWorker;
    private final ObjectMapper objectMapper;

    public VideoProcessingService(
            AppProperties appProperties,
            ObjectStorageService objectStorageService,
            LearningLessonRepository lessonRepository,
            LearningVideoRepository videoRepository,
            VideoAudioTrackRepository audioTrackRepository,
            VideoSubtitleTrackRepository subtitleTrackRepository,
            VideoProcessingJobRepository jobRepository,
            VideoTranscodingWorker transcodingWorker,
            ObjectMapper objectMapper
    ) {
        this.appProperties = appProperties;
        this.objectStorageService = objectStorageService;
        this.lessonRepository = lessonRepository;
        this.videoRepository = videoRepository;
        this.audioTrackRepository = audioTrackRepository;
        this.subtitleTrackRepository = subtitleTrackRepository;
        this.jobRepository = jobRepository;
        this.transcodingWorker = transcodingWorker;
        this.objectMapper = objectMapper;
    }

    public String validateVideoFile(MultipartFile file) {
        if (file == null || file.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Video file is required.");
        }
        long maxBytes = appProperties.getStorage().getMaxVideoBytes();
        if (file.getSize() > maxBytes) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Video file exceeds maximum limit of " + (maxBytes / (1024 * 1024)) + " MB."
            );
        }

        String originalName = file.getOriginalFilename() == null ? "video.mp4" : file.getOriginalFilename();
        String ext = extractExtension(originalName);
        if (!ALLOWED_VIDEO_EXTENSIONS.contains(ext)) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Unsupported video format '" + ext + "'. Allowed formats: MP4, MOV, WebM."
            );
        }

        String contentType = file.getContentType() == null ? "" : file.getContentType().toLowerCase(Locale.ROOT);
        if (!contentType.isBlank() && !ALLOWED_VIDEO_MIMES.contains(contentType)) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Unsupported MIME type '" + contentType + "'. Allowed video types: MP4, MOV, WebM."
            );
        }

        byte[] header = new byte[16];
        int read;
        try (InputStream is = file.getInputStream()) {
            read = is.read(header);
        } catch (IOException ex) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Unable to read uploaded video bytes.");
        }
        if (read < 8 || !matchesMagicBytes(ext, header, read)) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Uploaded file signature does not match a valid MP4, MOV, or WebM container."
            );
        }
        return ext;
    }

    @Transactional
    public Map<String, Object> uploadLessonVideo(
            String lessonId,
            MultipartFile file,
            String title,
            String description,
            String defaultAudioLanguage,
            Integer explicitDurationSeconds,
            String adminId
    ) {
        LearningLesson lesson = lessonRepository.findById(lessonId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Lesson not found."));

        String ext = validateVideoFile(file);

        LearningVideo video = videoRepository.findByLessonId(lessonId).orElseGet(LearningVideo::new);
        boolean isReplacement = video.getId() != null;
        if (isReplacement && video.getStorageKey() != null) {
            objectStorageService.deletePrivateInFolderIfExists(VideoTranscodingWorker.RAW_VIDEO_FOLDER, video.getStorageKey());
        }
        if (!isReplacement) {
            video.setLessonId(lessonId);
        }

        video.setSourceType("UPLOADED");
        video.setExternalProvider("CAREERBRIDGE");
        video.setExternalVideoId(null);
        video.setExternalUrl(null);
        video.setTitle(title != null && !title.isBlank() ? title.trim() : lesson.getTitle());
        video.setDescription(description != null ? description.trim() : lesson.getDescription());
        video.setOriginalFilename(file.getOriginalFilename());
        video.setMimeType(resolveVideoMime(ext, file.getContentType()));
        video.setFileSizeBytes(file.getSize());
        video.setDefaultAudioLanguage(
                defaultAudioLanguage != null && !defaultAudioLanguage.isBlank()
                        ? defaultAudioLanguage.trim().toLowerCase(Locale.ROOT)
                        : "en"
        );
        video.setIsRequiredForCompletion(Boolean.TRUE.equals(lesson.getIsRequired()));
        video.setTrackingCapability("STRICT_HLS");
        video.setProcessingStatus("UPLOADING");
        video.setProcessingError(null);
        video.setPublicationStatus("DRAFT");
        video.setHlsMasterKey(null);
        video.setThumbnailKey(null);
        if (explicitDurationSeconds != null && explicitDurationSeconds > 0) {
            video.setDurationSeconds(explicitDurationSeconds);
            lesson.setDurationSeconds(explicitDurationSeconds);
            lessonRepository.save(lesson);
        }
        if (adminId != null && !adminId.isBlank()) {
            video.setCreatedByAdminId(adminId);
        }
        video = videoRepository.save(video);

        ObjectStorageService.StoredObject stored = objectStorageService.storePrivateMultipartInFolder(
                VideoTranscodingWorker.RAW_VIDEO_FOLDER,
                video.getId(),
                file,
                file.getOriginalFilename(),
                ext
        );
        video.setStorageKey(stored.storageKey());

        VideoProcessingJob job = new VideoProcessingJob();
        job.setVideoId(video.getId());
        job.setJobType("TRANSCODE_HLS");
        job.setStatus("QUEUED");
        job.setProgressPercent(5);
        job = jobRepository.save(job);

        if (appProperties.getVideo().isAutoTranscodeOnUpload()) {
            video.setProcessingStatus("PROCESSING");
            video = videoRepository.save(video);
            final String finalVideoId = video.getId();
            final String finalJobId = job.getId();
            if (TransactionSynchronizationManager.isSynchronizationActive()) {
                TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                    @Override
                    public void afterCommit() {
                        transcodingWorker.transcodeAsync(finalVideoId, finalJobId);
                    }
                });
            } else {
                transcodingWorker.transcodeAsync(finalVideoId, finalJobId);
            }
        } else {
            video.setProcessingStatus("UPLOADING");
            video = videoRepository.save(video);
        }

        Map<String, Object> result = new LinkedHashMap<>();
        result.put("video", video);
        result.put("job", job);
        return result;
    }

    @Transactional
    public Map<String, Object> retryProcessing(String videoId, boolean runSynchronously) {
        LearningVideo video = videoRepository.findById(videoId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Video not found."));
        if (!"UPLOADED".equalsIgnoreCase(video.getSourceType())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Only CareerBridge uploaded videos can be transcoded.");
        }

        VideoProcessingJob job = new VideoProcessingJob();
        job.setVideoId(video.getId());
        job.setJobType("TRANSCODE_HLS");
        job.setStatus("QUEUED");
        job.setProgressPercent(0);
        job = jobRepository.save(job);

        video.setProcessingStatus("PROCESSING");
        video.setProcessingError(null);
        video = videoRepository.save(video);

        if (runSynchronously) {
            transcodingWorker.transcodeSynchronously(video.getId(), job.getId());
            video = videoRepository.findById(videoId).orElse(video);
            job = jobRepository.findById(job.getId()).orElse(job);
        } else {
            transcodingWorker.transcodeAsync(video.getId(), job.getId());
        }

        return Map.of("video", video, "job", job);
    }

    @Transactional
    public VideoAudioTrack addAudioTrack(
            String videoId,
            String languageCode,
            String languageLabel,
            Boolean isDefault,
            MultipartFile audioFile
    ) {
        LearningVideo video = videoRepository.findById(videoId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Video not found."));
        if (!"UPLOADED".equalsIgnoreCase(video.getSourceType())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Multi-language audio tracks can only be uploaded for CareerBridge videos.");
        }
        if (audioFile == null || audioFile.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Audio file is required.");
        }
        if (audioFile.getSize() > appProperties.getStorage().getMaxAudioTrackBytes()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Audio file exceeds maximum allowed size.");
        }

        String originalName = audioFile.getOriginalFilename() == null ? "audio.mp3" : audioFile.getOriginalFilename();
        String ext = extractExtension(originalName);
        if (!ALLOWED_AUDIO_EXTENSIONS.contains(ext)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Unsupported audio format '" + ext + "'. Allowed: MP3, AAC, M4A, WAV, OGG.");
        }
        String normalizedLang = normalizeLanguageCode(languageCode);
        String label = languageLabel != null && !languageLabel.isBlank() ? languageLabel.trim() : normalizedLang.toUpperCase(Locale.ROOT);

        ObjectStorageService.StoredObject stored = objectStorageService.storePrivateMultipartInFolder(
                VideoTranscodingWorker.AUDIO_TRACK_FOLDER,
                video.getId() + "-" + normalizedLang,
                audioFile,
                originalName,
                ext
        );

        boolean makeDefault = Boolean.TRUE.equals(isDefault);
        if (makeDefault) {
            List<VideoAudioTrack> existing = audioTrackRepository.findByVideoIdOrderByIsDefaultDescLanguageLabelAsc(videoId);
            for (VideoAudioTrack t : existing) {
                if (Boolean.TRUE.equals(t.getIsDefault())) {
                    t.setIsDefault(false);
                    audioTrackRepository.save(t);
                }
            }
            video.setDefaultAudioLanguage(normalizedLang);
            videoRepository.save(video);
        }

        VideoAudioTrack track = new VideoAudioTrack();
        track.setVideoId(videoId);
        track.setLanguageCode(normalizedLang);
        track.setLanguageLabel(label);
        track.setOriginalFilename(originalName);
        track.setStorageKey(stored.storageKey());
        track.setMimeType(audioFile.getContentType() != null ? audioFile.getContentType() : "audio/mpeg");
        track.setIsDefault(makeDefault);
        track.setIsProcessed(true);
        return audioTrackRepository.save(track);
    }

    @Transactional
    public VideoSubtitleTrack addSubtitleTrack(
            String videoId,
            String languageCode,
            String languageLabel,
            Boolean isDefault,
            MultipartFile subtitleFile,
            String rawTextContent
    ) {
        LearningVideo video = videoRepository.findById(videoId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Video not found."));

        String rawContent;
        String originalFilename = "subtitles.vtt";
        String sourceFormat = "VTT";

        if (subtitleFile != null && !subtitleFile.isEmpty()) {
            if (subtitleFile.getSize() > appProperties.getStorage().getMaxSubtitleBytes()) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Subtitle file exceeds maximum allowed size.");
            }
            originalFilename = subtitleFile.getOriginalFilename() == null ? "subtitles.vtt" : subtitleFile.getOriginalFilename();
            String ext = extractExtension(originalFilename);
            if (!ALLOWED_SUBTITLE_EXTENSIONS.contains(ext)) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Unsupported subtitle format '" + ext + "'. Allowed: SRT, VTT.");
            }
            sourceFormat = ".srt".equals(ext) ? "SRT" : "VTT";
            try {
                rawContent = new String(subtitleFile.getBytes(), StandardCharsets.UTF_8);
            } catch (IOException ex) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Unable to read subtitle file.");
            }
        } else if (rawTextContent != null && !rawTextContent.isBlank()) {
            rawContent = rawTextContent;
            sourceFormat = rawContent.trim().startsWith("WEBVTT") ? "VTT" : "SRT";
            originalFilename = "subtitles." + sourceFormat.toLowerCase(Locale.ROOT);
        } else {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Either subtitle file (.srt/.vtt) or subtitle content is required.");
        }

        String vttContent = "SRT".equals(sourceFormat) ? convertSrtToVtt(rawContent) : normalizeVtt(rawContent);
        String normalizedLang = normalizeLanguageCode(languageCode);
        String label = languageLabel != null && !languageLabel.isBlank() ? languageLabel.trim() : normalizedLang.toUpperCase(Locale.ROOT);

        ObjectStorageService.StoredObject storedRaw = objectStorageService.storePrivateBytesInFolder(
                VideoTranscodingWorker.SUBTITLE_TRACK_FOLDER,
                videoId + "-" + normalizedLang + "-src",
                rawContent.getBytes(StandardCharsets.UTF_8),
                originalFilename,
                "." + sourceFormat.toLowerCase(Locale.ROOT)
        );
        ObjectStorageService.StoredObject storedVtt = objectStorageService.storePrivateBytesInFolder(
                VideoTranscodingWorker.SUBTITLE_TRACK_FOLDER,
                videoId + "-" + normalizedLang + "-vtt",
                vttContent.getBytes(StandardCharsets.UTF_8),
                normalizedLang + ".vtt",
                ".vtt"
        );

        boolean makeDefault = Boolean.TRUE.equals(isDefault);
        if (makeDefault) {
            List<VideoSubtitleTrack> existing = subtitleTrackRepository.findByVideoIdOrderByIsDefaultDescLanguageLabelAsc(videoId);
            for (VideoSubtitleTrack t : existing) {
                if (Boolean.TRUE.equals(t.getIsDefault())) {
                    t.setIsDefault(false);
                    subtitleTrackRepository.save(t);
                }
            }
            video.setDefaultSubtitleLanguage(normalizedLang);
            videoRepository.save(video);
        }

        VideoSubtitleTrack track = new VideoSubtitleTrack();
        track.setVideoId(videoId);
        track.setLanguageCode(normalizedLang);
        track.setLanguageLabel(label);
        track.setSourceFormat(sourceFormat);
        track.setOriginalFilename(originalFilename);
        track.setStorageKey(storedRaw.storageKey());
        track.setVttStorageKey(storedVtt.storageKey());
        track.setVttContent(vttContent);
        track.setIsDefault(makeDefault);
        return subtitleTrackRepository.save(track);
    }

    public String convertSrtToVtt(String srtContent) {
        String normalized = srtContent.replace("\uFEFF", "").replace("\r\n", "\n").replace('\r', '\n');
        String[] lines = normalized.split("\n");
        StringBuilder out = new StringBuilder("WEBVTT\n\n");
        boolean previousWasBlank = true;
        for (int i = 0; i < lines.length; i++) {
            String line = lines[i].trim();
            if (line.isEmpty()) {
                if (!previousWasBlank) {
                    out.append("\n");
                    previousWasBlank = true;
                }
                continue;
            }
            // Skip numeric SRT cue index right before a timestamp line
            if (line.matches("^\\d+$") && i + 1 < lines.length && SRT_TIMESTAMP_PATTERN.matcher(lines[i + 1].trim()).matches()) {
                continue;
            }
            Matcher m = SRT_TIMESTAMP_PATTERN.matcher(line);
            if (m.matches()) {
                out.append(m.group(1)).append('.').append(m.group(2))
                        .append(" --> ")
                        .append(m.group(3)).append('.').append(m.group(4))
                        .append(m.group(5)).append("\n");
                previousWasBlank = false;
            } else {
                out.append(line).append("\n");
                previousWasBlank = false;
            }
        }
        return out.toString();
    }

    public String normalizeVtt(String vttContent) {
        String clean = vttContent.replace("\uFEFF", "").replace("\r\n", "\n").replace('\r', '\n').trim();
        if (!clean.startsWith("WEBVTT")) {
            return "WEBVTT\n\n" + clean + "\n";
        }
        return clean + "\n";
    }

    public List<Map<String, Object>> parseTranscriptCues(String vttContent) {
        List<Map<String, Object>> cues = new ArrayList<>();
        if (vttContent == null || vttContent.isBlank()) {
            return cues;
        }
        String[] lines = vttContent.replace("\r\n", "\n").replace('\r', '\n').split("\n");
        int idx = 1;
        int i = 0;
        while (i < lines.length) {
            String line = lines[i].trim();
            Matcher full = SRT_TIMESTAMP_PATTERN.matcher(line);
            Matcher shortM = VTT_SHORT_TIMESTAMP_PATTERN.matcher(line);
            if (full.matches() || shortM.matches()) {
                double startSec = full.matches()
                        ? parseTimestampToSeconds(full.group(1) + "." + full.group(2))
                        : parseTimestampToSeconds("00:" + shortM.group(1) + "." + shortM.group(2));
                double endSec = full.matches()
                        ? parseTimestampToSeconds(full.group(3) + "." + full.group(4))
                        : parseTimestampToSeconds("00:" + shortM.group(3) + "." + shortM.group(4));
                StringBuilder textBuilder = new StringBuilder();
                i++;
                while (i < lines.length && !lines[i].trim().isEmpty()) {
                    if (textBuilder.length() > 0) {
                        textBuilder.append(' ');
                    }
                    textBuilder.append(lines[i].trim().replaceAll("<[^>]+>", ""));
                    i++;
                }
                String cueText = textBuilder.toString().trim();
                if (!cueText.isEmpty()) {
                    Map<String, Object> cue = new LinkedHashMap<>();
                    cue.put("index", idx++);
                    cue.put("startSeconds", Math.floor(startSec));
                    cue.put("endSeconds", Math.ceil(endSec));
                    cue.put("timestampLabel", formatDurationLabel((int) Math.floor(startSec)));
                    cue.put("text", cueText);
                    cues.add(cue);
                }
            } else {
                i++;
            }
        }
        return cues;
    }

    public String rewriteM3u8WithSignedUrls(String playlistContent, String videoId, String relativePlaylistPath, String mediaToken) {
        String baseDir = "";
        int lastSlash = relativePlaylistPath.lastIndexOf('/');
        if (lastSlash >= 0) {
            baseDir = relativePlaylistPath.substring(0, lastSlash + 1);
        }
        String[] lines = playlistContent.replace("\r\n", "\n").split("\n");
        StringBuilder rewritten = new StringBuilder();
        for (String line : lines) {
            String trimmed = line.trim();
            if (trimmed.isEmpty()) {
                rewritten.append('\n');
                continue;
            }
            if (trimmed.startsWith("#")) {
                Matcher uriMatcher = URI_ATTR_PATTERN.matcher(trimmed);
                if (uriMatcher.find()) {
                    String origUri = uriMatcher.group(1);
                    String signed = buildSignedHlsMediaUrl(videoId, resolveRelative(baseDir, origUri), mediaToken);
                    rewritten.append(trimmed.replace("URI=\"" + origUri + "\"", "URI=\"" + signed + "\"")).append('\n');
                } else {
                    rewritten.append(line).append('\n');
                }
            } else {
                String targetPath = resolveRelative(baseDir, trimmed);
                rewritten.append(buildSignedHlsMediaUrl(videoId, targetPath, mediaToken)).append('\n');
            }
        }
        return rewritten.toString();
    }

    public List<String> parseQualities(LearningVideo video) {
        if (video.getAvailableQualitiesJson() == null || video.getAvailableQualitiesJson().isBlank()) {
            return List.of("auto");
        }
        try {
            return objectMapper.readValue(
                    video.getAvailableQualitiesJson(),
                    new TypeReference<List<String>>() {}
            );
        } catch (Exception ex) {
            return List.of("auto");
        }
    }

    public Path resolveHlsArtifactPath(String videoId, String relativePath) {
        String cleanRel = relativePath.replace('\\', '/').replaceAll("^/+", "");
        if (cleanRel.contains("..")) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid media path.");
        }
        return objectStorageService.resolvePrivateFilePath(VideoTranscodingWorker.HLS_VIDEO_FOLDER, videoId + "/" + cleanRel);
    }

    public byte[] readAudioTrackBytes(VideoAudioTrack track) {
        return objectStorageService.readPrivateBytesInFolder(VideoTranscodingWorker.AUDIO_TRACK_FOLDER, track.getStorageKey());
    }

    private String buildSignedHlsMediaUrl(String videoId, String relativePath, String token) {
        return "/api/learning/media/videos/" + videoId + "/hls/" + relativePath + "?token=" + token;
    }

    private String resolveRelative(String baseDir, String ref) {
        if (ref.startsWith("http://") || ref.startsWith("https://") || ref.startsWith("/")) {
            return ref;
        }
        String joined = (baseDir + ref).replace('\\', '/');
        while (joined.startsWith("/")) {
            joined = joined.substring(1);
        }
        return joined;
    }

    private boolean matchesMagicBytes(String ext, byte[] header, int len) {
        if (".webm".equals(ext)) {
            return len >= 4
                    && (header[0] & 0xFF) == 0x1A
                    && (header[1] & 0xFF) == 0x45
                    && (header[2] & 0xFF) == 0xDF
                    && (header[3] & 0xFF) == 0xA3;
        }
        // MP4 and QuickTime MOV contain box tag 'ftyp', 'moov', 'mdat', 'free', or 'wide' at bytes 4..7
        if (len >= 8) {
            String box = new String(header, 4, 4, StandardCharsets.US_ASCII);
            return Set.of("ftyp", "moov", "mdat", "free", "wide").contains(box);
        }
        return false;
    }

    private String extractExtension(String filename) {
        int idx = filename.lastIndexOf('.');
        return idx >= 0 ? filename.substring(idx).toLowerCase(Locale.ROOT) : "";
    }

    private String resolveVideoMime(String ext, String provided) {
        if (provided != null && provided.startsWith("video/")) {
            return provided;
        }
        return switch (ext) {
            case ".mov" -> "video/quicktime";
            case ".webm" -> "video/webm";
            default -> "video/mp4";
        };
    }

    private String normalizeLanguageCode(String code) {
        if (code == null || code.isBlank()) {
            return "en";
        }
        return code.trim().toLowerCase(Locale.ROOT).replaceAll("[^a-z0-9_-]", "");
    }

    private double parseTimestampToSeconds(String ts) {
        String[] parts = ts.split(":");
        double hours = Double.parseDouble(parts[0]);
        double minutes = Double.parseDouble(parts[1]);
        double seconds = Double.parseDouble(parts[2]);
        return hours * 3600.0 + minutes * 60.0 + seconds;
    }

    private String formatDurationLabel(int totalSeconds) {
        int mins = Math.max(0, totalSeconds) / 60;
        int secs = Math.max(0, totalSeconds) % 60;
        return String.format("%02d:%02d", mins, secs);
    }

    public void deleteVideoArtifacts(LearningVideo video) {
        if (video == null) {
            return;
        }
        String videoId = video.getId();
        String rawStorageKey = video.getStorageKey();
        List<String> audioKeys = audioTrackRepository.findByVideoIdOrderByIsDefaultDescLanguageLabelAsc(videoId).stream()
                .map(VideoAudioTrack::getStorageKey)
                .filter(k -> k != null && !k.isBlank())
                .toList();
        List<String> subtitleKeys = subtitleTrackRepository.findByVideoIdOrderByIsDefaultDescLanguageLabelAsc(videoId).stream()
                .map(VideoSubtitleTrack::getStorageKey)
                .filter(k -> k != null && !k.isBlank())
                .toList();

        Runnable cleanup = () -> {
            if (rawStorageKey != null && !rawStorageKey.isBlank()) {
                objectStorageService.deletePrivateInFolderIfExists(VideoTranscodingWorker.RAW_VIDEO_FOLDER, rawStorageKey);
            }
            if (videoId != null && !videoId.isBlank()) {
                objectStorageService.deletePrivateDirectoryInFolderIfExists(VideoTranscodingWorker.HLS_VIDEO_FOLDER, videoId);
            }
            for (String audioKey : audioKeys) {
                objectStorageService.deletePrivateInFolderIfExists(VideoTranscodingWorker.AUDIO_TRACK_FOLDER, audioKey);
            }
            for (String subKey : subtitleKeys) {
                objectStorageService.deletePrivateInFolderIfExists(VideoTranscodingWorker.SUBTITLE_TRACK_FOLDER, subKey);
            }
        };

        if (TransactionSynchronizationManager.isSynchronizationActive()) {
            TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                @Override
                public void afterCommit() {
                    cleanup.run();
                }
            });
        } else {
            cleanup.run();
        }
    }
}
