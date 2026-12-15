package com.careerbridge.community;

import com.careerbridge.admin.AuditService;
import com.careerbridge.config.ApiException;
import com.careerbridge.config.AppProperties;
import com.careerbridge.dashboard.DashboardConfigurationService;
import com.careerbridge.infrastructure.ObjectStorageService;
import com.careerbridge.mentorship.MentorProfile;
import com.careerbridge.mentorship.MentorProfileRepository;
import com.careerbridge.profiles.Profile;
import com.careerbridge.profiles.ProfileRepository;
import com.careerbridge.security.AuthenticatedUser;
import com.careerbridge.users.User;
import com.careerbridge.users.UserRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.text.Normalizer;
import java.util.HexFormat;
import java.util.List;
import java.util.Locale;
import java.util.Set;

@Service
public class CommunityAccessAndMediaService {

    private static final Set<String> ALLOWED_IMAGE_EXTS = Set.of(".jpg", ".jpeg", ".png", ".webp", ".gif");
    private static final Set<String> ALLOWED_IMAGE_MIMES = Set.of("image/jpeg", "image/jpg", "image/png", "image/webp", "image/gif");
    private static final Set<String> ALLOWED_RESOURCE_EXTS = Set.of(".pdf", ".doc", ".docx", ".txt", ".jpg", ".jpeg", ".png", ".webp");

    private final CommunityRepository communityRepository;
    private final CommunityMembershipRepository membershipRepository;
    private final CommunityMentorAssignmentRepository mentorAssignmentRepository;
    private final ProfileRepository profileRepository;
    private final UserRepository userRepository;
    private final MentorProfileRepository mentorProfileRepository;
    private final DashboardConfigurationService dashboardConfigurationService;
    private final ObjectStorageService objectStorageService;
    private final AuditService auditService;
    private final AppProperties appProperties;

    public CommunityAccessAndMediaService(
            CommunityRepository communityRepository,
            CommunityMembershipRepository membershipRepository,
            CommunityMentorAssignmentRepository mentorAssignmentRepository,
            ProfileRepository profileRepository,
            UserRepository userRepository,
            MentorProfileRepository mentorProfileRepository,
            DashboardConfigurationService dashboardConfigurationService,
            ObjectStorageService objectStorageService,
            AuditService auditService,
            AppProperties appProperties
    ) {
        this.communityRepository = communityRepository;
        this.membershipRepository = membershipRepository;
        this.mentorAssignmentRepository = mentorAssignmentRepository;
        this.profileRepository = profileRepository;
        this.userRepository = userRepository;
        this.mentorProfileRepository = mentorProfileRepository;
        this.dashboardConfigurationService = dashboardConfigurationService;
        this.objectStorageService = objectStorageService;
        this.auditService = auditService;
        this.appProperties = appProperties;
    }

    public boolean hasModuleAccess(String userId, String role) {
        if ("ADMIN".equalsIgnoreCase(role)) return true;
        if ("EMPLOYER".equalsIgnoreCase(role) || "HOSPITAL_ADMIN".equalsIgnoreCase(role)
                || "DOCTOR".equalsIgnoreCase(role) || "NURSE".equalsIgnoreCase(role)
                || "RECEPTIONIST".equalsIgnoreCase(role) || "NUTRITIONIST".equalsIgnoreCase(role)) {
            return false;
        }
        Profile profile = profileRepository.findByUserId(userId).orElse(null);
        List<String> needs = dashboardConfigurationService.resolveUserSupportNeeds(userId, profile);
        return needs.contains("MENTORSHIP_COMMUNITY");
    }

    public void requireModuleOptIn(AuthenticatedUser current) {
        if (!hasModuleAccess(current.getId(), current.getRole())) {
            throw new ApiException(
                    HttpStatus.FORBIDDEN,
                    "Mentorship & Community Support is not enabled for your account. Enable it in Dashboard Support Needs or Settings to continue."
            );
        }
    }

    public Community requireCommunity(String communityId, boolean allowInactiveForAdmin, AuthenticatedUser current) {
        Community community = communityRepository.findById(communityId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Community not found."));
        boolean isAdmin = current != null && "ADMIN".equalsIgnoreCase(current.getRole());
        if (!"ACTIVE".equalsIgnoreCase(community.getStatus()) && !(allowInactiveForAdmin && isAdmin)) {
            throw new ApiException(HttpStatus.NOT_FOUND, "This community is currently inactive.");
        }
        return community;
    }

    public CommunityMembership requireActiveMember(String communityId, AuthenticatedUser current, boolean allowAdminBypass) {
        if (allowAdminBypass && "ADMIN".equalsIgnoreCase(current.getRole())) {
            return membershipRepository.findByCommunityIdAndUserId(communityId, current.getId()).orElse(null);
        }
        requireModuleOptIn(current);
        CommunityMembership membership = membershipRepository.findByCommunityIdAndUserId(communityId, current.getId())
                .orElseThrow(() -> new ApiException(HttpStatus.FORBIDDEN, "You must join this community before accessing its members-only content."));
        if ("SUSPENDED".equalsIgnoreCase(membership.getStatus())) {
            String reason = membership.getSuspendedReason() != null && !membership.getSuspendedReason().isBlank()
                    ? " Reason: " + membership.getSuspendedReason()
                    : "";
            throw new ApiException(HttpStatus.FORBIDDEN, "Your membership in this community is suspended." + reason);
        }
        if (!"ACTIVE".equalsIgnoreCase(membership.getStatus())) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Your community membership is no longer active. Please rejoin if permitted.");
        }
        return membership;
    }

    public boolean isActiveMember(String communityId, String userId) {
        return membershipRepository.findByCommunityIdAndUserId(communityId, userId)
                .map(m -> "ACTIVE".equalsIgnoreCase(m.getStatus()))
                .orElse(false);
    }

    public boolean isVerifiedMentor(String userId) {
        if (userId == null || userId.isBlank()) return false;
        User user = userRepository.findById(userId).orElse(null);
        if (user == null || !"ACTIVE".equalsIgnoreCase(user.getStatus())) {
            return false;
        }
        return mentorProfileRepository.findByUserId(userId)
                .map(mp -> "VERIFIED".equalsIgnoreCase(mp.getVerificationStatus()) && !Boolean.FALSE.equals(mp.getIsActive()))
                .orElse(false);
    }

    public boolean isAssignedMentorInCommunity(String communityId, String userId) {
        if (communityId == null || communityId.isBlank() || userId == null || userId.isBlank()) {
            return false;
        }
        if (!isVerifiedMentor(userId)) {
            return false;
        }
        return mentorAssignmentRepository.existsByCommunityIdAndUserIdAndStatus(communityId, userId, "ACTIVE");
    }

    public List<String> getAssignedCommunityIds(String userId) {
        if (userId == null || userId.isBlank()) return List.of();
        return mentorAssignmentRepository.findByUserIdAndStatusOrderByAssignedAtDesc(userId, "ACTIVE")
                .stream()
                .map(CommunityMentorAssignment::getCommunityId)
                .distinct()
                .toList();
    }

    public boolean canPostInCommunity(String communityId, AuthenticatedUser current) {
        if (current == null || current.getId() == null) return false;
        if ("ADMIN".equalsIgnoreCase(current.getRole())) return true;
        return isActiveMember(communityId, current.getId()) && isAssignedMentorInCommunity(communityId, current.getId());
    }

    public MentorProfile requireCommunityPosterOrAdmin(String communityId, AuthenticatedUser current, String actionContext) {
        if (current == null || current.getId() == null) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "Authentication required.");
        }
        User dbUser = userRepository.findById(current.getId()).orElse(null);
        if (dbUser == null || !"ACTIVE".equalsIgnoreCase(dbUser.getStatus())) {
            auditService.logNewTx(current.getId(), "COMMUNITY_WRITE_FORBIDDEN",
                    "Blocked inactive/missing user on " + actionContext);
            throw new ApiException(HttpStatus.FORBIDDEN, "Your user account is not active.");
        }
        if ("ADMIN".equalsIgnoreCase(dbUser.getRole())) {
            return mentorProfileRepository.findByUserId(dbUser.getId()).orElse(null);
        }
        requireActiveMember(communityId, current, false);
        MentorProfile mp = mentorProfileRepository.findByUserId(dbUser.getId()).orElse(null);
        if (mp == null || !"VERIFIED".equalsIgnoreCase(mp.getVerificationStatus()) || Boolean.FALSE.equals(mp.getIsActive())) {
            String statusDetail = mp == null ? "NOT_A_MENTOR"
                    : mp.getVerificationStatus() + " (isActive=" + mp.getIsActive() + ")";
            auditService.logNewTx(dbUser.getId(), "COMMUNITY_WRITE_FORBIDDEN",
                    "Blocked non-verified/inactive mentor attempt (" + statusDetail + ") on " + actionContext
                            + " [dbRole=" + dbUser.getRole() + "]");
            throw new ApiException(
                    HttpStatus.FORBIDDEN,
                    "Only platform administrators or active mentors assigned to this community can create posts or send messages."
            );
        }
        if (!mentorAssignmentRepository.existsByCommunityIdAndUserIdAndStatus(communityId, dbUser.getId(), "ACTIVE")) {
            auditService.logNewTx(dbUser.getId(), "COMMUNITY_WRITE_FORBIDDEN",
                    "Blocked unassigned mentor/member write attempt on community=" + communityId + " action=" + actionContext);
            throw new ApiException(
                    HttpStatus.FORBIDDEN,
                    "You are not assigned as a mentor for this community. Only assigned community mentors or administrators can post or message here."
            );
        }
        return mp;
    }

    public MentorProfile requireActiveVerifiedMentor(AuthenticatedUser current) {
        return requireActiveVerifiedMentor(current, "COMMUNITY_MENTOR_ACTION");
    }

    public MentorProfile requireActiveVerifiedMentor(AuthenticatedUser current, String actionContext) {
        if (current == null || current.getId() == null) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "Authentication required.");
        }
        User dbUser = userRepository.findById(current.getId()).orElse(null);
        if (dbUser == null || !"ACTIVE".equalsIgnoreCase(dbUser.getStatus())) {
            auditService.logNewTx(current.getId(), "COMMUNITY_WRITE_FORBIDDEN",
                    "Blocked inactive/missing user on " + actionContext);
            throw new ApiException(HttpStatus.FORBIDDEN, "Your user account is not active.");
        }
        MentorProfile mp = mentorProfileRepository.findByUserId(dbUser.getId()).orElse(null);
        if (mp == null || !"VERIFIED".equalsIgnoreCase(mp.getVerificationStatus()) || Boolean.FALSE.equals(mp.getIsActive())) {
            String statusDetail = mp == null ? "NOT_A_MENTOR"
                    : mp.getVerificationStatus() + " (isActive=" + mp.getIsActive() + ")";
            auditService.logNewTx(dbUser.getId(), "COMMUNITY_WRITE_FORBIDDEN",
                    "Blocked non-verified/inactive mentor attempt (" + statusDetail + ") on " + actionContext
                            + " [dbRole=" + dbUser.getRole() + "]");
            throw new ApiException(
                    HttpStatus.FORBIDDEN,
                    "Only active verified mentors can create posts, send messages, reply, or upload attachments."
            );
        }
        return mp;
    }

    public MentorProfile getMentorProfile(String userId) {
        return mentorProfileRepository.findByUserId(userId).orElse(null);
    }

    public ValidatedStoredMedia validateAndStorePrivateImage(MultipartFile file, String folderName, String prefix) {
        if (file == null || file.isEmpty()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Please select an image file to upload.");
        }
        long maxBytes = appProperties.getStorage().getMaxCommunityImageBytes();
        if (maxBytes <= 0) maxBytes = 5L * 1024L * 1024L;
        if (file.getSize() > maxBytes) {
            long maxMb = Math.max(1L, maxBytes / (1024L * 1024L));
            throw new ApiException(HttpStatus.BAD_REQUEST, "Image exceeds maximum allowed size of " + maxMb + " MB.");
        }

        String originalName = sanitizeOriginalFilename(file.getOriginalFilename(), "image.png");
        String ext = extractExtension(originalName);
        if (!ALLOWED_IMAGE_EXTS.contains(ext)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Unsupported image extension. Allowed: JPG, JPEG, PNG, WEBP, GIF.");
        }

        String mime = file.getContentType() != null ? file.getContentType().toLowerCase(Locale.ROOT).trim() : "";
        if (!mime.isEmpty() && !ALLOWED_IMAGE_MIMES.contains(mime) && !"application/octet-stream".equals(mime)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Invalid image MIME type: " + mime);
        }

        byte[] bytes;
        try {
            bytes = file.getBytes();
        } catch (IOException e) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Unable to read uploaded image.");
        }

        verifyImageMagicBytes(ext, bytes);
        String resolvedMime = switch (ext) {
            case ".jpg", ".jpeg" -> "image/jpeg";
            case ".png" -> "image/png";
            case ".webp" -> "image/webp";
            case ".gif" -> "image/gif";
            default -> "application/octet-stream";
        };
        String sha256 = sha256Hex(bytes);
        ObjectStorageService.StoredObject stored = objectStorageService.storePrivateBytesInFolder(folderName, prefix, bytes, originalName, ext);
        return new ValidatedStoredMedia(stored.storageKey(), originalName, resolvedMime, bytes.length, sha256);
    }

    public ValidatedStoredMedia validateAndStoreResourceFile(MultipartFile file) {
        return validateAndStorePrivateFile(file, "community-resources", "res");
    }

    public ValidatedStoredMedia validateAndStorePrivateFile(MultipartFile file, String folderName, String prefix) {
        if (file == null || file.isEmpty()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Please choose a file to upload.");
        }
        long maxBytes = appProperties.getStorage().getMaxCommunityResourceBytes();
        if (maxBytes <= 0) maxBytes = 10L * 1024L * 1024L;
        if (file.getSize() > maxBytes) {
            long maxMb = Math.max(1L, maxBytes / (1024L * 1024L));
            throw new ApiException(HttpStatus.BAD_REQUEST, "File exceeds maximum allowed size of " + maxMb + " MB.");
        }
        String originalName = sanitizeOriginalFilename(file.getOriginalFilename(), "document.pdf");
        String ext = extractExtension(originalName);
        if (!ALLOWED_RESOURCE_EXTS.contains(ext)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Unsupported file format. Allowed: PDF, DOC, DOCX, TXT, JPG, PNG, WEBP.");
        }
        byte[] bytes;
        try {
            bytes = file.getBytes();
        } catch (IOException e) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Unable to read uploaded file.");
        }
        if (ALLOWED_IMAGE_EXTS.contains(ext)) {
            verifyImageMagicBytes(ext, bytes);
        } else if (".pdf".equals(ext) && !(bytes.length >= 4 && bytes[0] == '%' && bytes[1] == 'P' && bytes[2] == 'D' && bytes[3] == 'F')) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Uploaded PDF header is invalid.");
        }
        String mime = file.getContentType() != null && !file.getContentType().isBlank()
                ? file.getContentType()
                : "application/octet-stream";
        ObjectStorageService.StoredObject stored = objectStorageService.storePrivateBytesInFolder(folderName, prefix, bytes, originalName, ext);
        return new ValidatedStoredMedia(stored.storageKey(), originalName, mime, bytes.length, sha256Hex(bytes));
    }

    public byte[] readPrivateBytes(String folderName, String storageKey) {
        return objectStorageService.readPrivateBytesInFolder(folderName, storageKey);
    }

    public void deletePrivateFile(String folderName, String storageKey) {
        objectStorageService.deletePrivateInFolderIfExists(folderName, storageKey);
    }

    public String toSlug(String rawName) {
        if (rawName == null) return "";
        String normalized = Normalizer.normalize(rawName, Normalizer.Form.NFD)
                .replaceAll("\\p{InCombiningDiacriticalMarks}+", "")
                .toLowerCase(Locale.ROOT)
                .replaceAll("[^a-z0-9]+", "-")
                .replaceAll("^-+|-+$", "");
        return normalized.isBlank() ? "community" : normalized;
    }

    private void verifyImageMagicBytes(String ext, byte[] bytes) {
        if (bytes == null || bytes.length < 4) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Uploaded image file is corrupted or empty.");
        }
        // Reject disguised executable or script payloads
        if (bytes.length >= 2 && bytes[0] == 'M' && bytes[1] == 'Z') {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Executable payloads are blocked.");
        }
        String headAscii = new String(bytes, 0, Math.min(bytes.length, 64), StandardCharsets.UTF_8).toLowerCase(Locale.ROOT);
        if (headAscii.contains("<script") || headAscii.contains("<svg") || headAscii.contains("<!doctype html")) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Scriptable SVG/HTML content cannot be uploaded as a community image.");
        }

        boolean valid = switch (ext) {
            case ".jpg", ".jpeg" -> (bytes[0] & 0xFF) == 0xFF && (bytes[1] & 0xFF) == 0xD8 && (bytes[2] & 0xFF) == 0xFF;
            case ".png" -> bytes.length >= 8
                    && (bytes[0] & 0xFF) == 0x89 && bytes[1] == 'P' && bytes[2] == 'N' && bytes[3] == 'G'
                    && (bytes[4] & 0xFF) == 0x0D && (bytes[5] & 0xFF) == 0x0A && (bytes[6] & 0xFF) == 0x1A && (bytes[7] & 0xFF) == 0x0A;
            case ".gif" -> bytes.length >= 6 && bytes[0] == 'G' && bytes[1] == 'I' && bytes[2] == 'F' && bytes[3] == '8';
            case ".webp" -> bytes.length >= 12
                    && bytes[0] == 'R' && bytes[1] == 'I' && bytes[2] == 'F' && bytes[3] == 'F'
                    && bytes[8] == 'W' && bytes[9] == 'E' && bytes[10] == 'B' && bytes[11] == 'P';
            default -> false;
        };
        if (!valid) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Uploaded file content does not match the claimed image format (" + ext + ").");
        }
    }

    private String sanitizeOriginalFilename(String raw, String fallback) {
        String name = raw == null ? fallback : raw.trim().replaceAll("^.*[/\\\\]", "");
        return name.isBlank() ? fallback : name;
    }

    private String extractExtension(String filename) {
        int idx = filename.lastIndexOf('.');
        if (idx < 0) return "";
        return filename.substring(idx).toLowerCase(Locale.ROOT);
    }

    private String sha256Hex(byte[] bytes) {
        try {
            byte[] digest = MessageDigest.getInstance("SHA-256").digest(bytes);
            return HexFormat.of().formatHex(digest);
        } catch (Exception e) {
            return null;
        }
    }

    public User getUser(String userId) {
        return userRepository.findById(userId).orElse(null);
    }

    public record ValidatedStoredMedia(String storageKey, String originalFilename, String mimeType, long fileSize, String sha256Hash) {}
}
