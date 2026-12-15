package com.careerbridge.resumes;

import com.careerbridge.ai.CareerAiReportRepository;
import com.careerbridge.config.ApiException;
import com.careerbridge.infrastructure.DomainEventPublisher;
import com.careerbridge.infrastructure.ObjectStorageService;
import com.careerbridge.security.AuthenticatedUser;
import com.careerbridge.security.SecurityUtils;
import org.springframework.http.HttpStatus;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;

@RestController
public class UploadsController {

    private static final Set<String> ALLOWED_EXTENSIONS = Set.of(
            ".pdf", ".doc", ".docx", ".txt", ".jpg", ".jpeg", ".png", ".webp", ".svg"
    );
    private static final Set<String> RESUME_EXTENSIONS = Set.of(".pdf", ".doc", ".docx", ".txt");

    private final ObjectStorageService objectStorageService;
    private final DomainEventPublisher domainEventPublisher;
    private final ResumeDocumentRepository resumeDocumentRepository;
    private final CareerAiReportRepository careerAiReportRepository;

    public UploadsController(
            ObjectStorageService objectStorageService,
            DomainEventPublisher domainEventPublisher,
            ResumeDocumentRepository resumeDocumentRepository,
            CareerAiReportRepository careerAiReportRepository
    ) {
        this.objectStorageService = objectStorageService;
        this.domainEventPublisher = domainEventPublisher;
        this.resumeDocumentRepository = resumeDocumentRepository;
        this.careerAiReportRepository = careerAiReportRepository;
    }

    @PostMapping({"/api/uploads", "/api/uploads/{bucket}"})
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    public Map<String, Object> uploadFile(
            @PathVariable(value = "bucket", required = false) String bucket,
            @RequestParam("file") MultipartFile file,
            @RequestParam(value = "category", required = false) String category
    ) {
        AuthenticatedUser current = SecurityUtils.requireCurrentUser();
        if (file == null || file.isEmpty()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "No file uploaded. Please select a PDF, DOC, DOCX, or image file.");
        }

        String originalName = file.getOriginalFilename() == null ? "document.pdf" : file.getOriginalFilename();
        String ext = extractExtension(originalName);
        if (!ALLOWED_EXTENSIONS.contains(ext)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Invalid file type. Allowed: PDF, DOC, DOCX, TXT, JPG, PNG, WEBP, SVG.");
        }

        ObjectStorageService.StoredObject stored = objectStorageService.store(file, originalName, ext);
        String uniqueName = stored.storageKey();
        String publicUrl = stored.publicUrl();
        String mimeType = file.getContentType() != null ? file.getContentType() : "application/octet-stream";

        boolean isResumeBucket = "resumes".equalsIgnoreCase(bucket) || "resume".equalsIgnoreCase(bucket)
                || "resume".equalsIgnoreCase(category);
        boolean treatAsResume = bucket != null ? isResumeBucket : (isResumeBucket || RESUME_EXTENSIONS.contains(ext));

        ResumeDocument doc = null;
        if (treatAsResume) {
            resumeDocumentRepository.findByUserIdOrderByCreatedAtDesc(current.getId()).forEach(existing -> {
                if (Boolean.TRUE.equals(existing.getIsPrimary())) {
                    existing.setIsPrimary(false);
                    resumeDocumentRepository.save(existing);
                }
            });

            doc = new ResumeDocument();
            doc.setUserId(current.getId());
            doc.setFileName(originalName);
            doc.setStorageKey(uniqueName);
            doc.setPublicUrl(publicUrl);
            doc.setStorageProvider(stored.provider());
            doc.setMimeType(mimeType);
            doc.setFileSize(file.getSize());
            doc.setParsingStatus("PENDING");
            doc.setIsPrimary(true);
            doc = resumeDocumentRepository.save(doc);

            domainEventPublisher.publish(
                    "careerbridge.resume.uploaded",
                    current.getId(),
                    "RESUME_UPLOADED",
                    Map.of("resumeId", doc.getId(), "fileName", originalName, "storageKey", uniqueName)
            );
        }

        Map<String, Object> response = new LinkedHashMap<>();
        response.put("message", "File uploaded successfully");
        response.put("url", publicUrl);
        response.put("publicUrl", publicUrl);
        response.put("path", uniqueName);
        response.put("fileName", uniqueName);
        response.put("originalName", originalName);
        response.put("size", file.getSize());
        response.put("mimetype", mimeType);
        if (doc != null) {
            response.put("document", doc);
        }
        return response;
    }

    @GetMapping("/api/resumes/my")
    public Map<String, Object> listMyResumes() {
        AuthenticatedUser current = SecurityUtils.requireCurrentUser();
        List<ResumeDocument> docs = resumeDocumentRepository.findByUserIdOrderByCreatedAtDesc(current.getId());
        return Map.of("resumes", docs);
    }

    @DeleteMapping("/api/resumes/{id}")
    @Transactional
    public Map<String, Object> deleteResume(@PathVariable String id) {
        AuthenticatedUser current = SecurityUtils.requireCurrentUser();
        ResumeDocument doc = resumeDocumentRepository.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Resume document not found."));
        if (!current.getId().equals(doc.getUserId()) && !"ADMIN".equalsIgnoreCase(current.getRole())) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Not authorized.");
        }
        String storageKey = doc.getStorageKey();
        careerAiReportRepository.deleteByResumeDocumentId(doc.getId());
        careerAiReportRepository.flush();
        resumeDocumentRepository.delete(doc);
        resumeDocumentRepository.flush();
        if (TransactionSynchronizationManager.isSynchronizationActive()) {
            TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                @Override
                public void afterCommit() {
                    objectStorageService.deleteLocalIfExists(storageKey);
                }
            });
        } else {
            objectStorageService.deleteLocalIfExists(storageKey);
        }
        return Map.of("message", "Resume deleted.");
    }

    private String extractExtension(String filename) {
        int idx = filename.lastIndexOf('.');
        return idx < 0 ? "" : filename.substring(idx).toLowerCase();
    }
}
