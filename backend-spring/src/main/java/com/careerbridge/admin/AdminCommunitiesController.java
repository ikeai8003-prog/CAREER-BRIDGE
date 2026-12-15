package com.careerbridge.admin;

import com.careerbridge.community.Community;
import com.careerbridge.community.CommunityAccessAndMediaService;
import com.careerbridge.community.CommunityContentReport;
import com.careerbridge.community.CommunityContentReportRepository;
import com.careerbridge.community.CommunityMembership;
import com.careerbridge.community.CommunityMembershipRepository;
import com.careerbridge.community.CommunityMentorAssignment;
import com.careerbridge.community.CommunityMentorAssignmentRepository;
import com.careerbridge.community.CommunityMessage;
import com.careerbridge.community.CommunityMessageAttachment;
import com.careerbridge.community.CommunityMessageAttachmentRepository;
import com.careerbridge.community.CommunityMessageRepository;
import com.careerbridge.community.CommunityModerationLog;
import com.careerbridge.community.CommunityModerationLogRepository;
import com.careerbridge.community.CommunityPost;
import com.careerbridge.community.CommunityPostRepository;
import com.careerbridge.community.CommunityRepository;
import com.careerbridge.community.PostComment;
import com.careerbridge.community.PostCommentRepository;
import com.careerbridge.config.ApiException;
import com.careerbridge.mentorship.MentorProfile;
import com.careerbridge.mentorship.MentorProfileRepository;
import com.careerbridge.mentorship.MentorVerificationHistory;
import com.careerbridge.mentorship.MentorVerificationHistoryRepository;
import com.careerbridge.notifications.NotificationService;
import com.careerbridge.profiles.Profile;
import com.careerbridge.profiles.ProfileRepository;
import com.careerbridge.security.AuthenticatedUser;
import com.careerbridge.security.SecurityUtils;
import com.careerbridge.users.User;
import com.careerbridge.users.UserRepository;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

import java.time.Instant;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;

@RestController
@RequestMapping("/api/admin")
public class AdminCommunitiesController {

    private final CommunityRepository communityRepository;
    private final CommunityMembershipRepository membershipRepository;
    private final CommunityMentorAssignmentRepository mentorAssignmentRepository;
    private final CommunityPostRepository postRepository;
    private final PostCommentRepository commentRepository;
    private final CommunityMessageRepository messageRepository;
    private final CommunityMessageAttachmentRepository attachmentRepository;
    private final CommunityContentReportRepository reportRepository;
    private final CommunityModerationLogRepository moderationLogRepository;
    private final MentorProfileRepository mentorProfileRepository;
    private final MentorVerificationHistoryRepository mentorHistoryRepository;
    private final ProfileRepository profileRepository;
    private final UserRepository userRepository;
    private final CommunityAccessAndMediaService accessAndMediaService;
    private final NotificationService notificationService;
    private final AuditService auditService;

    public AdminCommunitiesController(
            CommunityRepository communityRepository,
            CommunityMembershipRepository membershipRepository,
            CommunityMentorAssignmentRepository mentorAssignmentRepository,
            CommunityPostRepository postRepository,
            PostCommentRepository commentRepository,
            CommunityMessageRepository messageRepository,
            CommunityMessageAttachmentRepository attachmentRepository,
            CommunityContentReportRepository reportRepository,
            CommunityModerationLogRepository moderationLogRepository,
            MentorProfileRepository mentorProfileRepository,
            MentorVerificationHistoryRepository mentorHistoryRepository,
            ProfileRepository profileRepository,
            UserRepository userRepository,
            CommunityAccessAndMediaService accessAndMediaService,
            NotificationService notificationService,
            AuditService auditService
    ) {
        this.communityRepository = communityRepository;
        this.membershipRepository = membershipRepository;
        this.mentorAssignmentRepository = mentorAssignmentRepository;
        this.postRepository = postRepository;
        this.commentRepository = commentRepository;
        this.messageRepository = messageRepository;
        this.attachmentRepository = attachmentRepository;
        this.reportRepository = reportRepository;
        this.moderationLogRepository = moderationLogRepository;
        this.mentorProfileRepository = mentorProfileRepository;
        this.mentorHistoryRepository = mentorHistoryRepository;
        this.profileRepository = profileRepository;
        this.userRepository = userRepository;
        this.accessAndMediaService = accessAndMediaService;
        this.notificationService = notificationService;
        this.auditService = auditService;
    }

    // =========================================================================
    // 1. COMMUNITY CREATION, EDITING, COVER IMAGE & ACTIVATION
    // =========================================================================

    @GetMapping("/communities")
    public Map<String, Object> listAllCommunities(@RequestParam(required = false) String search) {
        requireAdmin();
        String q = search != null ? search.trim().toLowerCase(Locale.ROOT) : "";
        List<Community> all = communityRepository.findAllByOrderByCreatedAtAsc();
        List<Map<String, Object>> result = new ArrayList<>();
        for (Community c : all) {
            if (!q.isEmpty() && !containsIgnoreCase(c.getName(), q)
                    && !containsIgnoreCase(c.getCategory(), q)
                    && !containsIgnoreCase(c.getDescription(), q)) {
                continue;
            }
            Map<String, Object> row = new LinkedHashMap<>();
            row.put("id", c.getId());
            row.put("name", c.getName());
            row.put("slug", c.getSlug());
            row.put("description", c.getDescription());
            row.put("category", c.getCategory());
            row.put("coverImageUrl", c.getCoverImageKey() != null && !c.getCoverImageKey().isBlank()
                    ? "/api/communities/" + c.getId() + "/cover"
                    : c.getCoverImageUrl());
            row.put("guidelines", c.getGuidelines());
            row.put("status", c.getStatus());
            row.put("createdByUserId", c.getCreatedByUserId());
            row.put("memberCount", membershipRepository.countByCommunityIdAndStatus(c.getId(), "ACTIVE"));
            row.put("assignedMentorCount", mentorAssignmentRepository.findByCommunityIdAndStatusOrderByAssignedAtDesc(c.getId(), "ACTIVE").size());
            row.put("postCount", postRepository.countByCommunityIdAndIsModeratedFalse(c.getId()));
            row.put("messageCount", messageRepository.countByCommunityIdAndIsModeratedFalse(c.getId()));
            row.put("createdAt", c.getCreatedAt());
            row.put("updatedAt", c.getUpdatedAt());
            result.add(row);
        }
        return Map.of("communities", result);
    }

    @PostMapping("/communities")
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    public Map<String, Object> createCommunity(@RequestBody Map<String, Object> body) {
        AuthenticatedUser admin = requireAdmin();
        String name = str(body.get("name"));
        String description = str(body.get("description"));
        String category = str(body.get("category"));
        if (name == null || description == null || category == null) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Community name, description, and category are required.");
        }
        String slug = accessAndMediaService.toSlug(name);
        if (communityRepository.findByNameIgnoreCase(name).isPresent()
                || communityRepository.findBySlugIgnoreCase(slug).isPresent()) {
            throw new ApiException(HttpStatus.CONFLICT, "A community with this name already exists.");
        }

        String status = str(body.get("status"));
        String normalizedStatus = status != null && Set.of("ACTIVE", "INACTIVE").contains(status.toUpperCase(Locale.ROOT))
                ? status.toUpperCase(Locale.ROOT)
                : "ACTIVE";

        Community c = new Community();
        c.setName(name);
        c.setSlug(slug);
        c.setDescription(description);
        c.setCategory(category);
        c.setCoverImageUrl(str(body.get("coverImageUrl")));
        c.setGuidelines(str(body.get("guidelines")));
        c.setStatus(normalizedStatus);
        c.setCreatedByUserId(admin.getId());
        c = communityRepository.save(c);

        logModeration(c.getId(), admin.getId(), null, "COMMUNITY_CREATED", "COMMUNITY", c.getId(), "Created community: " + name);
        return Map.of("message", "Community created successfully", "community", c);
    }

    @PutMapping("/communities/{communityId}")
    @Transactional
    public Map<String, Object> updateCommunity(@PathVariable String communityId, @RequestBody Map<String, Object> body) {
        AuthenticatedUser admin = requireAdmin();
        Community c = communityRepository.findById(communityId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Community not found."));

        String newName = str(body.get("name"));
        if (newName != null && !newName.equalsIgnoreCase(c.getName())) {
            communityRepository.findByNameIgnoreCase(newName).ifPresent(other -> {
                if (!other.getId().equals(communityId)) {
                    throw new ApiException(HttpStatus.CONFLICT, "Another community with this name already exists.");
                }
            });
            c.setName(newName);
            c.setSlug(accessAndMediaService.toSlug(newName));
        }
        if (str(body.get("description")) != null) c.setDescription(str(body.get("description")));
        if (str(body.get("category")) != null) c.setCategory(str(body.get("category")));
        if (body.containsKey("coverImageUrl")) c.setCoverImageUrl(str(body.get("coverImageUrl")));
        if (body.containsKey("guidelines")) c.setGuidelines(str(body.get("guidelines")));
        if (str(body.get("status")) != null) {
            String next = str(body.get("status")).toUpperCase(Locale.ROOT);
            if (!Set.of("ACTIVE", "INACTIVE").contains(next)) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "Community status must be ACTIVE or INACTIVE.");
            }
            c.setStatus(next);
        }
        c = communityRepository.save(c);
        logModeration(communityId, admin.getId(), null, "COMMUNITY_UPDATED", "COMMUNITY", communityId, "Updated community details");
        return Map.of("message", "Community updated", "community", c);
    }

    @PostMapping(value = "/communities/{communityId}/cover", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @Transactional
    public Map<String, Object> uploadCommunityCover(
            @PathVariable String communityId,
            @RequestParam("file") MultipartFile file
    ) {
        AuthenticatedUser admin = requireAdmin();
        Community c = communityRepository.findById(communityId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Community not found."));
        var stored = accessAndMediaService.validateAndStorePrivateImage(file, "community-covers", "cover");
        if (c.getCoverImageKey() != null) {
            accessAndMediaService.deletePrivateFile("community-covers", c.getCoverImageKey());
        }
        c.setCoverImageKey(stored.storageKey());
        c.setCoverImageUrl("/api/communities/" + c.getId() + "/cover");
        c = communityRepository.save(c);
        logModeration(communityId, admin.getId(), null, "COMMUNITY_COVER_UPDATED", "COMMUNITY", communityId, "Updated cover image: " + stored.originalFilename());
        return Map.of("message", "Cover image uploaded", "coverImageUrl", c.getCoverImageUrl(), "community", c);
    }

    @PatchMapping("/communities/{communityId}/status")
    @Transactional
    public Map<String, Object> updateCommunityStatus(@PathVariable String communityId, @RequestBody Map<String, Object> body) {
        AuthenticatedUser admin = requireAdmin();
        Community c = communityRepository.findById(communityId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Community not found."));
        String nextStatus = str(body.get("status"));
        if (nextStatus == null || !Set.of("ACTIVE", "INACTIVE").contains(nextStatus.toUpperCase(Locale.ROOT))) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Status must be ACTIVE or INACTIVE.");
        }
        c.setStatus(nextStatus.toUpperCase(Locale.ROOT));
        c = communityRepository.save(c);
        logModeration(communityId, admin.getId(), null, "COMMUNITY_STATUS_" + c.getStatus(), "COMMUNITY", communityId, "Set status to " + c.getStatus());
        return Map.of("message", "Community status updated", "community", c);
    }

    // =========================================================================
    // 2. ADMIN COMMUNITY MEMBER MANAGEMENT (IMMEDIATE REMOVE, SUSPEND/RESTORE)
    // =========================================================================

    @GetMapping("/communities/{communityId}/members")
    public Map<String, Object> listCommunityMembersForAdmin(
            @PathVariable String communityId,
            @RequestParam(required = false) String search
    ) {
        requireAdmin();
        Community c = communityRepository.findById(communityId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Community not found."));
        List<CommunityMembership> rows = membershipRepository.findByCommunityIdOrderByJoinedAtDesc(communityId);
        List<String> userIds = rows.stream().map(CommunityMembership::getUserId).distinct().toList();
        Map<String, Profile> profiles = userIds.isEmpty() ? Map.of()
                : profileRepository.findByUserIdIn(userIds).stream().collect(Collectors.toMap(Profile::getUserId, p -> p, (a, b) -> a));
        Map<String, User> users = userIds.isEmpty() ? Map.of()
                : userRepository.findAllById(userIds).stream().collect(Collectors.toMap(User::getId, u -> u, (a, b) -> a));
        Map<String, MentorProfile> mentors = mentorProfileRepository.findAll().stream()
                .collect(Collectors.toMap(MentorProfile::getUserId, mp -> mp, (a, b) -> a));

        String q = search != null ? search.trim().toLowerCase(Locale.ROOT) : "";
        List<Map<String, Object>> result = new ArrayList<>();
        for (CommunityMembership m : rows) {
            Profile p = profiles.get(m.getUserId());
            User u = users.get(m.getUserId());
            MentorProfile mp = mentors.get(m.getUserId());
            String fullName = p != null ? p.getFullName() : (u != null && u.getEmail() != null ? u.getEmail() : "Member");
            if (!q.isEmpty() && !containsIgnoreCase(fullName, q) && !(u != null && containsIgnoreCase(u.getEmail(), q))) {
                continue;
            }
            Map<String, Object> row = new LinkedHashMap<>();
            row.put("id", m.getId());
            row.put("communityId", m.getCommunityId());
            row.put("communityName", c.getName());
            row.put("userId", m.getUserId());
            row.put("fullName", fullName);
            row.put("email", u != null ? u.getEmail() : null);
            boolean assignedInCommunity = mentorAssignmentRepository.existsByCommunityIdAndUserIdAndStatus(communityId, m.getUserId(), "ACTIVE")
                    && mp != null && "VERIFIED".equalsIgnoreCase(mp.getVerificationStatus()) && !Boolean.FALSE.equals(mp.getIsActive());
            row.put("role", assignedInCommunity ? "MENTOR" : m.getRole());
            row.put("communityRole", assignedInCommunity ? "MENTOR" : "MEMBER");
            row.put("status", m.getStatus());
            row.put("suspendedReason", m.getSuspendedReason());
            row.put("joinedAt", m.getJoinedAt());
            row.put("isAssignedMentor", assignedInCommunity);
            row.put("isVerifiedMentor", mp != null && "VERIFIED".equalsIgnoreCase(mp.getVerificationStatus()) && !Boolean.FALSE.equals(mp.getIsActive()));
            row.put("mentorVerificationStatus", mp != null ? mp.getVerificationStatus() : "NONE");
            result.add(row);
        }
        return Map.of("members", result, "community", c);
    }

    // =========================================================================
    // 2B. COMMUNITY-SPECIFIC MENTOR ASSIGNMENTS (ADMIN ONLY)
    // =========================================================================

    @GetMapping("/communities/{communityId}/mentors")
    public Map<String, Object> listCommunityMentors(@PathVariable String communityId) {
        requireAdmin();
        Community c = communityRepository.findById(communityId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Community not found."));
        List<CommunityMentorAssignment> assignments =
                mentorAssignmentRepository.findByCommunityIdAndStatusOrderByAssignedAtDesc(communityId, "ACTIVE");

        List<Map<String, Object>> assigned = new ArrayList<>();
        for (CommunityMentorAssignment a : assignments) {
            Profile p = profileRepository.findByUserId(a.getUserId()).orElse(null);
            User u = userRepository.findById(a.getUserId()).orElse(null);
            MentorProfile mp = mentorProfileRepository.findByUserId(a.getUserId()).orElse(null);
            Map<String, Object> item = new LinkedHashMap<>();
            item.put("id", a.getId());
            item.put("communityId", communityId);
            item.put("communityName", c.getName());
            item.put("userId", a.getUserId());
            item.put("fullName", p != null ? p.getFullName() : (u != null ? u.getEmail() : "Mentor"));
            item.put("email", u != null ? u.getEmail() : null);
            item.put("currentJobRole", mp != null ? mp.getCurrentJobRole() : null);
            item.put("industry", mp != null ? mp.getIndustry() : null);
            item.put("skills", mp != null ? mp.getSkills() : null);
            item.put("verificationStatus", mp != null ? mp.getVerificationStatus() : "NONE");
            item.put("isActive", mp != null && !Boolean.FALSE.equals(mp.getIsActive()) && "VERIFIED".equalsIgnoreCase(mp.getVerificationStatus()));
            item.put("assignedByAdminId", a.getAssignedByAdminId());
            item.put("assignedAt", a.getAssignedAt());
            assigned.add(item);
        }
        return Map.of("community", c, "mentors", assigned);
    }

    @PostMapping("/communities/{communityId}/mentors")
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    public Map<String, Object> assignMentorToCommunity(
            @PathVariable String communityId,
            @RequestBody Map<String, Object> body
    ) {
        AuthenticatedUser admin = requireAdmin();
        Community c = communityRepository.findById(communityId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Community not found."));

        String userId = str(body.get("userId"));
        String email = str(body.get("email"));
        User targetUser = userId != null
                ? userRepository.findById(userId).orElse(null)
                : (email != null ? userRepository.findByEmailIgnoreCase(email).orElse(null) : null);
        if (targetUser == null) {
            throw new ApiException(HttpStatus.NOT_FOUND, "Target user was not found.");
        }
        if (!"ACTIVE".equalsIgnoreCase(targetUser.getStatus())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Target user account is not active.");
        }

        MentorProfile mp = mentorProfileRepository.findByUserId(targetUser.getId())
                .orElseThrow(() -> new ApiException(HttpStatus.BAD_REQUEST, "User must be registered as a Verified Mentor before being assigned to a community."));
        if (!"VERIFIED".equalsIgnoreCase(mp.getVerificationStatus()) || Boolean.FALSE.equals(mp.getIsActive())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Only active Verified Mentors can be assigned to a community.");
        }

        // Ensure active community membership exists as MEMBER without changing membership role semantics
        CommunityMembership membership = membershipRepository.findByCommunityIdAndUserId(communityId, targetUser.getId())
                .orElseGet(() -> {
                    CommunityMembership cm = new CommunityMembership();
                    cm.setCommunityId(communityId);
                    cm.setUserId(targetUser.getId());
                    cm.setRole("MEMBER");
                    cm.setStatus("ACTIVE");
                    return cm;
                });
        if (!"SUSPENDED".equalsIgnoreCase(membership.getStatus())) {
            membership.setStatus("ACTIVE");
            if (membership.getRole() == null || membership.getRole().isBlank()) {
                membership.setRole("MEMBER");
            }
            membershipRepository.save(membership);
        }

        CommunityMentorAssignment assignment = mentorAssignmentRepository.findByCommunityIdAndUserId(communityId, targetUser.getId())
                .orElseGet(CommunityMentorAssignment::new);
        assignment.setCommunityId(communityId);
        assignment.setUserId(targetUser.getId());
        assignment.setAssignedByAdminId(admin.getId());
        assignment.setStatus("ACTIVE");
        assignment.setAssignedAt(Instant.now());
        assignment = mentorAssignmentRepository.save(assignment);

        logModeration(communityId, admin.getId(), targetUser.getId(), "COMMUNITY_MENTOR_ASSIGNED", "MENTOR_ASSIGNMENT", assignment.getId(),
                "Assigned verified mentor to community " + c.getName());

        notificationService.createNotification(
                targetUser.getId(),
                null,
                "Mentor Verification",
                "Assigned as Community Mentor: " + c.getName(),
                "An administrator assigned you as a mentor for the " + c.getName() + " community. You can now publish posts and community messages there.",
                "COMMUNITY_MENTOR_ASSIGNED",
                communityId,
                admin.getId(),
                "Platform Administration"
        );

        return Map.of(
                "message", "Mentor assigned to " + c.getName(),
                "assignment", assignment,
                "mentor", toAdminMentorDto(mp)
        );
    }

    @DeleteMapping("/communities/{communityId}/mentors/{userId}")
    @Transactional
    public Map<String, Object> removeMentorFromCommunity(
            @PathVariable String communityId,
            @PathVariable String userId
    ) {
        AuthenticatedUser admin = requireAdmin();
        Community c = communityRepository.findById(communityId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Community not found."));
        CommunityMentorAssignment assignment = mentorAssignmentRepository.findByCommunityIdAndUserId(communityId, userId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Mentor assignment not found for this community."));

        assignment.setStatus("REMOVED");
        mentorAssignmentRepository.save(assignment);

        logModeration(communityId, admin.getId(), userId, "COMMUNITY_MENTOR_REMOVED", "MENTOR_ASSIGNMENT", assignment.getId(),
                "Removed mentor assignment from community " + c.getName());

        notificationService.createNotification(
                userId,
                null,
                "Mentor Verification",
                "Community Mentor Assignment Removed: " + c.getName(),
                "Your mentor assignment for " + c.getName() + " was removed by an administrator. Your membership and assignments in other communities remain unchanged.",
                "COMMUNITY_MENTOR_REMOVED",
                communityId,
                admin.getId(),
                "Platform Administration"
        );

        return Map.of("message", "Mentor assignment removed from " + c.getName(), "removed", true);
    }

    @DeleteMapping("/communities/{communityId}/members/{userId}")
    @Transactional
    public Map<String, Object> removeMemberImmediately(
            @PathVariable String communityId,
            @PathVariable String userId,
            @RequestParam(value = "reason", required = false) String reason
    ) {
        AuthenticatedUser admin = requireAdmin();
        Community c = communityRepository.findById(communityId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Community not found."));
        CommunityMembership m = membershipRepository.findByCommunityIdAndUserId(communityId, userId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Membership not found."));

        // Immediate single-community removal: preserves user account, other communities, and mentor verification
        m.setStatus("REMOVED");
        m = membershipRepository.save(m);

        String details = "Removed member from " + c.getName() + (reason != null && !reason.isBlank() ? ". Reason: " + reason : "");
        logModeration(communityId, admin.getId(), userId, "MEMBER_REMOVED", "MEMBERSHIP", m.getId(), details);

        notificationService.createNotification(
                userId,
                null,
                "Community",
                "Removed from " + c.getName(),
                "An administrator removed your membership from " + c.getName() + ". Your CareerBridge account and other communities remain unaffected.",
                "COMMUNITY_MODERATION",
                communityId,
                admin.getId(),
                "Platform Administration"
        );

        return Map.of("message", "Member removed immediately from " + c.getName(), "membership", m);
    }

    @PatchMapping("/communities/{communityId}/members/{userId}/status")
    @Transactional
    public Map<String, Object> suspendOrRestoreMember(
            @PathVariable String communityId,
            @PathVariable String userId,
            @RequestBody Map<String, Object> body
    ) {
        AuthenticatedUser admin = requireAdmin();
        Community c = communityRepository.findById(communityId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Community not found."));
        CommunityMembership m = membershipRepository.findByCommunityIdAndUserId(communityId, userId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Membership not found."));

        String action = str(body.get("action"));
        String statusInput = str(body.get("status"));
        String reason = str(body.get("reason"));
        String targetStatus;
        if ("SUSPEND".equalsIgnoreCase(action) || "SUSPENDED".equalsIgnoreCase(statusInput)) {
            targetStatus = "SUSPENDED";
            m.setSuspendedReason(reason != null ? reason : "Suspended by community administrator.");
        } else if ("RESTORE".equalsIgnoreCase(action) || "ACTIVE".equalsIgnoreCase(statusInput)) {
            targetStatus = "ACTIVE";
            m.setSuspendedReason(null);
        } else {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Specify action SUSPEND or RESTORE (status SUSPENDED or ACTIVE).");
        }
        m.setStatus(targetStatus);
        m = membershipRepository.save(m);

        String actionType = "SUSPENDED".equals(targetStatus) ? "MEMBER_SUSPENDED" : "MEMBER_RESTORED";
        logModeration(communityId, admin.getId(), userId, actionType, "MEMBERSHIP", m.getId(),
                actionType + " in " + c.getName() + (reason != null ? " (" + reason + ")" : ""));

        notificationService.createNotification(
                userId,
                null,
                "Community",
                "SUSPENDED".equals(targetStatus) ? "Community Access Suspended: " + c.getName() : "Community Access Restored: " + c.getName(),
                "SUSPENDED".equals(targetStatus)
                        ? "Your membership in " + c.getName() + " was suspended." + (m.getSuspendedReason() != null ? " Reason: " + m.getSuspendedReason() : "")
                        : "Your membership in " + c.getName() + " has been restored.",
                "COMMUNITY_MODERATION",
                communityId,
                admin.getId(),
                "Platform Administration"
        );

        return Map.of("message", "Member status updated to " + targetStatus, "membership", m);
    }

    // =========================================================================
    // 3. CONTENT MODERATION, REPORTS & AUDIT HISTORY
    // =========================================================================

    @GetMapping("/communities/reports")
    public Map<String, Object> listReports(@RequestParam(required = false) String status) {
        requireAdmin();
        List<CommunityContentReport> reports = status != null && !status.isBlank() && !"ALL".equalsIgnoreCase(status)
                ? reportRepository.findByStatusOrderByCreatedAtDesc(status.toUpperCase(Locale.ROOT))
                : reportRepository.findAllByOrderByCreatedAtDesc();

        List<Map<String, Object>> result = new ArrayList<>();
        for (CommunityContentReport r : reports) {
            Map<String, Object> item = new LinkedHashMap<>();
            item.put("id", r.getId());
            item.put("communityId", r.getCommunityId());
            item.put("communityName", r.getCommunityId() != null
                    ? communityRepository.findById(r.getCommunityId()).map(Community::getName).orElse("Community")
                    : "General");
            item.put("targetType", r.getTargetType());
            item.put("targetId", r.getTargetId());
            item.put("reporterId", r.getReporterId());
            item.put("reporterName", resolveName(r.getReporterId()));
            item.put("reason", r.getReason());
            item.put("status", r.getStatus());
            item.put("resolutionNotes", r.getResolutionNotes());
            item.put("createdAt", r.getCreatedAt());
            item.put("contentPreview", resolveContentPreview(r.getTargetType(), r.getTargetId()));
            result.add(item);
        }
        return Map.of("reports", result);
    }

    @PatchMapping("/communities/reports/{reportId}/resolve")
    @Transactional
    public Map<String, Object> resolveReport(@PathVariable String reportId, @RequestBody Map<String, Object> body) {
        AuthenticatedUser admin = requireAdmin();
        CommunityContentReport r = reportRepository.findById(reportId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Report not found."));

        String action = str(body.get("action"));
        String notes = str(body.get("notes"));
        if ("REMOVE_CONTENT".equalsIgnoreCase(action)) {
            moderateTarget(r.getCommunityId(), r.getTargetType(), r.getTargetId(), admin.getId(), notes);
            r.setStatus("RESOLVED_REMOVED");
        } else {
            r.setStatus("DISMISSED");
        }
        r.setResolvedBy(admin.getId());
        r.setResolutionNotes(notes);
        r = reportRepository.save(r);

        logModeration(r.getCommunityId(), admin.getId(), null, "REPORT_" + r.getStatus(),
                r.getTargetType(), r.getTargetId(), "Resolved report " + reportId + (notes != null ? ": " + notes : ""));
        return Map.of("message", "Report updated", "report", r);
    }

    @DeleteMapping("/communities/{communityId}/messages/{messageId}")
    @Transactional
    public Map<String, Object> moderateMessage(@PathVariable String communityId, @PathVariable String messageId) {
        AuthenticatedUser admin = requireAdmin();
        moderateTarget(communityId, "MESSAGE", messageId, admin.getId(), "Removed by administrator");
        return Map.of("message", "Message moderated and hidden.");
    }

    @DeleteMapping("/communities/{communityId}/attachments/{attachmentId}")
    @Transactional
    public Map<String, Object> moderateAttachment(@PathVariable String communityId, @PathVariable String attachmentId) {
        AuthenticatedUser admin = requireAdmin();
        moderateTarget(communityId, "ATTACHMENT", attachmentId, admin.getId(), "Inappropriate image removed by administrator");
        return Map.of("message", "Image removed by moderation.");
    }

    @DeleteMapping("/communities/{communityId}/posts/{postId}")
    @Transactional
    public Map<String, Object> moderatePost(@PathVariable String communityId, @PathVariable String postId) {
        AuthenticatedUser admin = requireAdmin();
        moderateTarget(communityId, "POST", postId, admin.getId(), "Post removed by administrator");
        return Map.of("message", "Post moderated.");
    }

    @DeleteMapping("/communities/{communityId}/comments/{commentId}")
    @Transactional
    public Map<String, Object> moderateComment(@PathVariable String communityId, @PathVariable String commentId) {
        AuthenticatedUser admin = requireAdmin();
        moderateTarget(communityId, "COMMENT", commentId, admin.getId(), "Comment removed by administrator");
        return Map.of("message", "Comment moderated.");
    }

    @GetMapping("/communities/moderation-logs")
    public Map<String, Object> listModerationLogs(@RequestParam(required = false) String communityId) {
        requireAdmin();
        List<CommunityModerationLog> logs = communityId != null && !communityId.isBlank()
                ? moderationLogRepository.findByCommunityIdOrderByCreatedAtDesc(communityId)
                : moderationLogRepository.findAllByOrderByCreatedAtDesc();

        List<Map<String, Object>> result = new ArrayList<>();
        for (CommunityModerationLog log : logs) {
            Map<String, Object> item = new LinkedHashMap<>();
            item.put("id", log.getId());
            item.put("communityId", log.getCommunityId());
            item.put("adminUserId", log.getAdminUserId());
            item.put("adminName", resolveName(log.getAdminUserId()));
            item.put("targetUserId", log.getTargetUserId());
            item.put("targetUserName", log.getTargetUserId() != null ? resolveName(log.getTargetUserId()) : null);
            item.put("actionType", log.getActionType());
            item.put("targetType", log.getTargetType());
            item.put("targetId", log.getTargetId());
            item.put("details", log.getDetails());
            item.put("createdAt", log.getCreatedAt());
            result.add(item);
        }
        return Map.of("logs", result);
    }

    // =========================================================================
    // 4. MENTOR APPLICATIONS, DIRECT ADDITION & VERIFICATION GOVERNANCE
    // =========================================================================

    @GetMapping({"/mentors/applications", "/mentor-applications"})
    public Map<String, Object> listMentorApplications(@RequestParam(required = false) String status) {
        requireAdmin();
        List<MentorProfile> list = status != null && !status.isBlank() && !"ALL".equalsIgnoreCase(status)
                ? mentorProfileRepository.findByVerificationStatusOrderByVerifiedAtDescCreatedAtDesc(status.toUpperCase(Locale.ROOT))
                : mentorProfileRepository.findAllByOrderByCreatedAtDesc();

        List<Map<String, Object>> result = new ArrayList<>();
        for (MentorProfile mp : list) {
            result.add(toAdminMentorDto(mp));
        }
        return Map.of("applications", result);
    }

    @GetMapping("/mentors")
    public Map<String, Object> listAllMentors(@RequestParam(required = false) String status) {
        requireAdmin();
        List<MentorProfile> list = status != null && !status.isBlank() && !"ALL".equalsIgnoreCase(status)
                ? mentorProfileRepository.findByVerificationStatusOrderByVerifiedAtDescCreatedAtDesc(status.toUpperCase(Locale.ROOT))
                : mentorProfileRepository.findAllByOrderByCreatedAtDesc();

        List<Map<String, Object>> result = new ArrayList<>();
        for (MentorProfile mp : list) {
            result.add(toAdminMentorDto(mp));
        }
        return Map.of("mentors", result);
    }

    @PostMapping("/mentors")
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    public Map<String, Object> addMentorDirectly(@RequestBody Map<String, Object> body) {
        AuthenticatedUser admin = requireAdmin();

        String userId = str(body.get("userId"));
        String email = str(body.get("email"));
        User targetUser = null;
        if (userId != null) {
            targetUser = userRepository.findById(userId).orElse(null);
        } else if (email != null) {
            targetUser = userRepository.findByEmailIgnoreCase(email).orElse(null);
        }
        if (targetUser == null) {
            throw new ApiException(HttpStatus.NOT_FOUND, "Existing CareerBridge user must be selected to add a mentor.");
        }

        String jobRole = str(body.get("currentJobRole"));
        String industry = str(body.get("industry"));
        String skills = str(body.get("skills"));
        String areas = str(body.get("mentorshipAreas"));
        String bio = str(body.get("bio"));
        if (jobRole == null || industry == null || skills == null || areas == null || bio == null) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Current job role, industry, skills, mentorship areas, and bio are required.");
        }

        int yearsExp = 0;
        if (body.get("yearsExperience") instanceof Number n) {
            yearsExp = Math.max(0, n.intValue());
        } else if (str(body.get("yearsExperience")) != null) {
            try {
                yearsExp = Math.max(0, Integer.parseInt(str(body.get("yearsExperience"))));
            } catch (NumberFormatException ignored) {
                yearsExp = 0;
            }
        }

        MentorProfile mp = mentorProfileRepository.findByUserId(targetUser.getId()).orElseGet(MentorProfile::new);
        mp.setUserId(targetUser.getId());
        mp.setCompanyName(str(body.get("companyName")));
        mp.setCurrentJobRole(jobRole);
        mp.setIndustry(industry);
        mp.setYearsExperience(yearsExp);
        mp.setSkills(skills);
        mp.setMentorshipAreas(areas);
        mp.setLanguages(str(body.get("languages")));
        mp.setBio(bio);
        mp.setLinkedinUrl(str(body.get("linkedinUrl")));
        mp.setSupportingInfo(str(body.get("supportingInfo")));
        String avail = str(body.get("availabilityStatus"));
        mp.setAvailabilityStatus(avail != null && Set.of("AVAILABLE", "BUSY", "UNAVAILABLE").contains(avail.toUpperCase(Locale.ROOT))
                ? avail.toUpperCase(Locale.ROOT)
                : "AVAILABLE");
        mp.setAvailabilityNotes(str(body.get("availabilityNotes")));
        mp.setVerificationStatus("VERIFIED");
        mp.setAddedMethod("ADMIN_DIRECT");
        mp.setAddedByAdminId(admin.getId());
        mp.setIsActive(true);
        mp.setRejectionReason(null);
        mp.setVerifiedAt(Instant.now());
        mp = mentorProfileRepository.save(mp);

        MentorVerificationHistory hist = new MentorVerificationHistory();
        hist.setMentorProfileId(mp.getId());
        hist.setUserId(mp.getUserId());
        hist.setAdminUserId(admin.getId());
        hist.setAction("ADMIN_DIRECT_ADDED");
        hist.setReason("Added directly as an active Verified Mentor by platform administration.");
        mentorHistoryRepository.save(hist);

        auditService.log(admin.getId(), "MENTOR_DIRECT_ADD",
                "Directly added existing user " + targetUser.getId() + " (" + targetUser.getEmail() + ") as Verified Mentor");

        notificationService.createNotification(
                targetUser.getId(),
                null,
                "Mentor Verification",
                "You Have Been Added as a Verified Mentor",
                "Platform administration added your profile as an active Verified Mentor (" + jobRole + "). You can now send mentor messages in communities and manage mentorship sessions.",
                "MENTOR_VERIFICATION",
                mp.getId(),
                admin.getId(),
                "Platform Administration"
        );

        return Map.of("message", "Verified mentor added directly.", "mentor", toAdminMentorDto(mp));
    }

    @PatchMapping("/mentors/{mentorProfileId}")
    @Transactional
    public Map<String, Object> updateMentorProfileByAdmin(
            @PathVariable String mentorProfileId,
            @RequestBody Map<String, Object> body
    ) {
        AuthenticatedUser admin = requireAdmin();
        MentorProfile mp = mentorProfileRepository.findById(mentorProfileId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Mentor profile not found."));

        if (body.containsKey("companyName")) mp.setCompanyName(str(body.get("companyName")));
        if (str(body.get("currentJobRole")) != null) mp.setCurrentJobRole(str(body.get("currentJobRole")));
        if (str(body.get("industry")) != null) mp.setIndustry(str(body.get("industry")));
        if (body.get("yearsExperience") instanceof Number n) mp.setYearsExperience(Math.max(0, n.intValue()));
        if (str(body.get("skills")) != null) mp.setSkills(str(body.get("skills")));
        if (str(body.get("mentorshipAreas")) != null) mp.setMentorshipAreas(str(body.get("mentorshipAreas")));
        if (body.containsKey("languages")) mp.setLanguages(str(body.get("languages")));
        if (str(body.get("bio")) != null) mp.setBio(str(body.get("bio")));
        if (body.containsKey("linkedinUrl")) mp.setLinkedinUrl(str(body.get("linkedinUrl")));
        if (str(body.get("availabilityStatus")) != null) {
            mp.setAvailabilityStatus(str(body.get("availabilityStatus")).toUpperCase(Locale.ROOT));
        }
        if (body.containsKey("availabilityNotes")) mp.setAvailabilityNotes(str(body.get("availabilityNotes")));
        mp = mentorProfileRepository.save(mp);

        auditService.log(admin.getId(), "MENTOR_UPDATED", "Updated mentor profile " + mp.getId());
        return Map.of("message", "Mentor details updated.", "mentor", toAdminMentorDto(mp));
    }

    @PatchMapping("/mentors/{mentorProfileId}/status")
    @Transactional
    public Map<String, Object> updateMentorStatus(
            @PathVariable String mentorProfileId,
            @RequestBody Map<String, Object> body
    ) {
        AuthenticatedUser admin = requireAdmin();
        MentorProfile mp = mentorProfileRepository.findById(mentorProfileId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Mentor profile not found."));

        String action = str(body.get("status") != null ? body.get("status") : body.get("action"));
        String reason = str(body.get("reason"));
        if (action == null) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Specify status ACTIVE, INACTIVE, SUSPEND, REVOKE, or VERIFY.");
        }
        String normalized = action.toUpperCase(Locale.ROOT);
        switch (normalized) {
            case "ACTIVE", "ACTIVATE", "VERIFY", "RESTORE" -> {
                mp.setIsActive(true);
                mp.setVerificationStatus("VERIFIED");
                if (mp.getVerifiedAt() == null) mp.setVerifiedAt(Instant.now());
                mp.setRejectionReason(null);
            }
            case "INACTIVE", "DEACTIVATE" -> {
                mp.setIsActive(false);
                mp.setRejectionReason(reason != null ? reason : "Mentor profile temporarily deactivated by administration.");
            }
            case "SUSPEND", "SUSPENDED" -> {
                mp.setIsActive(false);
                mp.setVerificationStatus("SUSPENDED");
                mp.setRejectionReason(reason != null ? reason : "Mentor privileges suspended.");
            }
            case "REVOKE", "REVOKED" -> {
                mp.setIsActive(false);
                mp.setVerificationStatus("REVOKED");
                mp.setRejectionReason(reason != null ? reason : "Mentor verification revoked by administration.");
            }
            default -> throw new ApiException(HttpStatus.BAD_REQUEST, "Invalid mentor status action: " + action);
        }
        mp = mentorProfileRepository.save(mp);

        MentorVerificationHistory hist = new MentorVerificationHistory();
        hist.setMentorProfileId(mp.getId());
        hist.setUserId(mp.getUserId());
        hist.setAdminUserId(admin.getId());
        hist.setAction(normalized);
        hist.setReason(reason);
        mentorHistoryRepository.save(hist);

        auditService.log(admin.getId(), "MENTOR_STATUS_" + normalized,
                "Mentor " + mp.getId() + " status updated (" + normalized + ", active=" + mp.getIsActive() + ")");

        notificationService.createNotification(
                mp.getUserId(),
                null,
                "Mentor Verification",
                "Mentor Status Update",
                Boolean.TRUE.equals(mp.getIsActive()) && "VERIFIED".equalsIgnoreCase(mp.getVerificationStatus())
                        ? "Your mentor profile is active and verified."
                        : "Your mentor privileges are currently inactive (" + mp.getVerificationStatus() + "). Your account and community memberships remain unaffected.",
                "MENTOR_VERIFICATION",
                mp.getId(),
                admin.getId(),
                "Platform Administration"
        );

        return Map.of("message", "Mentor status updated.", "mentor", toAdminMentorDto(mp));
    }

    @PatchMapping({"/mentors/{mentorProfileId}/decision", "/mentor-applications/{mentorProfileId}/decision"})
    @Transactional
    public Map<String, Object> decideMentorVerification(
            @PathVariable String mentorProfileId,
            @RequestBody Map<String, Object> body
    ) {
        AuthenticatedUser admin = requireAdmin();
        MentorProfile mp = mentorProfileRepository.findById(mentorProfileId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Mentor profile not found."));

        String decision = str(body.get("decision"));
        String reason = str(body.get("reason"));
        if (decision == null) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Decision is required (VERIFY, REJECT, SUSPEND, REVOKE, RESTORE).");
        }

        String normalized = decision.toUpperCase(Locale.ROOT);
        String nextStatus;
        switch (normalized) {
            case "VERIFY", "APPROVE", "RESTORE" -> {
                nextStatus = "VERIFIED";
                mp.setVerifiedAt(Instant.now());
                mp.setIsActive(true);
                mp.setRejectionReason(null);
            }
            case "REJECT" -> {
                if (reason == null) {
                    throw new ApiException(HttpStatus.BAD_REQUEST, "Please provide a reason when rejecting a mentor application.");
                }
                nextStatus = "REJECTED";
                mp.setIsActive(false);
                mp.setRejectionReason(reason);
            }
            case "SUSPEND" -> {
                nextStatus = "SUSPENDED";
                mp.setIsActive(false);
                mp.setRejectionReason(reason != null ? reason : "Mentor privileges suspended.");
            }
            case "REVOKE" -> {
                nextStatus = "REVOKED";
                mp.setIsActive(false);
                mp.setRejectionReason(reason != null ? reason : "Mentor verification revoked by administration.");
            }
            default -> throw new ApiException(HttpStatus.BAD_REQUEST, "Invalid mentor verification decision: " + decision);
        }

        mp.setVerificationStatus(nextStatus);
        mp = mentorProfileRepository.save(mp);

        MentorVerificationHistory hist = new MentorVerificationHistory();
        hist.setMentorProfileId(mp.getId());
        hist.setUserId(mp.getUserId());
        hist.setAdminUserId(admin.getId());
        hist.setAction(nextStatus);
        hist.setReason(reason);
        mentorHistoryRepository.save(hist);

        auditService.log(admin.getId(), "MENTOR_" + nextStatus,
                "Mentor status for user " + mp.getUserId() + " updated to " + nextStatus);

        notificationService.createNotification(
                mp.getUserId(),
                null,
                "Mentor Verification",
                "Mentor Application Update: " + nextStatus,
                switch (nextStatus) {
                    case "VERIFIED" -> "Congratulations! Your mentor verification is approved. Mentor management features are now active inside your Professional Portal.";
                    case "REJECTED" -> "Your mentor application was not approved. Reason: " + mp.getRejectionReason() + ". Your account and community memberships remain active.";
                    case "SUSPENDED", "REVOKED" -> "Your mentor privileges are now " + nextStatus.toLowerCase(Locale.ROOT) + ". Your account and community memberships remain unaffected.";
                    default -> "Mentor status updated to " + nextStatus;
                },
                "MENTOR_VERIFICATION",
                mp.getId(),
                admin.getId(),
                "Platform Administration"
        );

        return Map.of("message", "Mentor status updated to " + nextStatus, "mentorProfile", toAdminMentorDto(mp));
    }

    private Map<String, Object> toAdminMentorDto(MentorProfile mp) {
        Profile p = profileRepository.findByUserId(mp.getUserId()).orElse(null);
        User u = userRepository.findById(mp.getUserId()).orElse(null);
        Map<String, Object> item = new LinkedHashMap<>();
        item.put("id", mp.getId());
        item.put("userId", mp.getUserId());
        item.put("fullName", p != null ? p.getFullName() : (u != null ? u.getEmail() : "Candidate"));
        item.put("email", u != null ? u.getEmail() : null);
        item.put("isPlaced", p != null && Boolean.TRUE.equals(p.getIsPlaced()));
        item.put("placementEmployer", p != null ? p.getPlacementEmployer() : null);
        item.put("placementJobTitle", p != null ? p.getPlacementJobTitle() : null);
        item.put("companyName", mp.getCompanyName());
        item.put("currentJobRole", mp.getCurrentJobRole());
        item.put("industry", mp.getIndustry());
        item.put("yearsExperience", mp.getYearsExperience());
        item.put("skills", mp.getSkills());
        item.put("mentorshipAreas", mp.getMentorshipAreas());
        item.put("languages", mp.getLanguages());
        item.put("bio", mp.getBio());
        item.put("linkedinUrl", mp.getLinkedinUrl());
        item.put("supportingInfo", mp.getSupportingInfo());
        item.put("availabilityStatus", mp.getAvailabilityStatus());
        item.put("availabilityNotes", mp.getAvailabilityNotes());
        item.put("verificationStatus", mp.getVerificationStatus());
        item.put("addedMethod", mp.getAddedMethod());
        item.put("addedByAdminId", mp.getAddedByAdminId());
        item.put("isActive", !Boolean.FALSE.equals(mp.getIsActive()));
        item.put("resumeDocumentKey", mp.getResumeDocumentKey());
        item.put("resumeFilename", mp.getResumeFilename());
        item.put("rejectionReason", mp.getRejectionReason());
        item.put("verifiedAt", mp.getVerifiedAt());
        item.put("createdAt", mp.getCreatedAt());
        item.put("history", mentorHistoryRepository.findByUserIdOrderByCreatedAtDesc(mp.getUserId()));

        List<CommunityMentorAssignment> assignments =
                mentorAssignmentRepository.findByUserIdAndStatusOrderByAssignedAtDesc(mp.getUserId(), "ACTIVE");
        Map<String, String> communityNames = communityRepository.findAll().stream()
                .collect(Collectors.toMap(Community::getId, Community::getName, (a, b) -> a));
        List<Map<String, Object>> assignedCommunities = assignments.stream().map(a -> {
            Map<String, Object> cm = new LinkedHashMap<>();
            cm.put("id", a.getId());
            cm.put("communityId", a.getCommunityId());
            cm.put("communityName", communityNames.getOrDefault(a.getCommunityId(), a.getCommunityId()));
            cm.put("assignedAt", a.getAssignedAt());
            return cm;
        }).toList();
        item.put("assignedCommunities", assignedCommunities);
        item.put("assignedCommunityIds", assignments.stream().map(CommunityMentorAssignment::getCommunityId).toList());
        return item;
    }

    // =========================================================================
    // HELPERS
    // =========================================================================

    private AuthenticatedUser requireAdmin() {
        AuthenticatedUser current = SecurityUtils.requireCurrentUser();
        if (!"ADMIN".equalsIgnoreCase(current.getRole())) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Administrator privileges required.");
        }
        return current;
    }

    private void moderateTarget(String communityId, String targetType, String targetId, String adminId, String details) {
        String type = targetType != null ? targetType.toUpperCase(Locale.ROOT) : "";
        String targetOwnerId = null;
        switch (type) {
            case "POST" -> {
                CommunityPost post = postRepository.findById(targetId)
                        .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Post not found."));
                post.setIsModerated(true);
                postRepository.save(post);
                targetOwnerId = post.getUserId();
            }
            case "COMMENT" -> {
                PostComment c = commentRepository.findById(targetId)
                        .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Comment not found."));
                c.setIsModerated(true);
                commentRepository.save(c);
                targetOwnerId = c.getUserId();
            }
            case "MESSAGE" -> {
                CommunityMessage m = messageRepository.findById(targetId)
                        .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Message not found."));
                m.setIsModerated(true);
                m.setStatus("DELETED");
                m.setContent("Removed by moderation.");
                messageRepository.save(m);
                targetOwnerId = m.getSenderId();
            }
            case "ATTACHMENT" -> {
                CommunityMessageAttachment att = attachmentRepository.findById(targetId)
                        .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Attachment not found."));
                att.setIsModerated(true);
                attachmentRepository.save(att);
                accessAndMediaService.deletePrivateFile("community-media", att.getStorageKey());
                targetOwnerId = att.getUploaderId();
            }
            default -> throw new ApiException(HttpStatus.BAD_REQUEST, "Unsupported moderation target type: " + targetType);
        }
        logModeration(communityId, adminId, targetOwnerId, type + "_MODERATED", type, targetId, details);
    }

    private String resolveContentPreview(String targetType, String targetId) {
        if (targetType == null || targetId == null) return "";
        return switch (targetType.toUpperCase(Locale.ROOT)) {
            case "POST" -> postRepository.findById(targetId).map(p -> p.getTitle() + " - " + p.getContent()).orElse("(removed)");
            case "COMMENT" -> commentRepository.findById(targetId).map(PostComment::getContent).orElse("(removed)");
            case "MESSAGE" -> messageRepository.findById(targetId).map(CommunityMessage::getContent).orElse("(removed)");
            case "ATTACHMENT" -> attachmentRepository.findById(targetId).map(CommunityMessageAttachment::getOriginalFilename).orElse("(removed)");
            default -> "";
        };
    }

    private void logModeration(String communityId, String adminId, String targetUserId, String actionType, String targetType, String targetId, String details) {
        CommunityModerationLog log = new CommunityModerationLog();
        log.setCommunityId(communityId);
        log.setAdminUserId(adminId);
        log.setTargetUserId(targetUserId);
        log.setActionType(actionType);
        log.setTargetType(targetType);
        log.setTargetId(targetId);
        log.setDetails(details);
        moderationLogRepository.save(log);
        auditService.log(adminId, actionType, details);
    }

    private String resolveName(String userId) {
        return profileRepository.findByUserId(userId)
                .map(Profile::getFullName)
                .filter(n -> n != null && !n.isBlank())
                .orElse("Member");
    }

    private boolean containsIgnoreCase(String field, String needle) {
        return field != null && field.toLowerCase(Locale.ROOT).contains(needle);
    }

    private String str(Object o) {
        if (o == null) return null;
        String s = o.toString().trim();
        return s.isEmpty() ? null : s;
    }
}
