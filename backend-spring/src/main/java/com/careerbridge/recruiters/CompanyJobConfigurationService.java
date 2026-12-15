package com.careerbridge.recruiters;

import com.careerbridge.companies.Company;
import com.careerbridge.companies.CompanyRepository;
import com.careerbridge.config.ApiException;
import com.careerbridge.config.AppProperties;
import com.careerbridge.jobs.Job;
import com.careerbridge.profiles.ProfileRevision;
import com.careerbridge.profiles.ProfileRevisionRepository;
import com.careerbridge.security.AuthenticatedUser;
import com.careerbridge.users.User;
import com.careerbridge.users.UserRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;
import org.w3c.dom.Document;
import org.w3c.dom.Element;
import org.w3c.dom.Node;
import org.w3c.dom.NodeList;

import javax.xml.XMLConstants;
import javax.xml.parsers.DocumentBuilder;
import javax.xml.parsers.DocumentBuilderFactory;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Collection;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.util.zip.InflaterInputStream;
import java.util.zip.ZipEntry;
import java.util.zip.ZipInputStream;

@Service
public class CompanyJobConfigurationService {

    public static final String TYPE_JOB_ROLE = "JOB_ROLE";
    public static final String TYPE_JOB_TITLE = "JOB_TITLE";

    private static final Set<String> ALLOWED_CONFIG_EXTENSIONS = Set.of(".pdf", ".doc", ".docx", ".xls", ".xlsx");
    private static final Set<String> IGNORED_HEADERS = Set.of(
            "job role", "job roles", "role", "roles", "role name",
            "job title", "job titles", "title", "titles", "title name",
            "position", "positions", "designation", "designations",
            "department", "s.no", "sno", "sr no", "sr. no", "id", "status", "active"
    );

    private static final Pattern PDF_STREAM_PATTERN = Pattern.compile("stream\\r?\\n([\\s\\S]*?)\\r?\\nendstream");
    private static final Pattern PDF_TEXT_PAREN_PATTERN = Pattern.compile("\\(([^()\\\\]*(?:\\\\.[^()\\\\]*)*)\\)");

    private final CompanyRepository companyRepository;
    private final CompanyJobConfigRepository configRepository;
    private final ProfileRevisionRepository revisionRepository;
    private final UserRepository userRepository;
    private final AppProperties appProperties;

    public CompanyJobConfigurationService(
            CompanyRepository companyRepository,
            CompanyJobConfigRepository configRepository,
            ProfileRevisionRepository revisionRepository,
            UserRepository userRepository,
            AppProperties appProperties
    ) {
        this.companyRepository = companyRepository;
        this.configRepository = configRepository;
        this.revisionRepository = revisionRepository;
        this.userRepository = userRepository;
        this.appProperties = appProperties;
    }

    public boolean isJobEligibleForCandidates(Job job, Company company, User employer, Instant now) {
        if (job == null) return false;
        String status = job.getStatus() != null ? job.getStatus().trim().toUpperCase(Locale.ROOT) : "";
        if (!"ACTIVE".equals(status)) {
            return false;
        }
        if (job.getApplicationDeadline() != null && job.getApplicationDeadline().isBefore(now)) {
            return false;
        }
        if (company != null && !isCompanyProfileApproved(company)) {
            return false;
        }
        if (employer != null && !"ACTIVE".equalsIgnoreCase(employer.getStatus())) {
            return false;
        }
        return true;
    }

    public List<Job> filterEligibleJobsForCandidates(List<Job> jobs, Instant now) {
        if (jobs == null || jobs.isEmpty()) return List.of();

        Map<String, Company> companyById = new LinkedHashMap<>();
        Map<String, Company> companyByOwnerId = new LinkedHashMap<>();
        for (Company c : companyRepository.findAll()) {
            if (c.getId() != null) companyById.put(c.getId(), c);
            if (c.getOwnerUserId() != null) companyByOwnerId.put(c.getOwnerUserId(), c);
        }

        List<String> employerIds = jobs.stream()
                .map(Job::getEmployerId)
                .filter(id -> id != null && !id.isBlank())
                .distinct()
                .toList();
        Map<String, User> employerById = new LinkedHashMap<>();
        if (!employerIds.isEmpty()) {
            for (User u : userRepository.findAllById(employerIds)) {
                employerById.put(u.getId(), u);
            }
        }

        List<Job> eligible = new ArrayList<>();
        for (Job job : jobs) {
            Company company = null;
            if (job.getCompanyId() != null && !job.getCompanyId().isBlank()) {
                company = companyById.get(job.getCompanyId());
            }
            if (company == null && job.getEmployerId() != null) {
                company = companyByOwnerId.get(job.getEmployerId());
            }
            User employer = job.getEmployerId() != null ? employerById.get(job.getEmployerId()) : null;
            if (isJobEligibleForCandidates(job, company, employer, now)) {
                eligible.add(job);
            }
        }
        return eligible;
    }

    public Company findRecruiterCompany(String userId) {
        return companyRepository.findByOwnerUserId(userId).orElse(null);
    }

    public boolean isCompanyProfileApproved(Company company) {
        if (company == null) return false;
        String name = company.getName() != null ? company.getName().trim() : "";
        if (name.isEmpty()) return false;
        if ("Partner Organization".equalsIgnoreCase(name)
                && (company.getIndustry() == null || company.getIndustry().isBlank())) {
            return false;
        }
        String ver = company.getVerificationStatus() != null
                ? company.getVerificationStatus().trim().toUpperCase(Locale.ROOT)
                : "PENDING";
        if ("REJECTED".equals(ver) || "SUSPENDED".equals(ver)) {
            return false;
        }
        if ("VERIFIED".equals(ver) || "APPROVED".equals(ver)) {
            return true;
        }
        // Check whether at least one profile revision has been approved by Admin
        return revisionRepository.findByOrganizationTypeAndOrganizationIdOrderByRevisionNumberDesc("COMPANY", company.getId())
                .stream()
                .anyMatch(r -> "APPROVED".equalsIgnoreCase(r.getStatus()));
    }

    public Company requireApprovedCompanyForJobPosting(AuthenticatedUser user) {
        Company company = findRecruiterCompany(user.getId());
        if (!isCompanyProfileApproved(company)) {
            throw new ApiException(
                    HttpStatus.FORBIDDEN,
                    "No approved company profile found. Please complete your Company Profile in Settings and submit it for Admin approval before posting a job."
            );
        }
        return company;
    }

    public Map<String, Object> getConfigurationOverview(AuthenticatedUser user, String filterType, boolean activeOnly) {
        Company company = findRecruiterCompany(user.getId());
        boolean approved = isCompanyProfileApproved(company);

        List<CompanyJobConfig> roles = List.of();
        List<CompanyJobConfig> titles = List.of();
        if (company != null) {
            if (filterType == null || TYPE_JOB_ROLE.equalsIgnoreCase(filterType)) {
                roles = activeOnly
                        ? configRepository.findByCompanyIdAndConfigTypeAndIsActiveTrueOrderByNameAsc(company.getId(), TYPE_JOB_ROLE)
                        : configRepository.findByCompanyIdAndConfigTypeOrderByNameAsc(company.getId(), TYPE_JOB_ROLE);
            }
            if (filterType == null || TYPE_JOB_TITLE.equalsIgnoreCase(filterType)) {
                titles = activeOnly
                        ? configRepository.findByCompanyIdAndConfigTypeAndIsActiveTrueOrderByNameAsc(company.getId(), TYPE_JOB_TITLE)
                        : configRepository.findByCompanyIdAndConfigTypeOrderByNameAsc(company.getId(), TYPE_JOB_TITLE);
            }
        }

        List<CompanyJobConfig> activeRoles = company == null ? List.of()
                : configRepository.findByCompanyIdAndConfigTypeAndIsActiveTrueOrderByNameAsc(company.getId(), TYPE_JOB_ROLE);
        List<CompanyJobConfig> activeTitles = company == null ? List.of()
                : configRepository.findByCompanyIdAndConfigTypeAndIsActiveTrueOrderByNameAsc(company.getId(), TYPE_JOB_TITLE);

        Map<String, Object> companySummary = new LinkedHashMap<>();
        if (company != null) {
            companySummary.put("id", company.getId());
            companySummary.put("name", company.getName());
            companySummary.put("verificationStatus", company.getVerificationStatus());
            companySummary.put("profileApprovalStatus", company.getProfileApprovalStatus());
        }

        Map<String, Object> out = new LinkedHashMap<>();
        out.put("company", company != null ? companySummary : null);
        out.put("companyId", company != null ? company.getId() : null);
        out.put("companyName", company != null ? company.getName() : null);
        out.put("hasApprovedCompany", approved);
        out.put("approvalRequiredMessage", approved ? null
                : "Your company profile has not been approved yet. Please complete your Company Profile in Settings and submit it for Admin approval before posting jobs.");
        out.put("roles", roles.stream().map(this::toDto).toList());
        out.put("titles", titles.stream().map(this::toDto).toList());
        out.put("activeRolesCount", activeRoles.size());
        out.put("activeTitlesCount", activeTitles.size());
        return out;
    }

    @Transactional
    public CompanyJobConfig createManualOption(AuthenticatedUser user, String rawType, String rawName) {
        Company company = requireCompanyPresent(user);
        String type = normalizeConfigType(rawType);
        String cleanName = normalizeEntryName(rawName);
        if (cleanName.length() < 2) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Configuration value must be at least 2 characters.");
        }
        String norm = cleanName.toLowerCase(Locale.ROOT);
        configRepository.findByCompanyIdAndConfigTypeAndNormalizedName(company.getId(), type, norm)
                .ifPresent(existing -> {
                    throw new ApiException(HttpStatus.CONFLICT, "'" + existing.getName() + "' already exists in this configuration.");
                });

        CompanyJobConfig cfg = new CompanyJobConfig();
        cfg.setCompanyId(company.getId());
        cfg.setConfigType(type);
        cfg.setName(cleanName);
        cfg.setIsActive(true);
        cfg.setSource("MANUAL");
        cfg.setCreatedByUserId(user.getId());
        return configRepository.save(cfg);
    }

    @Transactional
    public Map<String, Object> bulkConfirmSave(
            AuthenticatedUser user,
            String rawType,
            List<String> names,
            String sourceDocumentName
    ) {
        Company company = requireCompanyPresent(user);
        String type = normalizeConfigType(rawType);
        if (names == null || names.isEmpty()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Please select at least one item to save.");
        }

        List<CompanyJobConfig> saved = new ArrayList<>();
        int skippedDuplicates = 0;

        for (String raw : names) {
            String clean = normalizeEntryName(raw);
            if (clean.length() < 2) continue;
            String norm = clean.toLowerCase(Locale.ROOT);
            var existingOpt = configRepository.findByCompanyIdAndConfigTypeAndNormalizedName(company.getId(), type, norm);
            if (existingOpt.isPresent()) {
                CompanyJobConfig existing = existingOpt.get();
                if (!Boolean.TRUE.equals(existing.getIsActive())) {
                    existing.setIsActive(true);
                    saved.add(configRepository.save(existing));
                } else {
                    skippedDuplicates++;
                }
                continue;
            }
            CompanyJobConfig cfg = new CompanyJobConfig();
            cfg.setCompanyId(company.getId());
            cfg.setConfigType(type);
            cfg.setName(clean);
            cfg.setIsActive(true);
            cfg.setSource(sourceDocumentName != null && !sourceDocumentName.isBlank() ? "DOCUMENT_UPLOAD" : "MANUAL");
            cfg.setSourceDocumentName(sourceDocumentName);
            cfg.setCreatedByUserId(user.getId());
            saved.add(configRepository.save(cfg));
        }

        return Map.of(
                "message", "Saved " + saved.size() + " configuration option" + (saved.size() == 1 ? "" : "s") + ".",
                "savedCount", saved.size(),
                "skippedDuplicates", skippedDuplicates,
                "items", saved.stream().map(this::toDto).toList()
        );
    }

    @Transactional
    public CompanyJobConfig updateConfig(AuthenticatedUser user, String configId, String rawName, Boolean active) {
        Company company = requireCompanyPresent(user);
        CompanyJobConfig cfg = configRepository.findById(configId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Configuration entry not found."));
        if (!company.getId().equals(cfg.getCompanyId()) && !"ADMIN".equalsIgnoreCase(user.getRole())) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Not authorized to modify another company's job configuration.");
        }

        if (rawName != null) {
            String clean = normalizeEntryName(rawName);
            if (clean.length() < 2) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "Name must be at least 2 characters.");
            }
            String norm = clean.toLowerCase(Locale.ROOT);
            configRepository.findByCompanyIdAndConfigTypeAndNormalizedName(cfg.getCompanyId(), cfg.getConfigType(), norm)
                    .ifPresent(other -> {
                        if (!other.getId().equals(cfg.getId())) {
                            throw new ApiException(HttpStatus.CONFLICT, "'" + other.getName() + "' already exists.");
                        }
                    });
            cfg.setName(clean);
        }
        if (active != null) {
            cfg.setIsActive(active);
        }
        return configRepository.save(cfg);
    }

    @Transactional
    public void deleteConfig(AuthenticatedUser user, String configId) {
        Company company = requireCompanyPresent(user);
        CompanyJobConfig cfg = configRepository.findById(configId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Configuration entry not found."));
        if (!company.getId().equals(cfg.getCompanyId()) && !"ADMIN".equalsIgnoreCase(user.getRole())) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Not authorized to delete another company's job configuration.");
        }
        configRepository.delete(cfg);
    }

    /**
     * Validates an uploaded configuration document (.pdf, .doc, .docx, .xls, .xlsx) and extracts
     * clean candidate Job Role or Job Title entries for recruiter review prior to saving.
     */
    public Map<String, Object> extractFromDocument(AuthenticatedUser user, String rawType, MultipartFile file) {
        Company company = requireCompanyPresent(user);
        String type = normalizeConfigType(rawType);

        if (file == null || file.isEmpty()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Please upload a PDF, Word (.doc/.docx), or Excel (.xls/.xlsx) document.");
        }
        long maxBytes = appProperties.getStorage().getMaxJobDocumentBytes();
        if (maxBytes <= 0) maxBytes = 10L * 1024L * 1024L;
        if (file.getSize() > maxBytes) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Configuration document exceeds maximum allowed size.");
        }

        String originalName = file.getOriginalFilename() == null ? "config.pdf" : file.getOriginalFilename().trim();
        originalName = originalName.replaceAll("^.*[/\\\\]", "");
        String ext = extractExtension(originalName);
        if (!ALLOWED_CONFIG_EXTENSIONS.contains(ext)) {
            throw new ApiException(HttpStatus.BAD_REQUEST,
                    "Unsupported file type. Allowed formats: PDF (.pdf), Word (.doc, .docx), Excel (.xls, .xlsx).");
        }

        byte[] bytes;
        try {
            bytes = file.getBytes();
        } catch (IOException e) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Could not read uploaded configuration file.");
        }

        verifyConfigFileSignature(ext, bytes);
        List<String> rawLines = switch (ext) {
            case ".xlsx" -> extractLinesFromXlsx(bytes);
            case ".docx" -> extractLinesFromDocx(bytes);
            case ".pdf" -> extractLinesFromPdf(bytes);
            case ".doc", ".xls" -> extractLinesFromOle2(bytes);
            default -> List.of();
        };

        Set<String> existingNorm = new LinkedHashSet<>();
        for (CompanyJobConfig existing : configRepository.findByCompanyIdAndConfigTypeOrderByNameAsc(company.getId(), type)) {
            if (existing.getNormalizedName() != null) {
                existingNorm.add(existing.getNormalizedName());
            }
        }

        List<Map<String, Object>> candidates = new ArrayList<>();
        Set<String> seen = new LinkedHashSet<>();
        for (String line : rawLines) {
            for (String token : splitCandidateTokens(line)) {
                String clean = normalizeEntryName(token);
                if (clean.length() < 2 || clean.length() > 120) continue;
                String norm = clean.toLowerCase(Locale.ROOT);
                if (IGNORED_HEADERS.contains(norm) || norm.matches("^\\d+$")) continue;
                if (seen.add(norm)) {
                    Map<String, Object> item = new LinkedHashMap<>();
                    item.put("name", clean);
                    item.put("alreadyExists", existingNorm.contains(norm));
                    candidates.add(item);
                }
            }
        }

        return Map.of(
                "configType", type,
                "sourceDocumentName", originalName,
                "extractedCount", candidates.size(),
                "extractedItems", candidates
        );
    }

    /**
     * Validates that the selected Job Role and Job Title are active in the recruiter's company configuration.
     */
    public ValidatedRoleAndTitle validateActiveSelections(
            String companyId,
            String rawJobRole,
            String rawJobTitle
    ) {
        List<CompanyJobConfig> activeRoles = configRepository.findByCompanyIdAndConfigTypeAndIsActiveTrueOrderByNameAsc(companyId, TYPE_JOB_ROLE);
        List<CompanyJobConfig> activeTitles = configRepository.findByCompanyIdAndConfigTypeAndIsActiveTrueOrderByNameAsc(companyId, TYPE_JOB_TITLE);

        if (activeRoles.isEmpty() || activeTitles.isEmpty()) {
            throw new ApiException(
                    HttpStatus.BAD_REQUEST,
                    "Please configure Job Roles and Job Titles in Settings before posting a job."
            );
        }

        String roleClean = normalizeEntryName(rawJobRole);
        String titleClean = normalizeEntryName(rawJobTitle);
        if (roleClean.isEmpty() || titleClean.isEmpty()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Both Job Role and Job Title must be selected from configured company options.");
        }

        CompanyJobConfig matchedRole = configRepository
                .findByCompanyIdAndConfigTypeAndNormalizedNameAndIsActiveTrue(companyId, TYPE_JOB_ROLE, roleClean.toLowerCase(Locale.ROOT))
                .orElseThrow(() -> new ApiException(
                        HttpStatus.BAD_REQUEST,
                        "Selected Job Role '" + roleClean + "' is not active or configured for your company."
                ));

        CompanyJobConfig matchedTitle = configRepository
                .findByCompanyIdAndConfigTypeAndNormalizedNameAndIsActiveTrue(companyId, TYPE_JOB_TITLE, titleClean.toLowerCase(Locale.ROOT))
                .orElseThrow(() -> new ApiException(
                        HttpStatus.BAD_REQUEST,
                        "Selected Job Title '" + titleClean + "' is not active or configured for your company."
                ));

        return new ValidatedRoleAndTitle(matchedRole.getName(), matchedTitle.getName());
    }

    public record ValidatedRoleAndTitle(String jobRole, String jobTitle) {}

    private Company requireCompanyPresent(AuthenticatedUser user) {
        Company company = findRecruiterCompany(user.getId());
        if (company == null) {
            throw new ApiException(
                    HttpStatus.BAD_REQUEST,
                    "Company profile not initialized. Please complete your Company Profile in Settings first."
            );
        }
        return company;
    }

    public String normalizeConfigType(String raw) {
        if (raw == null) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "configType is required (JOB_ROLE or JOB_TITLE).");
        }
        String upper = raw.trim().toUpperCase(Locale.ROOT);
        if ("JOB_ROLE".equals(upper) || "ROLE".equals(upper) || "ROLES".equals(upper)) return TYPE_JOB_ROLE;
        if ("JOB_TITLE".equals(upper) || "TITLE".equals(upper) || "TITLES".equals(upper)) return TYPE_JOB_TITLE;
        throw new ApiException(HttpStatus.BAD_REQUEST, "Invalid configType. Must be JOB_ROLE or JOB_TITLE.");
    }

    private Map<String, Object> toDto(CompanyJobConfig c) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", c.getId());
        m.put("companyId", c.getCompanyId());
        m.put("configType", c.getConfigType());
        m.put("name", c.getName());
        m.put("isActive", Boolean.TRUE.equals(c.getIsActive()));
        m.put("source", c.getSource());
        m.put("sourceDocumentName", c.getSourceDocumentName());
        m.put("createdAt", c.getCreatedAt());
        m.put("updatedAt", c.getUpdatedAt());
        return m;
    }

    private void verifyConfigFileSignature(String ext, byte[] bytes) {
        if (bytes == null || bytes.length < 4) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Uploaded configuration file is empty or corrupted.");
        }
        switch (ext) {
            case ".pdf" -> {
                if (!(bytes[0] == '%' && bytes[1] == 'P' && bytes[2] == 'D' && bytes[3] == 'F')) {
                    throw new ApiException(HttpStatus.BAD_REQUEST, "Invalid PDF file signature.");
                }
            }
            case ".doc", ".xls" -> {
                if (bytes.length < 8
                        || (bytes[0] & 0xFF) != 0xD0 || (bytes[1] & 0xFF) != 0xCF
                        || (bytes[2] & 0xFF) != 0x11 || (bytes[3] & 0xFF) != 0xE0) {
                    throw new ApiException(HttpStatus.BAD_REQUEST, "Invalid legacy Microsoft Office (" + ext + ") file signature.");
                }
            }
            case ".docx", ".xlsx" -> {
                if (!((bytes[0] & 0xFF) == 0x50 && (bytes[1] & 0xFF) == 0x4B
                        && (bytes[2] & 0xFF) == 0x03 && (bytes[3] & 0xFF) == 0x04)) {
                    throw new ApiException(HttpStatus.BAD_REQUEST, "Invalid OpenXML (" + ext + ") archive signature.");
                }
            }
            default -> throw new ApiException(HttpStatus.BAD_REQUEST, "Unsupported configuration format.");
        }
    }

    private List<String> extractLinesFromXlsx(byte[] bytes) {
        List<String> sharedStrings = new ArrayList<>();
        List<byte[]> sheetXmls = new ArrayList<>();

        try (ZipInputStream zis = new ZipInputStream(new ByteArrayInputStream(bytes))) {
            ZipEntry entry;
            while ((entry = zis.getNextEntry()) != null) {
                String name = entry.getName();
                if ("xl/sharedStrings.xml".equals(name)) {
                    byte[] data = zis.readAllBytes();
                    Document doc = parseSecureXml(data);
                    NodeList siNodes = doc.getElementsByTagName("si");
                    for (int i = 0; i < siNodes.getLength(); i++) {
                        StringBuilder sb = new StringBuilder();
                        collectTextNodes(siNodes.item(i), sb);
                        sharedStrings.add(sb.toString().trim());
                    }
                } else if (name.startsWith("xl/worksheets/sheet") && name.endsWith(".xml")) {
                    sheetXmls.add(zis.readAllBytes());
                }
            }
        } catch (ApiException e) {
            throw e;
        } catch (Exception e) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Unable to parse Excel (.xlsx) file.");
        }

        List<String> lines = new ArrayList<>();
        for (byte[] sheetBytes : sheetXmls) {
            try {
                Document doc = parseSecureXml(sheetBytes);
                NodeList cells = doc.getElementsByTagName("c");
                for (int i = 0; i < cells.getLength(); i++) {
                    if (!(cells.item(i) instanceof Element cell)) continue;
                    String type = cell.getAttribute("t");
                    if ("s".equals(type)) {
                        String val = firstChildTagText(cell, "v");
                        if (val != null && !val.isBlank()) {
                            try {
                                int idx = Integer.parseInt(val.trim());
                                if (idx >= 0 && idx < sharedStrings.size()) {
                                    lines.add(sharedStrings.get(idx));
                                }
                            } catch (NumberFormatException ignored) {
                            }
                        }
                    } else if ("inlineStr".equals(type)) {
                        StringBuilder sb = new StringBuilder();
                        collectTextNodes(cell, sb);
                        if (!sb.isEmpty()) lines.add(sb.toString());
                    } else if ("str".equals(type)) {
                        String val = firstChildTagText(cell, "v");
                        if (val != null && !val.isBlank()) lines.add(val);
                    }
                }
            } catch (Exception ignored) {
            }
        }
        return lines;
    }

    private List<String> extractLinesFromDocx(byte[] bytes) {
        List<String> lines = new ArrayList<>();
        boolean foundWordDoc = false;
        try (ZipInputStream zis = new ZipInputStream(new ByteArrayInputStream(bytes))) {
            ZipEntry entry;
            while ((entry = zis.getNextEntry()) != null) {
                if ("word/document.xml".equals(entry.getName())) {
                    foundWordDoc = true;
                    Document doc = parseSecureXml(zis.readAllBytes());
                    NodeList paragraphs = doc.getElementsByTagName("w:p");
                    if (paragraphs.getLength() == 0) {
                        paragraphs = doc.getElementsByTagName("p");
                    }
                    for (int i = 0; i < paragraphs.getLength(); i++) {
                        StringBuilder sb = new StringBuilder();
                        collectTextNodes(paragraphs.item(i), sb);
                        String text = sb.toString().trim();
                        if (!text.isEmpty()) lines.add(text);
                    }
                    break;
                }
            }
        } catch (ApiException e) {
            throw e;
        } catch (Exception e) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Unable to parse Word (.docx) file.");
        }
        if (!foundWordDoc) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Uploaded file is not a valid Word (.docx) document.");
        }
        return lines;
    }

    private List<String> extractLinesFromPdf(byte[] bytes) {
        String raw = new String(bytes, StandardCharsets.ISO_8859_1);
        List<String> lines = new ArrayList<>();

        // Collect text from decompressed PDF streams and uncompressed literal parentheses
        StringBuilder corpus = new StringBuilder();
        Matcher streamMatcher = PDF_STREAM_PATTERN.matcher(raw);
        while (streamMatcher.find()) {
            String streamBody = streamMatcher.group(1);
            byte[] streamBytes = streamBody.getBytes(StandardCharsets.ISO_8859_1);
            try (InflaterInputStream iis = new InflaterInputStream(new ByteArrayInputStream(streamBytes));
                 ByteArrayOutputStream baos = new ByteArrayOutputStream()) {
                byte[] buf = new byte[4096];
                int n;
                while ((n = iis.read(buf)) > 0) {
                    baos.write(buf, 0, n);
                }
                corpus.append('\n').append(baos.toString(StandardCharsets.ISO_8859_1));
            } catch (Exception ignored) {
                corpus.append('\n').append(streamBody);
            }
        }

        if (corpus.isEmpty()) {
            corpus.append(raw);
        }

        Matcher parenMatcher = PDF_TEXT_PAREN_PATTERN.matcher(corpus.toString());
        while (parenMatcher.find()) {
            String text = parenMatcher.group(1)
                    .replace("\\(", "(")
                    .replace("\\)", ")")
                    .replace("\\\\", "\\")
                    .replace("\\n", "\n")
                    .trim();
            if (!text.isEmpty() && text.chars().filter(Character::isLetterOrDigit).count() >= 2) {
                lines.add(text);
            }
        }

        // Also scan plain UTF-8 text lines if no compressed Tj strings matched
        if (lines.isEmpty()) {
            for (String line : new String(bytes, StandardCharsets.UTF_8).split("\\r?\\n")) {
                String clean = line.replaceAll("[^\\x20-\\x7E]", " ").trim();
                if (clean.length() >= 3
                        && !clean.startsWith("%PDF")
                        && !clean.startsWith("%%")
                        && !clean.matches("^\\d+\\s+\\d+\\s+(obj|R).*")
                        && !clean.startsWith("<<")
                        && !clean.contains("endobj")) {
                    lines.add(clean);
                }
            }
        }
        return lines;
    }

    private List<String> extractLinesFromOle2(byte[] bytes) {
        List<String> lines = new ArrayList<>();
        // Scan readable UTF-8 / ASCII runs cleanly without polluting with OLE metadata headers
        String ascii = new String(bytes, StandardCharsets.ISO_8859_1)
                .replace('\r', '\n');
        StringBuilder current = new StringBuilder();
        for (int i = 0; i < ascii.length(); i++) {
            char ch = ascii.charAt(i);
            if ((ch >= 32 && ch <= 126) || ch == '\n') {
                current.append(ch);
            } else {
                if (current.length() >= 3) {
                    lines.add(current.toString());
                }
                current.setLength(0);
            }
        }
        if (current.length() >= 3) {
            lines.add(current.toString());
        }

        // Also check UTF-16LE runs typical in .xls SST and .doc streams
        String utf16 = new String(bytes, StandardCharsets.UTF_16LE);
        for (String seg : utf16.split("[^\\p{Alnum}\\p{Punct} ]+")) {
            String trimmed = seg.trim();
            if (trimmed.length() >= 3 && trimmed.chars().filter(Character::isLetterOrDigit).count() >= 2) {
                lines.add(trimmed);
            }
        }

        return lines.stream()
                .filter(l -> !l.contains("Root Entry") && !l.contains("WordDocument")
                        && !l.contains("Microsoft Word") && !l.contains("SummaryInformation"))
                .toList();
    }

    private List<String> splitCandidateTokens(String line) {
        List<String> tokens = new ArrayList<>();
        for (String part : line.split("[\\r\\n;|]+")) {
            // Split comma-separated entries only when line looks like a list of roles/titles
            if (part.contains(",")) {
                for (String sub : part.split(",")) {
                    tokens.add(sub);
                }
            } else {
                tokens.add(part);
            }
        }
        return tokens;
    }

    private Document parseSecureXml(byte[] xmlBytes) throws Exception {
        DocumentBuilderFactory factory = DocumentBuilderFactory.newInstance();
        factory.setFeature(XMLConstants.FEATURE_SECURE_PROCESSING, true);
        factory.setFeature("http://apache.org/xml/features/disallow-doctype-decl", true);
        factory.setFeature("http://xml.org/sax/features/external-general-entities", false);
        factory.setFeature("http://xml.org/sax/features/external-parameter-entities", false);
        factory.setExpandEntityReferences(false);
        DocumentBuilder builder = factory.newDocumentBuilder();
        return builder.parse(new ByteArrayInputStream(xmlBytes));
    }

    private void collectTextNodes(Node node, StringBuilder out) {
        if (node.getNodeType() == Node.TEXT_NODE) {
            out.append(node.getNodeValue());
        }
        NodeList children = node.getChildNodes();
        for (int i = 0; i < children.getLength(); i++) {
            collectTextNodes(children.item(i), out);
        }
    }

    private String firstChildTagText(Element parent, String tagName) {
        NodeList nodes = parent.getElementsByTagName(tagName);
        if (nodes.getLength() == 0) return null;
        return nodes.item(0).getTextContent();
    }

    private String normalizeEntryName(String raw) {
        if (raw == null) return "";
        String cleaned = raw.trim()
                .replaceFirst("^[•\\-*\\u2022]+\\s*", "")
                .replaceFirst("^\\d+[.)]\\s+", "")
                .replaceAll("\\s+", " ")
                .trim();
        return cleaned;
    }

    private String extractExtension(String filename) {
        int idx = filename.lastIndexOf('.');
        if (idx < 0 || idx == filename.length() - 1) return "";
        return filename.substring(idx).toLowerCase(Locale.ROOT);
    }
}
