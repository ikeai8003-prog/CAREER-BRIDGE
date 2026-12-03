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

    public StoredObject storePrivateBytes(byte[] bytes, String originalName, String ext) {
        return storePrivateBytesInFolder("job-docs", "jobdoc", bytes, originalName, ext);
    }

    public StoredObject storePrivateBytesInFolder(String folderName, String prefix, byte[] bytes, String originalName, String ext) {
        String safeBase = originalName.replace(ext, "")
                .replaceAll("[^a-zA-Z0-9._-]", "_")
                .replaceAll("_{2,}", "_");
        if (safeBase.length() > 40) safeBase = safeBase.substring(0, 40);
        String storageKey = prefix + "_" + UUID.randomUUID().toString().replace("-", "") + "_" + safeBase + ext;

        Path privateRoot = resolvePrivateFolderRoot(folderName);
        try {
            Files.createDirectories(privateRoot);
            Path target = privateRoot.resolve(storageKey).normalize();
            if (!target.startsWith(privateRoot)) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "Invalid private storage key path.");
            }
            Files.write(target, bytes);
        } catch (IOException e) {
            throw new ApiException(HttpStatus.INTERNAL_SERVER_ERROR, "Failed to store private file securely.");
        }

        return new StoredObject(storageKey, "", "PRIVATE_LOCAL");
    }

    public byte[] readPrivateBytes(String storageKey) {
        return readPrivateBytesInFolder("job-docs", storageKey);
    }

    public byte[] readPrivateBytesInFolder(String folderName, String storageKey) {
        if (storageKey == null || storageKey.isBlank()) {
            throw new ApiException(HttpStatus.NOT_FOUND, "Stored file not found.");
        }
        Path privateRoot = resolvePrivateFolderRoot(folderName);
        Path filePath = privateRoot.resolve(storageKey).normalize();
        if (!filePath.startsWith(privateRoot) || !Files.exists(filePath)) {
            throw new ApiException(HttpStatus.NOT_FOUND, "Stored file could not be located.");
        }
        try {
            return Files.readAllBytes(filePath);
        } catch (IOException e) {
            throw new ApiException(HttpStatus.INTERNAL_SERVER_ERROR, "Unable to read stored file.");
        }
    }

    public void deletePrivateIfExists(String storageKey) {
        deletePrivateInFolderIfExists("job-docs", storageKey);
    }

    public void deletePrivateInFolderIfExists(String folderName, String storageKey) {
        if (storageKey == null || storageKey.isBlank()) return;
        Path privateRoot = resolvePrivateFolderRoot(folderName);
        Path filePath = privateRoot.resolve(storageKey).normalize();
        if (filePath.startsWith(privateRoot)) {
            try {
                Files.deleteIfExists(filePath);
            } catch (IOException ignored) {
            }
        }
    }

    private Path resolvePrivateFolderRoot(String folderName) {
        String configured = appProperties.getStorage().getPrivateDir();
        if (configured == null || configured.isBlank()) {
            configured = "./private-uploads";
        }
        String safeFolder = (folderName == null || folderName.isBlank()) ? "job-docs" : folderName.replaceAll("[^a-zA-Z0-9_-]", "");
        return Paths.get(configured).toAbsolutePath().normalize().resolve(safeFolder).normalize();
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

