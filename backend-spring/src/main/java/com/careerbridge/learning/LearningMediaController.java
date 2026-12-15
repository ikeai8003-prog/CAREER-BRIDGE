package com.careerbridge.learning;

import com.careerbridge.security.JwtService;
import io.jsonwebtoken.Claims;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.util.AntPathMatcher;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.web.servlet.HandlerMapping;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;

@RestController
@RequestMapping("/api/learning/media")
public class LearningMediaController {

    private final JwtService jwtService;
    private final LearningVideoRepository videoRepository;
    private final VideoAudioTrackRepository audioTrackRepository;
    private final VideoSubtitleTrackRepository subtitleTrackRepository;
    private final VideoProcessingService videoProcessingService;
    private final AntPathMatcher pathMatcher = new AntPathMatcher();

    public LearningMediaController(
            JwtService jwtService,
            LearningVideoRepository videoRepository,
            VideoAudioTrackRepository audioTrackRepository,
            VideoSubtitleTrackRepository subtitleTrackRepository,
            VideoProcessingService videoProcessingService
    ) {
        this.jwtService = jwtService;
        this.videoRepository = videoRepository;
        this.audioTrackRepository = audioTrackRepository;
        this.subtitleTrackRepository = subtitleTrackRepository;
        this.videoProcessingService = videoProcessingService;
    }

    @GetMapping("/videos/{videoId}/hls/**")
    public ResponseEntity<byte[]> streamHlsArtifact(
            @PathVariable String videoId,
            @RequestParam(name = "token", required = false) String token,
            HttpServletRequest request
    ) {
        verifyToken(token, videoId);
        LearningVideo video = videoRepository.findById(videoId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Video not found."));
        if (!"UPLOADED".equalsIgnoreCase(video.getSourceType())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "HLS streaming is only supported for CareerBridge-uploaded videos.");
        }

        String fullPath = (String) request.getAttribute(HandlerMapping.PATH_WITHIN_HANDLER_MAPPING_ATTRIBUTE);
        String bestMatch = (String) request.getAttribute(HandlerMapping.BEST_MATCHING_PATTERN_ATTRIBUTE);
        String relativePath = pathMatcher.extractPathWithinPattern(bestMatch, fullPath);
        if (relativePath == null || relativePath.isBlank()) {
            relativePath = "master.m3u8";
        }

        Path file = videoProcessingService.resolveHlsArtifactPath(videoId, relativePath);
        if (!Files.exists(file) || !Files.isRegularFile(file)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Requested HLS media segment not found.");
        }

        try {
            if (relativePath.toLowerCase().endsWith(".m3u8")) {
                String playlist = Files.readString(file, StandardCharsets.UTF_8);
                String rewritten = videoProcessingService.rewriteM3u8WithSignedUrls(playlist, videoId, relativePath, token);
                return ResponseEntity.ok()
                        .cacheControl(CacheControl.noStore())
                        .header(HttpHeaders.CONTENT_DISPOSITION, "inline")
                        .header("X-Content-Type-Options", "nosniff")
                        .contentType(MediaType.parseMediaType("application/vnd.apple.mpegurl"))
                        .body(rewritten.getBytes(StandardCharsets.UTF_8));
            }

            byte[] bytes = Files.readAllBytes(file);
            MediaType mediaType = relativePath.toLowerCase().endsWith(".aac")
                    ? MediaType.parseMediaType("audio/aac")
                    : (relativePath.toLowerCase().endsWith(".vtt")
                    ? MediaType.parseMediaType("text/vtt; charset=UTF-8")
                    : MediaType.parseMediaType("video/mp2t"));
            return ResponseEntity.ok()
                    .cacheControl(CacheControl.noStore())
                    .header(HttpHeaders.CONTENT_DISPOSITION, "inline")
                    .header("X-Content-Type-Options", "nosniff")
                    .contentType(mediaType)
                    .body(bytes);
        } catch (IOException ex) {
            throw new ResponseStatusException(HttpStatus.INTERNAL_SERVER_ERROR, "Unable to read HLS stream content.");
        }
    }

    @GetMapping("/videos/{videoId}/thumbnail")
    public ResponseEntity<byte[]> streamThumbnail(
            @PathVariable String videoId,
            @RequestParam(name = "token", required = false) String token
    ) {
        verifyToken(token, videoId);
        Path thumb = videoProcessingService.resolveHlsArtifactPath(videoId, "thumb.jpg");
        if (!Files.exists(thumb)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Video thumbnail not found.");
        }
        try {
            byte[] bytes = Files.readAllBytes(thumb);
            return ResponseEntity.ok()
                    .cacheControl(CacheControl.noStore())
                    .header(HttpHeaders.CONTENT_DISPOSITION, "inline")
                    .contentType(MediaType.IMAGE_JPEG)
                    .body(bytes);
        } catch (IOException ex) {
            throw new ResponseStatusException(HttpStatus.INTERNAL_SERVER_ERROR, "Unable to read thumbnail.");
        }
    }

    @GetMapping("/videos/{videoId}/audio/{trackId}")
    public ResponseEntity<byte[]> streamAudioTrack(
            @PathVariable String videoId,
            @PathVariable String trackId,
            @RequestParam(name = "token", required = false) String token
    ) {
        verifyToken(token, videoId);
        VideoAudioTrack track = audioTrackRepository.findById(trackId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Audio track not found."));
        if (!videoId.equals(track.getVideoId())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Audio track does not belong to requested video.");
        }
        byte[] bytes = videoProcessingService.readAudioTrackBytes(track);
        MediaType mime = track.getMimeType() != null && !track.getMimeType().isBlank()
                ? MediaType.parseMediaType(track.getMimeType())
                : MediaType.parseMediaType("audio/mpeg");
        return ResponseEntity.ok()
                .cacheControl(CacheControl.noStore())
                .header(HttpHeaders.CONTENT_DISPOSITION, "inline")
                .header("X-Content-Type-Options", "nosniff")
                .contentType(mime)
                .body(bytes);
    }

    @GetMapping("/videos/{videoId}/subtitles/{trackId}")
    public ResponseEntity<byte[]> streamSubtitleTrack(
            @PathVariable String videoId,
            @PathVariable String trackId,
            @RequestParam(name = "token", required = false) String token
    ) {
        verifyToken(token, videoId);
        VideoSubtitleTrack track = subtitleTrackRepository.findById(trackId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Subtitle track not found."));
        if (!videoId.equals(track.getVideoId())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Subtitle track does not belong to requested video.");
        }
        String content = track.getVttContent() == null ? "WEBVTT\n\n" : track.getVttContent();
        return ResponseEntity.ok()
                .cacheControl(CacheControl.noStore())
                .header(HttpHeaders.CONTENT_DISPOSITION, "inline")
                .header("X-Content-Type-Options", "nosniff")
                .contentType(MediaType.parseMediaType("text/vtt; charset=UTF-8"))
                .body(content.getBytes(StandardCharsets.UTF_8));
    }

    private void verifyToken(String token, String videoId) {
        if (token == null || token.isBlank()) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Signed media playback token is required.");
        }
        try {
            Claims claims = jwtService.parseMediaPlaybackToken(token);
            String tokenVideoId = claims.get("vid", String.class);
            if (!videoId.equals(tokenVideoId)) {
                throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Media playback token is not valid for this video.");
            }
        } catch (ResponseStatusException ex) {
            throw ex;
        } catch (Exception ex) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Invalid or expired media playback token.");
        }
    }
}
