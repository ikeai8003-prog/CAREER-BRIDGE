package com.careerbridge.infrastructure;

import com.careerbridge.config.ApiException;
import com.careerbridge.config.AppProperties;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.util.Map;
import java.util.UUID;

/**
 * Storage abstraction supporting LOCAL filesystem persistence and S3-compatible
 * metadata references cleanly without storing binary blobs inside MySQL.
 */
@Service
public class ObjectStorageService {

    private final AppProperties appProperties;

    public ObjectStorageService(AppProperties appProperties) {
        this.appProperties = appProperties;
    }

    public StoredObject store(MultipartFile file, String originalName, String ext) {
        String safeBase = originalName.replace(ext, "")
                .replaceAll("[^a-zA-Z0-9._-]", "_")
                .replaceAll("_{2,}", "_");
        if (safeBase.length() > 40) safeBase = safeBase.substring(0, 40);
        String storageKey = safeBase + "_" + UUID.randomUUID().toString().substring(0, 8) + ext;

        Path uploadRoot = Paths.get(appProperties.getStorage().getUploadDir()).toAbsolutePath().normalize();
        try {
            Files.createDirectories(uploadRoot);
            Path target = uploadRoot.resolve(storageKey).normalize();
            if (!target.startsWith(uploadRoot)) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "Invalid storage key path.");
            }
            file.transferTo(target.toFile());
        } catch (IOException e) {
            throw new ApiException(HttpStatus.INTERNAL_SERVER_ERROR, "Failed to store file on disk.");
        }

        String mode = appProperties.getStorage().getMode() == null
                ? "LOCAL" : appProperties.getStorage().getMode().toUpperCase();
        String endpoint = appProperties.getStorage().getS3Endpoint();
        String bucket = appProperties.getStorage().getS3Bucket();
        String publicUrl = ("S3".equals(mode) && endpoint != null && !endpoint.isBlank())
                ? endpoint.replaceAll("/+$", "") + "/" + bucket + "/" + storageKey
                : "/uploads/" + storageKey;

        return new StoredObject(storageKey, publicUrl, mode);
    }

    public void deleteLocalIfExists(String storageKey) {
        Path uploadRoot = Paths.get(appProperties.getStorage().getUploadDir()).toAbsolutePath().normalize();
        Path filePath = uploadRoot.resolve(storageKey).normalize();
        if (filePath.startsWith(uploadRoot)) {
            try {
                Files.deleteIfExists(filePath);
            } catch (IOException ignored) {
            }
        }
    }

    public Map<String, Object> configSummary() {
        return Map.of(
                "mode", appProperties.getStorage().getMode(),
                "bucket", appProperties.getStorage().getS3Bucket(),
                "s3Configured", appProperties.getStorage().getS3Endpoint() != null
                        && !appProperties.getStorage().getS3Endpoint().isBlank()
        );
    }

    public record StoredObject(String storageKey, String publicUrl, String provider) {}
}

