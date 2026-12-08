package com.careerbridge.learning;

import com.careerbridge.config.AppProperties;
import com.careerbridge.infrastructure.ObjectStorageService;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Service;

import java.io.BufferedReader;
import java.io.IOException;
import java.io.InputStreamReader;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Instant;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.TimeUnit;

@Service
public class VideoTranscodingWorker {

    private static final Logger log = LoggerFactory.getLogger(VideoTranscodingWorker.class);

    public static final String RAW_VIDEO_FOLDER = "learning-videos-raw";
    public static final String HLS_VIDEO_FOLDER = "learning-videos-hls";
    public static final String AUDIO_TRACK_FOLDER = "learning-audio-tracks";
    public static final String SUBTITLE_TRACK_FOLDER = "learning-subtitles";

    private final AppProperties appProperties;
    private final ObjectStorageService objectStorageService;
    private final LearningVideoRepository videoRepository;
    private final LearningLessonRepository lessonRepository;
    private final VideoProcessingJobRepository jobRepository;
    private final ObjectMapper objectMapper;

    public VideoTranscodingWorker(
            AppProperties appProperties,
            ObjectStorageService objectStorageService,
            LearningVideoRepository videoRepository,
            LearningLessonRepository lessonRepository,
            VideoProcessingJobRepository jobRepository,
            ObjectMapper objectMapper
    ) {
        this.appProperties = appProperties;
        this.objectStorageService = objectStorageService;
        this.videoRepository = videoRepository;
        this.lessonRepository = lessonRepository;
        this.jobRepository = jobRepository;
        this.objectMapper = objectMapper;
    }

    @Async
    public void transcodeAsync(String videoId, String jobId) {
        transcodeSynchronously(videoId, jobId);
    }

    public void transcodeSynchronously(String videoId, String jobId) {
        LearningVideo video = videoRepository.findById(videoId).orElse(null);
        VideoProcessingJob job = jobRepository.findById(jobId).orElse(null);
        if (video == null || job == null) {
            return;
        }

        job.setStatus("RUNNING");
        job.setStartedAt(Instant.now());
        job.setAttempts((job.getAttempts() == null ? 0 : job.getAttempts()) + 1);
        job.setProgressPercent(10);
        job.setErrorMessage(null);
        jobRepository.save(job);

        video.setProcessingStatus("PROCESSING");
        video.setProcessingError(null);
        videoRepository.save(video);

        try {
            if (video.getStorageKey() == null || video.getStorageKey().isBlank()) {
                throw new IllegalStateException("Raw uploaded video file is missing from private storage.");
            }
            Path rawFile = objectStorageService.resolvePrivateFilePath(RAW_VIDEO_FOLDER, video.getStorageKey());
            if (!Files.exists(rawFile)) {
                throw new IllegalStateException("Raw video file not found at storage key: " + video.getStorageKey());
            }

            ProbeMetadata probe = probeMedia(rawFile);
            if (probe.durationSeconds > 0) {
                video.setDurationSeconds(probe.durationSeconds);
                lessonRepository.findById(video.getLessonId()).ifPresent(lesson -> {
                    lesson.setDurationSeconds(probe.durationSeconds);
                    lessonRepository.save(lesson);
                });
            }
            if (probe.codecInfo != null && !probe.codecInfo.isBlank()) {
                video.setCodecInfo(probe.codecInfo);
            }

            job.setProgressPercent(30);
            jobRepository.save(job);

            Path hlsRoot = objectStorageService.resolvePrivateDirectory(HLS_VIDEO_FOLDER).resolve(video.getId());
            Files.createDirectories(hlsRoot);

            // Generate thumbnail first
            Path thumbFile = hlsRoot.resolve("thumb.jpg");
            generateThumbnail(rawFile, thumbFile, probe.durationSeconds);
            if (Files.exists(thumbFile)) {
                video.setThumbnailKey(video.getId() + "/thumb.jpg");
            }

            List<RenditionSpec> ladder = selectLadder(probe.height);
            List<String> availableQualities = new ArrayList<>();
            StringBuilder masterPlaylist = new StringBuilder("#EXTM3U\n#EXT-X-VERSION:3\n");

            int stepIndex = 0;
            for (RenditionSpec spec : ladder) {
                Path variantDir = hlsRoot.resolve(spec.label);
                Files.createDirectories(variantDir);
                Path variantPlaylist = variantDir.resolve("index.m3u8");
                String segmentPattern = variantDir.resolve("seg_%03d.ts").toString();

                List<String> cmd = new ArrayList<>();
                cmd.add(appProperties.getVideo().getFfmpegPath());
                cmd.add("-y");
                cmd.add("-i");
                cmd.add(rawFile.toAbsolutePath().toString());
                cmd.add("-vf");
                cmd.add("scale=-2:" + spec.height);
                cmd.add("-c:v");
                cmd.add("libx264");
                cmd.add("-preset");
                cmd.add("veryfast");
                cmd.add("-b:v");
                cmd.add(spec.videoBitrate);
                if (probe.hasAudio) {
                    cmd.add("-c:a");
                    cmd.add("aac");
                    cmd.add("-b:a");
                    cmd.add(spec.audioBitrate);
                } else {
                    cmd.add("-an");
                }
                cmd.add("-hls_time");
                cmd.add("6");
                cmd.add("-hls_playlist_type");
                cmd.add("vod");
                cmd.add("-hls_segment_filename");
                cmd.add(segmentPattern);
                cmd.add(variantPlaylist.toAbsolutePath().toString());

                job.setCommandSummary(String.join(" ", cmd));
                ProcessResult result = runProcess(cmd, 600);
                if (result.exitCode != 0) {
                    throw new IllegalStateException("FFmpeg transcoding failed for " + spec.label + ": " + result.outputTail);
                }

                availableQualities.add(spec.label);
                masterPlaylist.append("#EXT-X-STREAM-INF:BANDWIDTH=")
                        .append(spec.bandwidthBps)
                        .append(",RESOLUTION=")
                        .append(spec.estimatedWidth)
                        .append("x")
                        .append(spec.height)
                        .append("\n")
                        .append(spec.label)
                        .append("/index.m3u8\n");

                stepIndex++;
                job.setProgressPercent(Math.min(95, 30 + (stepIndex * 60 / ladder.size())));
                jobRepository.save(job);
            }

            Path masterFile = hlsRoot.resolve("master.m3u8");
            Files.writeString(masterFile, masterPlaylist.toString(), StandardCharsets.UTF_8);

            video.setHlsMasterKey(video.getId() + "/master.m3u8");
            video.setAvailableQualitiesJson(objectMapper.writeValueAsString(availableQualities));
            video.setProcessingStatus("READY");
            video.setProcessingError(null);
            videoRepository.save(video);

            job.setStatus("COMPLETED");
            job.setProgressPercent(100);
            job.setCompletedAt(Instant.now());
            jobRepository.save(job);
        } catch (Exception ex) {
            log.warn("HLS transcoding failed for video {}: {}", videoId, ex.getMessage());
            String message = ex.getMessage() == null || ex.getMessage().isBlank()
                    ? "FFmpeg transcoding failed unexpectedly."
                    : ex.getMessage();
            video.setProcessingStatus("FAILED");
            video.setProcessingError(message);
            videoRepository.save(video);

            job.setStatus("FAILED");
            job.setErrorMessage(message);
            job.setCompletedAt(Instant.now());
            jobRepository.save(job);
        }
    }

    public ProbeMetadata probeMedia(Path mediaFile) {
        List<String> cmd = List.of(
                appProperties.getVideo().getFfprobePath(),
                "-v", "error",
                "-show_entries", "format=duration,format_name:stream=codec_type,codec_name,width,height",
                "-of", "json",
                mediaFile.toAbsolutePath().toString()
        );
        try {
            ProcessResult res = runProcess(cmd, 30);
            if (res.exitCode != 0 || res.fullOutput.isBlank()) {
                return new ProbeMetadata(0, 720, true, null);
            }
            JsonNode root = objectMapper.readTree(res.fullOutput);
            int duration = 0;
            JsonNode fmt = root.path("format");
            if (fmt.has("duration")) {
                double d = fmt.path("duration").asDouble(0.0);
                duration = (int) Math.round(d);
            }
            String videoCodec = null;
            String audioCodec = null;
            int height = 720;
            boolean hasAudio = false;
            JsonNode streams = root.path("streams");
            if (streams.isArray()) {
                for (JsonNode s : streams) {
                    String type = s.path("codec_type").asText("");
                    if ("video".equals(type) && videoCodec == null) {
                        videoCodec = s.path("codec_name").asText(null);
                        int h = s.path("height").asInt(0);
                        if (h > 0) {
                            height = h;
                        }
                    } else if ("audio".equals(type)) {
                        hasAudio = true;
                        if (audioCodec == null) {
                            audioCodec = s.path("codec_name").asText(null);
                        }
                    }
                }
            }
            Map<String, Object> codecMap = new LinkedHashMap<>();
            codecMap.put("format", fmt.path("format_name").asText(""));
            codecMap.put("videoCodec", videoCodec == null ? "unknown" : videoCodec);
            codecMap.put("audioCodec", audioCodec == null ? "none" : audioCodec);
            codecMap.put("sourceHeight", height);
            return new ProbeMetadata(duration, height, hasAudio, objectMapper.writeValueAsString(codecMap));
        } catch (Exception ex) {
            throw new IllegalStateException(
                    "FFmpeg/ffprobe binary could not be executed (" + ex.getMessage()
                            + "). Install FFmpeg and set FFMPEG_PATH / FFPROBE_PATH, then click Retry Processing.",
                    ex
            );
        }
    }

    private void generateThumbnail(Path rawFile, Path thumbFile, int durationSeconds) {
        String seekAt = durationSeconds > 3 ? "00:00:02.000" : "00:00:00.000";
        List<String> cmd = List.of(
                appProperties.getVideo().getFfmpegPath(),
                "-y",
                "-ss", seekAt,
                "-i", rawFile.toAbsolutePath().toString(),
                "-vframes", "1",
                "-vf", "scale=640:-2",
                thumbFile.toAbsolutePath().toString()
        );
        try {
            runProcess(cmd, 60);
        } catch (Exception ignored) {
            // Thumbnail generation failure should not block HLS if transcoding works
        }
    }

    private List<RenditionSpec> selectLadder(int sourceHeight) {
        List<RenditionSpec> specs = new ArrayList<>();
        specs.add(new RenditionSpec("360p", 360, 640, "800k", "96k", 900000));
        if (sourceHeight >= 420) {
            specs.add(new RenditionSpec("480p", 480, 854, "1400k", "128k", 1600000));
        }
        if (sourceHeight >= 660) {
            specs.add(new RenditionSpec("720p", 720, 1280, "2800k", "128k", 3000000));
        }
        if (sourceHeight >= 960) {
            specs.add(new RenditionSpec("1080p", 1080, 1920, "5000k", "192k", 5300000));
        }
        return specs;
    }

    private ProcessResult runProcess(List<String> command, long timeoutSeconds) throws IOException, InterruptedException {
        ProcessBuilder pb = new ProcessBuilder(command);
        pb.redirectErrorStream(true);
        Process process = pb.start();
        StringBuilder sb = new StringBuilder();
        try (BufferedReader reader = new BufferedReader(new InputStreamReader(process.getInputStream(), StandardCharsets.UTF_8))) {
            String line;
            while ((line = reader.readLine()) != null) {
                sb.append(line).append('\n');
            }
        }
        boolean finished = process.waitFor(timeoutSeconds, TimeUnit.SECONDS);
        if (!finished) {
            process.destroyForcibly();
            return new ProcessResult(-1, sb.toString(), "Process timed out after " + timeoutSeconds + "s");
        }
        String output = sb.toString();
        String tail = output.length() > 400 ? output.substring(output.length() - 400) : output;
        return new ProcessResult(process.exitValue(), output, tail);
    }

    private record RenditionSpec(String label, int height, int estimatedWidth, String videoBitrate, String audioBitrate, int bandwidthBps) {}
    public record ProbeMetadata(int durationSeconds, int height, boolean hasAudio, String codecInfo) {}
    private record ProcessResult(int exitCode, String fullOutput, String outputTail) {}
}
