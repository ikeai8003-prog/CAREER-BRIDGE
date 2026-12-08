package com.careerbridge.infrastructure;

import com.careerbridge.config.ApiException;
import com.careerbridge.config.AppProperties;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.io.InputStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.nio.file.StandardCopyOption;
import java.util.Comparator;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Stream;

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
            try (InputStream in = file.getInputStream()) {
                Files.copy(in, target, StandardCopyOption.REPLACE_EXISTING);
            }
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

    public StoredObject storePrivateMultipartInFolder(String folderName, String prefix, MultipartFile file, String originalName, String ext) {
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
            try (InputStream in = file.getInputStream()) {
                Files.copy(in, target, StandardCopyOption.REPLACE_EXISTING);
            }
        } catch (IOException e) {
            throw new ApiException(HttpStatus.INTERNAL_SERVER_ERROR, "Failed to store large media file securely.");
        }
        return new StoredObject(storageKey, "", "PRIVATE_LOCAL");
    }

    public Path resolvePrivateDirectory(String folderName) {
        Path root = resolvePrivateFolderRoot(folderName);
        try {
            Files.createDirectories(root);
        } catch (IOException e) {
            throw new ApiException(HttpStatus.INTERNAL_SERVER_ERROR, "Unable to initialize private storage folder.");
        }
        return root;
    }

    public Path resolvePrivateFilePath(String folderName, String relativeKey) {
        if (relativeKey == null || relativeKey.isBlank()) {
            throw new ApiException(HttpStatus.NOT_FOUND, "Stored file not found.");
        }
        Path privateRoot = resolvePrivateFolderRoot(folderName);
        Path target = privateRoot.resolve(relativeKey).normalize();
        if (!target.startsWith(privateRoot) || !Files.exists(target) || Files.isDirectory(target)) {
            throw new ApiException(HttpStatus.NOT_FOUND, "Stored media resource could not be located.");
        }
        return target;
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

    public void deletePrivateDirectoryInFolderIfExists(String folderName, String relativeDir) {
        if (relativeDir == null || relativeDir.isBlank()) return;
        Path privateRoot = resolvePrivateFolderRoot(folderName);
        Path dirPath = privateRoot.resolve(relativeDir).normalize();
        if (!dirPath.startsWith(privateRoot) || dirPath.equals(privateRoot) || !Files.exists(dirPath)) {
            return;
        }
        try (Stream<Path> walk = Files.walk(dirPath)) {
            walk.sorted(Comparator.reverseOrder()).forEach(path -> {
                try {
                    Files.deleteIfExists(path);
                } catch (IOException ignored) {
                }
            });
        } catch (IOException ignored) {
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

