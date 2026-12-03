package com.careerbridge.jobs;

import com.careerbridge.common.JsonUtils;
import com.careerbridge.config.ApiException;
import com.careerbridge.config.AppProperties;
import com.careerbridge.infrastructure.ObjectStorageService;
import com.careerbridge.security.AuthenticatedUser;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.Collection;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.util.zip.ZipEntry;
import java.util.zip.ZipInputStream;

@Service
public class JobContentAndDocumentService {

    private static final Set<String> ALLOWED_EXTENSIONS = Set.of(".pdf", ".doc", ".docx");
    private static final Set<String> ALLOWED_MIME_TYPES = Set.of(
            "application/pdf",
            "application/msword",
            "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
    );

    private static final Pattern DANGEROUS_BLOCK_PATTERN = Pattern.compile(
            "(?is)<(script|style|iframe|object|embed|svg|math|form|applet|noscript|template)[^>]*>.*?</\\1>"
    );
    private static final Pattern HTML_COMMENT_PATTERN = Pattern.compile("(?is)<!--.*?-->");
    private static final Pattern ANY_TAG_PATTERN = Pattern.compile("(?is)<(/?)([a-zA-Z0-9]+)(?:\\s[^>]*)?>");
    private static final Set<String> ALLOWED_HTML_TAGS = Set.of(
            "p", "br", "strong", "b", "em", "i", "ul", "ol", "li", "h2", "h3"
    );

    private final JobDocumentRepository jobDocumentRepository;
    private final ObjectStorageService objectStorageService;
    private final AppProperties appProperties;
    private final JsonUtils jsonUtils;

    public JobContentAndDocumentService(
            JobDocumentRepository jobDocumentRepository,
            ObjectStorageService objectStorageService,
            AppProperties appProperties,
            JsonUtils jsonUtils
    ) {
        this.jobDocumentRepository = jobDocumentRepository;
        this.objectStorageService = objectStorageService;
        this.appProperties = appProperties;
        this.jsonUtils = jsonUtils;
    }

    /**
     * Strict allowlist XSS sanitizer for rich job descriptions.
     * Preserves structural formatting tags (p, br, strong/b, em/i, ul, ol, li, h2, h3) with zero attributes.
     */
    public String sanitizeRichDescription(String raw) {
        if (raw == null) return "";
        String cleaned = HTML_COMMENT_PATTERN.matcher(raw).replaceAll("");
        cleaned = DANGEROUS_BLOCK_PATTERN.matcher(cleaned).replaceAll("");
        // Strip self-closing dangerous tags or stray event URLs
        cleaned = cleaned.replaceAll("(?i)javascript\\s*:", "").replaceAll("(?i)vbscript\\s*:", "");

        Matcher matcher = ANY_TAG_PATTERN.matcher(cleaned);
        StringBuffer out = new StringBuffer();
        while (matcher.find()) {
            boolean isClosing = "/".equals(matcher.group(1));
            String tag = matcher.group(2).toLowerCase(Locale.ROOT);
            if ("h1".equals(tag)) tag = "h2";
            else if ("h4".equals(tag) || "h5".equals(tag) || "h6".equals(tag)) tag = "h3";
            else if ("div".equals(tag)) tag = "p";

            String replacement = "";
            if (ALLOWED_HTML_TAGS.contains(tag)) {
                if ("br".equals(tag)) {
                    replacement = isClosing ? "" : "<br />";
                } else {
                    replacement = isClosing ? "</" + tag + ">" : "<" + tag + ">";
                }
            }
            matcher.appendReplacement(out, Matcher.quoteReplacement(replacement));
        }
        matcher.appendTail(out);
        return out.toString().trim();
    }

    public String stripHtmlToPlainText(String html) {
        if (html == null) return "";
        return html
                .replaceAll("(?i)<(br|/p|/li|/h2|/h3|/div)\\s*/?>", "\n")
                .replaceAll("<[^>]+>", "")
                .replace("&amp;", "&")
                .replace("&lt;", "<")
                .replace("&gt;", ">")
                .replace("&quot;", "\"")
                .replace("&#39;", "'")
                .replaceAll("\\n{3,}", "\n\n")
                .trim();
    }

    /**
     * Parses either a JSON list, comma/newline string, or array body value into clean bullet points.
     */
    public List<String> parseBulletList(Object rawValue, String splitRegex) {
        if (rawValue == null) return List.of();
        List<String> items = new ArrayList<>();
        if (rawValue instanceof Collection<?> col) {
            for (Object entry : col) {
                if (entry != null) {
                    String s = stripHtmlToPlainText(entry.toString()).trim();
                    if (!s.isEmpty()) items.add(s);
                }
            }
        } else {
            String rawStr = rawValue.toString().trim();
            if (rawStr.isEmpty()) return List.of();
            if (rawStr.startsWith("[")) {
                for (String s : jsonUtils.parseStringList(rawStr)) {
                    String trimmed = s == null ? "" : stripHtmlToPlainText(s).trim();
                    if (!trimmed.isEmpty()) items.add(trimmed);
                }
            } else {
                String pattern = splitRegex != null ? splitRegex : "\\r?\\n";
                for (String part : rawStr.split(pattern)) {
                    String trimmed = part.replaceFirst("^[•\\-*]\\s*", "").trim();
                    if (!trimmed.isEmpty()) items.add(trimmed);
                }
            }
        }
        return items.stream().distinct().toList();
    }

    public Instant parseDeadline(Object raw) {
        if (raw == null) return null;
        String s = raw.toString().trim();
        if (s.isEmpty()) return null;
        try {
            if (s.length() == 10 && s.matches("\\d{4}-\\d{2}-\\d{2}")) {
                return LocalDate.parse(s).atTime(23, 59, 59).toInstant(ZoneOffset.UTC);
            }
            return Instant.parse(s);
        } catch (Exception e) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Invalid application deadline date format.");
        }
    }

    /**
     * Populates both legacy and structured fields cleanly on create or update without losing data.
     */
    public void applyJobPayload(Job job, Map<String, Object> body, boolean isUpdate) {
        if (!isUpdate || body.containsKey("description")) {
            String rawDesc = body.get("description") != null ? body.get("description").toString() : "";
            String sanitized = sanitizeRichDescription(rawDesc);
            String plain = stripHtmlToPlainText(sanitized);
            if (plain.length() < 10) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "Job description must contain at least 10 characters of text.");
            }
            job.setDescription(sanitized);
            job.setDescriptionFormat(rawDesc.contains("<") ? "HTML" : "PLAIN");
        }

        if (!isUpdate || body.containsKey("department")) {
            job.setDepartment(str(body.get("department")));
        }
        if (body.containsKey("jobRole") && str(body.get("jobRole")) != null) {
            job.setJobRole(str(body.get("jobRole")));
        }

        // Responsibilities: list -> stored as JSON + plain bullet lines for legacy compatibility
        if (body.containsKey("responsibilitiesList") || body.containsKey("responsibilities")) {
            Object source = body.containsKey("responsibilitiesList") ? body.get("responsibilitiesList") : body.get("responsibilities");
            List<String> list = parseBulletList(source, "\\r?\\n");
            job.setResponsibilitiesListJson(jsonUtils.toJson(list));
            String fallbackText = !list.isEmpty() ? String.join("\n", list) : str(body.get("responsibilities"));
            job.setResponsibilities(fallbackText);
        }

        // Required Skills: list or comma-separated string -> stored in both JSON list and comma string
        if (body.containsKey("requiredSkillsList") || body.containsKey("requiredSkills")) {
            Object source = body.containsKey("requiredSkillsList") ? body.get("requiredSkillsList") : body.get("requiredSkills");
            List<String> skills = parseBulletList(source, "[,\\r\\n]+");
            if (!isUpdate && skills.isEmpty()) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "At least one required skill is required.");
            }
            if (!skills.isEmpty()) {
                job.setRequiredSkillsListJson(jsonUtils.toJson(skills));
                job.setRequiredSkills(String.join(", ", skills));
            }
        }

        // Educational Qualifications / Requirements
        if (body.containsKey("qualificationsList") || body.containsKey("educationalQualifications") || body.containsKey("requirements")) {
            Object source = body.containsKey("qualificationsList")
                    ? body.get("qualificationsList")
                    : (body.containsKey("educationalQualifications") ? body.get("educationalQualifications") : body.get("requirements"));
            List<String> quals = parseBulletList(source, "\\r?\\n");
            job.setQualificationsListJson(jsonUtils.toJson(quals));
            String reqStr = body.containsKey("requirements") && str(body.get("requirements")) != null
                    ? str(body.get("requirements"))
                    : (!quals.isEmpty() ? String.join("\n", quals) : null);
            job.setRequirements(reqStr);
        }

        // Benefits list
        if (body.containsKey("benefitsList") || body.containsKey("benefits")) {
            Object source = body.containsKey("benefitsList") ? body.get("benefitsList") : body.get("benefits");
            List<String> benefits = parseBulletList(source, "\\r?\\n");
            job.setBenefitsListJson(jsonUtils.toJson(benefits));
        }

        if (!isUpdate || body.containsKey("requiredExperience")) {
            job.setRequiredExperience(str(body.get("requiredExperience")));
        }
        if (body.containsKey("minExperienceYears") && body.get("minExperienceYears") instanceof Number n) {
            job.setMinExperienceYears(Math.max(0, n.intValue()));
        }
        if (!isUpdate || body.containsKey("workingHours")) {
            job.setWorkingHours(str(body.get("workingHours")));
        }
        if (!isUpdate || body.containsKey("flexibleWorkingHours") || body.containsKey("flexibleHours")) {
            Object val = body.containsKey("flexibleWorkingHours") ? body.get("flexibleWorkingHours") : body.get("flexibleHours");
            if (val != null) job.setFlexibleWorkingHours(Boolean.TRUE.equals(val) || "true".equalsIgnoreCase(val.toString()));
        }
        if (!isUpdate || body.containsKey("partTimeAvailable")) {
            Object val = body.get("partTimeAvailable");
            if (val != null) job.setPartTimeAvailable(Boolean.TRUE.equals(val) || "true".equalsIgnoreCase(val.toString()));
        }
        if (!isUpdate || body.containsKey("isReturnship")) {
            Object val = body.get("isReturnship");
            job.setIsReturnship(val == null || Boolean.TRUE.equals(val) || "true".equalsIgnoreCase(val.toString()));
        }
        if (!isUpdate || body.containsKey("careerBreakFriendly")) {
            Object val = body.get("careerBreakFriendly");
            job.setCareerBreakFriendly(val == null || Boolean.TRUE.equals(val) || "true".equalsIgnoreCase(val.toString()));
        }
        if (!isUpdate || body.containsKey("maternityReturnerFriendly")) {
            Object val = body.get("maternityReturnerFriendly");
            if (val != null) job.setMaternityReturnerFriendly(Boolean.TRUE.equals(val) || "true".equalsIgnoreCase(val.toString()));
        }
        if (!isUpdate || body.containsKey("trainingAndRejoiningSupport")) {
            job.setTrainingAndRejoiningSupport(str(body.get("trainingAndRejoiningSupport")));
        }
        if (body.containsKey("applicationDeadline")) {
            job.setApplicationDeadline(parseDeadline(body.get("applicationDeadline")));
        }
        if (body.containsKey("numberOfOpenings") && body.get("numberOfOpenings") instanceof Number n) {
            job.setNumberOfOpenings(Math.max(1, n.intValue()));
        }
    }

    @Transactional
    public JobDocument uploadJobDocument(MultipartFile file, AuthenticatedUser uploader, String optionalJobId, Job existingJobIfLinked) {
        if (file == null || file.isEmpty()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "No file uploaded. Please select a PDF, DOC, or DOCX document.");
        }

        long maxBytes = appProperties.getStorage().getMaxJobDocumentBytes();
        if (maxBytes <= 0) maxBytes = 10L * 1024L * 1024L;
        if (file.getSize() > maxBytes) {
            long maxMb = Math.max(1L, maxBytes / (1024L * 1024L));
            throw new ApiException(HttpStatus.BAD_REQUEST, "File exceeds maximum allowed size of " + maxMb + " MB.");
        }

        String originalName = file.getOriginalFilename() == null ? "job-description.pdf" : file.getOriginalFilename().trim();
        // Sanitize original display filename (strip paths like C:\fakepath\)
        originalName = originalName.replaceAll("^.*[/\\\\]", "");
        if (originalName.isBlank()) originalName = "job-description.pdf";

        String ext = extractExtension(originalName);
        if (!ALLOWED_EXTENSIONS.contains(ext)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Unsupported file format. Only PDF (.pdf), Word (.doc), and Word (.docx) files are allowed.");
        }

        String contentType = file.getContentType() != null ? file.getContentType().toLowerCase(Locale.ROOT).trim() : "";
        if (!contentType.isEmpty() && !ALLOWED_MIME_TYPES.contains(contentType) && !"application/octet-stream".equals(contentType)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Unsupported file MIME type (" + contentType + "). Upload a valid PDF, DOC, or DOCX file.");
        }

        byte[] bytes;
        try {
            bytes = file.getBytes();
        } catch (IOException e) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Could not read uploaded document.");
        }

        verifyMagicBytes(ext, bytes);

        String resolvedMime = switch (ext) {
            case ".pdf" -> "application/pdf";
            case ".doc" -> "application/msword";
            case ".docx" -> "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
            default -> "application/octet-stream";
        };

        // If attaching directly to an existing job, remove old doc first
        if (optionalJobId != null && existingJobIfLinked != null) {
            deleteDocumentsForJob(optionalJobId);
        }

        ObjectStorageService.StoredObject stored = objectStorageService.storePrivateBytes(bytes, originalName, ext);

        JobDocument doc = new JobDocument();
        doc.setJobId(optionalJobId);
        doc.setRecruiterId(uploader.getId());
        doc.setOriginalFilename(originalName);
        doc.setMimeType(resolvedMime);
        doc.setFileSize((long) bytes.length);
        doc.setStorageKey(stored.storageKey());
        return jobDocumentRepository.save(doc);
    }

    @Transactional
    public void linkDocumentToJob(Job job, AuthenticatedUser actor, Object documentIdObj, Object removeFlagObj) {
        boolean removeDoc = Boolean.TRUE.equals(removeFlagObj) || (removeFlagObj != null && "true".equalsIgnoreCase(removeFlagObj.toString()));
        String requestedDocId = documentIdObj != null ? documentIdObj.toString().trim() : "";

        if (removeDoc && requestedDocId.isEmpty()) {
            deleteDocumentsForJob(job.getId());
            return;
        }

        if (requestedDocId.isEmpty()) {
            return;
        }

        JobDocument doc = jobDocumentRepository.findById(requestedDocId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Uploaded job description document was not found."));
        boolean isAdmin = "ADMIN".equalsIgnoreCase(actor.getRole());
        if (!isAdmin && !actor.getId().equals(doc.getRecruiterId())) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Not authorized to attach another recruiter's document.");
        }

        // Remove any previous document linked to this job (excluding the new one)
        List<JobDocument> existing = jobDocumentRepository.findByJobIdOrderByCreatedAtDesc(job.getId());
        for (JobDocument old : existing) {
            if (!old.getId().equals(doc.getId())) {
                objectStorageService.deletePrivateIfExists(old.getStorageKey());
                jobDocumentRepository.delete(old);
            }
        }

        doc.setJobId(job.getId());
        jobDocumentRepository.save(doc);
    }

    @Transactional
    public void deleteDocumentById(String documentId, AuthenticatedUser actor) {
        JobDocument doc = jobDocumentRepository.findById(documentId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Document not found."));
        boolean isAdmin = "ADMIN".equalsIgnoreCase(actor.getRole());
        if (!isAdmin && !actor.getId().equals(doc.getRecruiterId())) {
            throw new ApiException(HttpStatus.FORBIDDEN, "You are not authorized to delete this document.");
        }
        objectStorageService.deletePrivateIfExists(doc.getStorageKey());
        jobDocumentRepository.delete(doc);
    }

    @Transactional
    public void deleteDocumentsForJob(String jobId) {
        if (jobId == null || jobId.isBlank()) return;
        List<JobDocument> docs = jobDocumentRepository.findByJobIdOrderByCreatedAtDesc(jobId);
        for (JobDocument doc : docs) {
            objectStorageService.deletePrivateIfExists(doc.getStorageKey());
            jobDocumentRepository.delete(doc);
        }
    }

    public ResponseEntity<byte[]> streamDocumentForOwner(String documentId, AuthenticatedUser actor, boolean inline) {
        JobDocument doc = jobDocumentRepository.findById(documentId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Document not found."));
        boolean isAdmin = "ADMIN".equalsIgnoreCase(actor.getRole());
        if (!isAdmin && !actor.getId().equals(doc.getRecruiterId())) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Access denied to another recruiter's job document.");
        }
        return buildDocumentResponse(doc, inline);
    }

    public ResponseEntity<byte[]> streamDocumentForJob(Job job, AuthenticatedUser viewer, boolean inline) {
        boolean isOwnerOrAdmin = "ADMIN".equalsIgnoreCase(viewer.getRole())
                || viewer.getId().equals(job.getEmployerId());
        if (!isOwnerOrAdmin && !"ACTIVE".equalsIgnoreCase(job.getStatus())) {
            throw new ApiException(HttpStatus.FORBIDDEN, "This job description document is not publicly available.");
        }
        JobDocument doc = jobDocumentRepository.findFirstByJobIdOrderByCreatedAtDesc(job.getId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "No document uploaded for this job."));
        return buildDocumentResponse(doc, inline);
    }

    private ResponseEntity<byte[]> buildDocumentResponse(JobDocument doc, boolean inline) {
        byte[] data = objectStorageService.readPrivateBytes(doc.getStorageKey());
        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.parseMediaType(doc.getMimeType()));
        headers.setContentLength(data.length);
        // Safe inline only for PDF; force download for Word docs
        boolean useInline = inline && "application/pdf".equalsIgnoreCase(doc.getMimeType());
        ContentDisposition disposition = (useInline ? ContentDisposition.inline() : ContentDisposition.attachment())
                .filename(doc.getOriginalFilename(), StandardCharsets.UTF_8)
                .build();
        headers.setContentDisposition(disposition);
        headers.add("X-Content-Type-Options", "nosniff");
        headers.add("Cache-Control", "private, no-store");
        return new ResponseEntity<>(data, headers, HttpStatus.OK);
    }

    public Map<String, Object> toDocumentMetadata(JobDocument doc) {
        if (doc == null) return null;
        Map<String, Object> meta = new LinkedHashMap<>();
        meta.put("id", doc.getId());
        meta.put("jobId", doc.getJobId());
        meta.put("originalFilename", doc.getOriginalFilename());
        meta.put("mimeType", doc.getMimeType());
        meta.put("fileSize", doc.getFileSize());
        meta.put("createdAt", doc.getCreatedAt());
        return meta;
    }

    public Map<String, JobDocument> getDocumentsByJobIds(Collection<String> jobIds) {
        Map<String, JobDocument> map = new LinkedHashMap<>();
        if (jobIds == null || jobIds.isEmpty()) return map;
        for (JobDocument doc : jobDocumentRepository.findByJobIdIn(jobIds)) {
            map.putIfAbsent(doc.getJobId(), doc);
        }
        return map;
    }

    public Map<String, Object> enrichJobMap(Job job, JobDocument doc) {
        Map<String, Object> map = new LinkedHashMap<>();
        map.put("id", job.getId());
        map.put("employerId", job.getEmployerId());
        map.put("companyId", job.getCompanyId());
        map.put("jobRole", job.getJobRole());
        map.put("title", job.getTitle());
        map.put("companyName", job.getCompanyName());
        map.put("companyLogo", job.getCompanyLogo());
        map.put("department", job.getDepartment());
        map.put("description", sanitizeRichDescription(job.getDescription()));
        map.put("descriptionFormat", job.getDescriptionFormat() != null ? job.getDescriptionFormat() : "PLAIN");
        map.put("responsibilities", job.getResponsibilities());
        List<String> respList = parseBulletList(job.getResponsibilitiesListJson() != null ? job.getResponsibilitiesListJson() : job.getResponsibilities(), "\\r?\\n");
        map.put("responsibilitiesList", respList);
        map.put("requirements", job.getRequirements());
        map.put("requiredSkills", job.getRequiredSkills());
        List<String> skillList = parseBulletList(job.getRequiredSkillsListJson() != null ? job.getRequiredSkillsListJson() : job.getRequiredSkills(), "[,\\r\\n]+");
        map.put("requiredSkillsList", skillList);
        List<String> qualList = parseBulletList(job.getQualificationsListJson() != null ? job.getQualificationsListJson() : job.getRequirements(), "\\r?\\n");
        map.put("qualificationsList", qualList);
        List<String> benefitsList = parseBulletList(job.getBenefitsListJson(), "\\r?\\n");
        map.put("benefitsList", benefitsList);
        map.put("location", job.getLocation());
        map.put("workMode", job.getWorkMode());
        map.put("employmentType", job.getEmploymentType());
        map.put("isReturnship", Boolean.TRUE.equals(job.getIsReturnship()));
        map.put("minExperienceYears", job.getMinExperienceYears());
        map.put("requiredExperience", job.getRequiredExperience());
        map.put("workingHours", job.getWorkingHours());
        map.put("flexibleWorkingHours", Boolean.TRUE.equals(job.getFlexibleWorkingHours()));
        map.put("partTimeAvailable", Boolean.TRUE.equals(job.getPartTimeAvailable()));
        map.put("careerBreakFriendly", job.getCareerBreakFriendly() == null || Boolean.TRUE.equals(job.getCareerBreakFriendly()));
        map.put("maternityReturnerFriendly", Boolean.TRUE.equals(job.getMaternityReturnerFriendly()));
        map.put("trainingAndRejoiningSupport", job.getTrainingAndRejoiningSupport());
        map.put("numberOfOpenings", job.getNumberOfOpenings() != null ? job.getNumberOfOpenings() : 1);
        map.put("salaryRange", job.getSalaryRange());
        map.put("applicationDeadline", job.getApplicationDeadline());
        map.put("status", job.getStatus());
        map.put("adminRemarks", job.getAdminRemarks());
        map.put("createdAt", job.getCreatedAt());
        map.put("updatedAt", job.getUpdatedAt());
        map.put("document", toDocumentMetadata(doc));
        return map;
    }

    private void verifyMagicBytes(String ext, byte[] bytes) {
        if (bytes == null || bytes.length < 4) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Uploaded file appears empty or corrupted.");
        }
        switch (ext) {
            case ".pdf" -> {
                if (!(bytes[0] == '%' && bytes[1] == 'P' && bytes[2] == 'D' && bytes[3] == 'F')) {
                    throw new ApiException(HttpStatus.BAD_REQUEST, "Invalid PDF file signature. Upload a genuine PDF document.");
                }
            }
            case ".doc" -> {
                if (bytes.length < 8
                        || (bytes[0] & 0xFF) != 0xD0 || (bytes[1] & 0xFF) != 0xCF
                        || (bytes[2] & 0xFF) != 0x11 || (bytes[3] & 0xFF) != 0xE0
                        || (bytes[4] & 0xFF) != 0xA1 || (bytes[5] & 0xFF) != 0xB1
                        || (bytes[6] & 0xFF) != 0x1A || (bytes[7] & 0xFF) != 0xE1) {
                    throw new ApiException(HttpStatus.BAD_REQUEST, "Invalid Microsoft Word (.doc) file signature.");
                }
            }
            case ".docx" -> {
                if (!((bytes[0] & 0xFF) == 0x50 && (bytes[1] & 0xFF) == 0x4B
                        && (bytes[2] & 0xFF) == 0x03 && (bytes[3] & 0xFF) == 0x04)) {
                    throw new ApiException(HttpStatus.BAD_REQUEST, "Invalid Microsoft Word (.docx) archive signature.");
                }
                boolean hasWordEntry = false;
                try (ZipInputStream zis = new ZipInputStream(new ByteArrayInputStream(bytes))) {
                    ZipEntry entry;
                    while ((entry = zis.getNextEntry()) != null) {
                        String name = entry.getName();
                        if ("[Content_Types].xml".equals(name) || name.startsWith("word/")) {
                            hasWordEntry = true;
                            break;
                        }
                    }
                } catch (IOException e) {
                    throw new ApiException(HttpStatus.BAD_REQUEST, "Corrupted .docx file structure.");
                }
                if (!hasWordEntry) {
                    throw new ApiException(HttpStatus.BAD_REQUEST, "File is not a valid Word (.docx) document.");
                }
            }
            default -> throw new ApiException(HttpStatus.BAD_REQUEST, "Unsupported file format.");
        }
    }

    private String extractExtension(String filename) {
        int idx = filename.lastIndexOf('.');
        if (idx < 0 || idx == filename.length() - 1) return "";
        return filename.substring(idx).toLowerCase(Locale.ROOT);
    }

    private String str(Object o) {
        if (o == null) return null;
        String s = o.toString().trim();
        return s.isEmpty() ? null : s;
    }
}

