package com.careerbridge.community;

import com.careerbridge.admin.AuditService;
import com.careerbridge.common.JsonUtils;
import com.careerbridge.config.ApiException;
import com.careerbridge.mentorship.MentorProfile;
import com.careerbridge.mentorship.MentorProfileRepository;
import com.careerbridge.notifications.NotificationService;
import com.careerbridge.profiles.Profile;
import com.careerbridge.profiles.ProfileRepository;
import com.careerbridge.security.AuthenticatedUser;
import com.careerbridge.security.SecurityUtils;
import com.careerbridge.users.User;
import com.careerbridge.users.UserRepository;
import org.springframework.http.CacheControl;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.messaging.simp.SimpMessagingTemplate;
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

import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Collection;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.concurrent.TimeUnit;
import java.util.stream.Collectors;

@RestController
@RequestMapping("/api/communities")
public class CommunitiesDirectoryAndContentController {

    private static final int MAX_MESSAGE_LENGTH = 4000;
    private static final int MAX_ATTACHMENTS_PER_UPLOAD = 5;

    private final CommunityRepository communityRepository;
    private final CommunityMembershipRepository membershipRepository;
    private final CommunityMentorAssignmentRepository mentorAssignmentRepository;
    private final CommunityPostRepository postRepository;
    private final PostCommentRepository commentRepository;
    private final CommunityEventRepository eventRepository;
    private final CommunityEventRegistrationRepository eventRegistrationRepository;
    private final CommunityResourceRepository resourceRepository;
    private final CommunityMessageRepository messageRepository;
    private final CommunityMessageAttachmentRepository attachmentRepository;
    private final CommunityMessageReadRepository readRepository;
    private final CommunityMessageReactionRepository reactionRepository;
    private final CommunityContentReportRepository reportRepository;
    private final ProfileRepository profileRepository;
    private final UserRepository userRepository;
    private final MentorProfileRepository mentorProfileRepository;
    private final CommunityAccessAndMediaService accessAndMediaService;
    private final NotificationService notificationService;
    private final SimpMessagingTemplate messagingTemplate;
    private final AuditService auditService;
    private final JsonUtils jsonUtils;

    public CommunitiesDirectoryAndContentController(
            CommunityRepository communityRepository,
            CommunityMembershipRepository membershipRepository,
            CommunityMentorAssignmentRepository mentorAssignmentRepository,
            CommunityPostRepository postRepository,
            PostCommentRepository commentRepository,
            CommunityEventRepository eventRepository,
            CommunityEventRegistrationRepository eventRegistrationRepository,
            CommunityResourceRepository resourceRepository,
            CommunityMessageRepository messageRepository,
            CommunityMessageAttachmentRepository attachmentRepository,
            CommunityMessageReadRepository readRepository,
            CommunityMessageReactionRepository reactionRepository,
            CommunityContentReportRepository reportRepository,
            ProfileRepository profileRepository,
            UserRepository userRepository,
            MentorProfileRepository mentorProfileRepository,
            CommunityAccessAndMediaService accessAndMediaService,
            NotificationService notificationService,
            SimpMessagingTemplate messagingTemplate,
            AuditService auditService,
            JsonUtils jsonUtils
    ) {
        this.communityRepository = communityRepository;
        this.membershipRepository = membershipRepository;
        this.mentorAssignmentRepository = mentorAssignmentRepository;
        this.postRepository = postRepository;
        this.commentRepository = commentRepository;
        this.eventRepository = eventRepository;
        this.eventRegistrationRepository = eventRegistrationRepository;
        this.resourceRepository = resourceRepository;
        this.messageRepository = messageRepository;
        this.attachmentRepository = attachmentRepository;
        this.readRepository = readRepository;
        this.reactionRepository = reactionRepository;
        this.reportRepository = reportRepository;
        this.profileRepository = profileRepository;
        this.userRepository = userRepository;
        this.mentorProfileRepository = mentorProfileRepository;
        this.accessAndMediaService = accessAndMediaService;
        this.notificationService = notificationService;
        this.messagingTemplate = messagingTemplate;
        this.auditService = auditService;
        this.jsonUtils = jsonUtils;
    }

    // =========================================================================
    // 1. COMMUNITY DIRECTORY & DETAILS
    // =========================================================================

    @GetMapping
    public Map<String, Object> listCommunities(
            @RequestParam(required = false) String search,
            @RequestParam(required = false) String category
    ) {
        AuthenticatedUser current = SecurityUtils.requireCurrentUser();
        accessAndMediaService.requireModuleOptIn(current);

        boolean isAdmin = "ADMIN".equalsIgnoreCase(current.getRole());
        List<Community> raw = isAdmin
                ? communityRepository.findAllByOrderByCreatedAtAsc()
                : communityRepository.findByStatusOrderByCreatedAtAsc("ACTIVE");

        String q = search != null ? search.trim().toLowerCase(Locale.ROOT) : "";
        String cat = category != null ? category.trim() : "";

        Map<String, CommunityMembership> myMemberships = membershipRepository
                .findByUserIdAndStatusOrderByJoinedAtDesc(current.getId(), "ACTIVE")
                .stream().collect(Collectors.toMap(CommunityMembership::getCommunityId, m -> m, (a, b) -> a));

        List<Map<String, Object>> result = new ArrayList<>();
        for (Community c : raw) {
            if (!cat.isBlank() && !"ALL".equalsIgnoreCase(cat) && !cat.equalsIgnoreCase(c.getCategory())) {
                continue;
            }
            if (!q.isEmpty() && !containsIgnoreCase(c.getName(), q)
                    && !containsIgnoreCase(c.getDescription(), q)
                    && !containsIgnoreCase(c.getCategory(), q)) {
                continue;
            }
            CommunityMembership existing = membershipRepository.findByCommunityIdAndUserId(c.getId(), current.getId()).orElse(null);
            result.add(toCommunityDto(c, myMemberships.containsKey(c.getId()), existing, current.getId()));
        }
        return Map.of("communities", result);
    }

    @GetMapping("/{communityId}")
    public Map<String, Object> getCommunity(@PathVariable String communityId) {
        AuthenticatedUser current = SecurityUtils.requireCurrentUser();
        accessAndMediaService.requireModuleOptIn(current);
        Community c = accessAndMediaService.requireCommunity(communityId, true, current);
        CommunityMembership m = membershipRepository.findByCommunityIdAndUserId(communityId, current.getId()).orElse(null);
        boolean isActive = m != null && "ACTIVE".equalsIgnoreCase(m.getStatus());
        return Map.of("community", toCommunityDto(c, isActive, m, current.getId()));
    }

    @GetMapping("/{communityId}/cover")
    public ResponseEntity<byte[]> getCommunityCover(@PathVariable String communityId) {
        Community c = communityRepository.findById(communityId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Community not found."));
        if (c.getCoverImageKey() == null || c.getCoverImageKey().isBlank()) {
            throw new ApiException(HttpStatus.NOT_FOUND, "No cover image stored for this community.");
        }
        byte[] bytes = accessAndMediaService.readPrivateBytes("community-covers", c.getCoverImageKey());
        String keyLower = c.getCoverImageKey().toLowerCase(Locale.ROOT);
        MediaType mt = keyLower.endsWith(".png") ? MediaType.IMAGE_PNG
                : (keyLower.endsWith(".webp") ? MediaType.parseMediaType("image/webp")
                : (keyLower.endsWith(".gif") ? MediaType.IMAGE_GIF : MediaType.IMAGE_JPEG));
        return ResponseEntity.ok()
                .contentType(mt)
                .cacheControl(CacheControl.maxAge(10, TimeUnit.MINUTES).cachePrivate())
                .body(bytes);
    }

    // =========================================================================
    // 2. MEMBERSHIP (IMMEDIATE JOIN / LEAVE - ZERO APPROVAL)
    // =========================================================================

    @PostMapping("/{communityId}/join")
    @Transactional
    public Map<String, Object> joinCommunity(
            @PathVariable String communityId,
            @RequestBody(required = false) Map<String, Object> body
    ) {
        AuthenticatedUser current = SecurityUtils.requireCurrentUser();
        accessAndMediaService.requireModuleOptIn(current);
        if (body != null) {
            String requestedRole = str(body.get("role"));
            if (requestedRole != null && !"MEMBER".equalsIgnoreCase(requestedRole)) {
                throw new ApiException(HttpStatus.FORBIDDEN, "Members cannot self-assign or request mentor/admin roles when joining a community.");
            }
            if (Boolean.TRUE.equals(body.get("asMentor")) || Boolean.TRUE.equals(body.get("requestMentor"))) {
                throw new ApiException(HttpStatus.FORBIDDEN, "Mentor assignments must be granted per community by an administrator.");
            }
        }
        Community c = accessAndMediaService.requireCommunity(communityId, false, current);

        CommunityMembership membership = membershipRepository.findByCommunityIdAndUserId(communityId, current.getId())
                .orElseGet(() -> {
                    CommunityMembership cm = new CommunityMembership();
                    cm.setCommunityId(communityId);
                    cm.setUserId(current.getId());
                    cm.setRole("MEMBER");
                    return cm;
                });

        if ("SUSPENDED".equalsIgnoreCase(membership.getStatus())) {
            String reason = membership.getSuspendedReason() != null ? " Reason: " + membership.getSuspendedReason() : "";
            throw new ApiException(HttpStatus.FORBIDDEN, "Your access to this community has been suspended by an administrator." + reason);
        }

        // Joining a community strictly assigns MEMBER role and never modifies mentor assignments.
        membership.setRole("MEMBER");
        membership.setStatus("ACTIVE");
        membership.setJoinedAt(Instant.now());
        membership = membershipRepository.save(membership);

        return Map.of(
                "message", "Joined " + c.getName() + " successfully.",
                "membership", membership,
                "community", toCommunityDto(c, true, membership, current.getId())
        );
    }

    @DeleteMapping("/{communityId}/leave")
    @Transactional
    public Map<String, Object> leaveCommunity(@PathVariable String communityId) {
        AuthenticatedUser current = SecurityUtils.requireCurrentUser();
        Community c = accessAndMediaService.requireCommunity(communityId, true, current);
        CommunityMembership membership = membershipRepository.findByCommunityIdAndUserId(communityId, current.getId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "You are not a member of this community."));
        if ("SUSPENDED".equalsIgnoreCase(membership.getStatus())) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Suspended memberships cannot self-reset without administrator restoration.");
        }
        membership.setStatus("REMOVED");
        membershipRepository.save(membership);
        return Map.of(
                "message", "Left " + c.getName(),
                "community", toCommunityDto(c, false, membership, current.getId())
        );
    }

    @GetMapping("/{communityId}/members")
    public Map<String, Object> listMembers(
            @PathVariable String communityId,
            @RequestParam(required = false) String search,
            @RequestParam(defaultValue = "false") boolean mentorOnly
    ) {
        AuthenticatedUser current = SecurityUtils.requireCurrentUser();
        accessAndMediaService.requireCommunity(communityId, true, current);
        accessAndMediaService.requireActiveMember(communityId, current, true);

        boolean isAdmin = "ADMIN".equalsIgnoreCase(current.getRole());
        List<CommunityMembership> active = membershipRepository.findByCommunityIdAndStatusOrderByJoinedAtDesc(communityId, "ACTIVE");
        List<String> userIds = active.stream().map(CommunityMembership::getUserId).distinct().toList();
        Map<String, Profile> profiles = userIds.isEmpty() ? Map.of()
                : profileRepository.findByUserIdIn(userIds).stream().collect(Collectors.toMap(Profile::getUserId, p -> p, (a, b) -> a));
        Map<String, MentorProfile> mentors = mentorProfileRepository.findAll().stream()
                .collect(Collectors.toMap(MentorProfile::getUserId, m -> m, (a, b) -> a));

        String q = search != null ? search.trim().toLowerCase(Locale.ROOT) : "";
        List<Map<String, Object>> result = new ArrayList<>();
        for (CommunityMembership m : active) {
            Profile p = profiles.get(m.getUserId());
            MentorProfile mp = mentors.get(m.getUserId());
            boolean isAssignedMentor = accessAndMediaService.isAssignedMentorInCommunity(communityId, m.getUserId());
            if (mentorOnly && !isAssignedMentor) continue;

            String fullName = p != null ? p.getFullName() : "Member";
            String headline = p != null && p.getHeadline() != null ? p.getHeadline() : "";
            String privacy = p != null && p.getProfileVisibility() != null ? p.getProfileVisibility() : "EMPLOYERS_ONLY";
            boolean hideExtraDetails = "PRIVATE".equalsIgnoreCase(privacy) && !isAdmin && !m.getUserId().equals(current.getId());

            if (!q.isEmpty() && !containsIgnoreCase(fullName, q) && !(hideExtraDetails ? false : containsIgnoreCase(headline, q))) {
                continue;
            }

            Map<String, Object> item = new LinkedHashMap<>();
            item.put("id", m.getId());
            item.put("userId", m.getUserId());
            item.put("fullName", fullName);
            item.put("headline", hideExtraDetails ? "Private member profile" : headline);
            item.put("industry", hideExtraDetails ? null : (mp != null ? mp.getIndustry() : (p != null ? p.getPreviousIndustry() : null)));
            item.put("role", isAssignedMentor ? "MENTOR" : m.getRole());
            item.put("communityRole", isAssignedMentor ? "MENTOR" : "MEMBER");
            item.put("status", m.getStatus());
            item.put("joinedAt", m.getJoinedAt());
            item.put("profileVisibility", privacy);
            item.put("isVerifiedMentor", isAssignedMentor);
            item.put("isAssignedMentor", isAssignedMentor);
            item.put("mentorJobRole", isAssignedMentor && mp != null ? mp.getCurrentJobRole() : null);
            result.add(item);
        }
        return Map.of("members", result);
    }

    // =========================================================================
    // 3. DISCUSSIONS (POSTS, COMMENTS, REPLIES, REACTIONS, IMAGES, REPORTS)
    // =========================================================================

    @GetMapping("/{communityId}/posts")
    public Map<String, Object> listCommunityPosts(
            @PathVariable String communityId,
            @RequestParam(required = false) String category,
            @RequestParam(required = false) String search
    ) {
        AuthenticatedUser current = SecurityUtils.requireCurrentUser();
        accessAndMediaService.requireCommunity(communityId, true, current);
        accessAndMediaService.requireActiveMember(communityId, current, true);

        List<CommunityPost> raw = postRepository.findByCommunityIdOrderByCreatedAtDesc(communityId);
        String q = search != null ? search.trim().toLowerCase(Locale.ROOT) : "";

        List<String> postIds = raw.stream().map(CommunityPost::getId).toList();
        Map<String, List<CommunityMessageAttachment>> attsByPost = postIds.isEmpty() ? Map.of()
                : attachmentRepository.findByPostIdIn(postIds).stream()
                .filter(a -> !Boolean.TRUE.equals(a.getIsModerated()))
                .collect(Collectors.groupingBy(CommunityMessageAttachment::getPostId));

        List<Map<String, Object>> result = new ArrayList<>();
        for (CommunityPost post : raw) {
            if (Boolean.TRUE.equals(post.getIsModerated())) continue;
            if (category != null && !category.isBlank() && !"ALL".equalsIgnoreCase(category)
                    && !category.equalsIgnoreCase(post.getCategory())) {
                continue;
            }
            if (!q.isEmpty() && !containsIgnoreCase(post.getTitle(), q) && !containsIgnoreCase(post.getContent(), q)) {
                continue;
            }
            result.add(toPostDto(post, attsByPost.getOrDefault(post.getId(), List.of()), current.getId()));
        }
        return Map.of("posts", result);
    }

    @PostMapping("/{communityId}/posts")
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    public Map<String, Object> createCommunityPost(
            @PathVariable String communityId,
            @RequestBody Map<String, Object> body
    ) {
        AuthenticatedUser current = SecurityUtils.requireCurrentUser();
        Community community = accessAndMediaService.requireCommunity(communityId, false, current);
        accessAndMediaService.requireCommunityPosterOrAdmin(communityId, current, "CREATE_COMMUNITY_POST:" + communityId);

        String title = str(body.get("title"));
        String content = str(body.get("content"));
        String category = str(body.get("category")) != null ? str(body.get("category")) : "DISCUSSION";
        if (title == null || content == null) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Post title and content are required.");
        }

        List<String> attIds = extractStringList(body.get("attachmentIds"));
        CommunityPost post = new CommunityPost();
        post.setUserId(current.getId());
        post.setCommunityId(communityId);
        post.setCategory(category);
        post.setTitle(title);
        post.setContent(content);
        if (!attIds.isEmpty()) {
            post.setImageAttachmentIdsJson(jsonUtils.toJson(attIds));
        }
        final CommunityPost savedPost = postRepository.save(post);

        List<CommunityMessageAttachment> linkedAtts = new ArrayList<>();
        for (String attId : attIds) {
            attachmentRepository.findById(attId).ifPresent(att -> {
                if (communityId.equals(att.getCommunityId()) && current.getId().equals(att.getUploaderId())) {
                    att.setPostId(savedPost.getId());
                    linkedAtts.add(attachmentRepository.save(att));
                }
            });
        }

        // Notify active members of new discussion post
        String senderName = resolveFullName(current.getId());
        notifyActiveCommunityMembers(
                communityId,
                current.getId(),
                "Community",
                "New post in " + community.getName(),
                senderName + " shared: " + title,
                "COMMUNITY_POST",
                savedPost.getId(),
                current.getId(),
                senderName
        );

        auditService.log(current.getId(), "COMMUNITY_POST_CREATED",
                "Verified mentor published post " + savedPost.getId() + " in community " + communityId);
        return Map.of("message", "Post published", "post", toPostDto(savedPost, linkedAtts, current.getId()));
    }

    @PostMapping("/{communityId}/posts/{postId}/comments")
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    public Map<String, Object> createCommentOrReply(
            @PathVariable String communityId,
            @PathVariable String postId,
            @RequestBody Map<String, Object> body
    ) {
        AuthenticatedUser current = SecurityUtils.requireCurrentUser();
        Community community = accessAndMediaService.requireCommunity(communityId, false, current);
        accessAndMediaService.requireCommunityPosterOrAdmin(communityId, current, "CREATE_COMMUNITY_COMMENT:" + communityId);

        CommunityPost post = postRepository.findById(postId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Post not found."));
        if (!communityId.equals(post.getCommunityId())) {
            throw new ApiException(HttpStatus.NOT_FOUND, "Post does not belong to this community.");
        }

        String content = str(body.get("content"));
        if (content == null) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Comment content is required.");
        }
        String parentCommentId = str(body.get("parentCommentId"));

        PostComment comment = new PostComment();
        comment.setPostId(postId);
        comment.setUserId(current.getId());
        comment.setParentCommentId(parentCommentId);
        comment.setContent(content);
        comment = commentRepository.save(comment);

        String commenterName = resolveFullName(current.getId());
        if (!current.getId().equals(post.getUserId()) && accessAndMediaService.isActiveMember(communityId, post.getUserId())) {
            notificationService.createNotification(
                    post.getUserId(),
                    null,
                    "Community",
                    "New comment on your post in " + community.getName(),
                    commenterName + ": " + truncate(content, 100),
                    "COMMUNITY_COMMENT",
                    postId,
                    current.getId(),
                    commenterName
            );
        }

        Map<String, Object> cm = toCommentDto(comment, communityId);
        auditService.log(current.getId(), "COMMUNITY_COMMENT_CREATED",
                "Verified mentor added comment " + comment.getId() + " on post " + postId + " in community " + communityId);
        return Map.of("message", "Comment added", "comment", cm);
    }

    @PostMapping("/{communityId}/posts/{postId}/reactions")
    @Transactional
    public Map<String, Object> togglePostReaction(
            @PathVariable String communityId,
            @PathVariable String postId,
            @RequestBody(required = false) Map<String, Object> body
    ) {
        AuthenticatedUser current = SecurityUtils.requireCurrentUser();
        accessAndMediaService.requireCommunity(communityId, false, current);
        accessAndMediaService.requireCommunityPosterOrAdmin(communityId, current, "REACT_COMMUNITY_POST:" + communityId);

        CommunityPost post = postRepository.findById(postId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Post not found."));
        if (!communityId.equals(post.getCommunityId())) {
            throw new ApiException(HttpStatus.NOT_FOUND, "Post not found in this community.");
        }

        String emoji = str(body != null ? body.get("emoji") : null);
        if (emoji == null) emoji = "HEART";

        Map<String, List<String>> reactionsMap = parseReactionsJson(post.getReactionsJson());
        List<String> usersForEmoji = new ArrayList<>(reactionsMap.getOrDefault(emoji, List.of()));
        if (usersForEmoji.contains(current.getId())) {
            usersForEmoji.remove(current.getId());
        } else {
            usersForEmoji.add(current.getId());
        }
        reactionsMap.put(emoji, usersForEmoji);
        post.setReactionsJson(jsonUtils.toJson(reactionsMap));
        int totalLikes = reactionsMap.values().stream().mapToInt(List::size).sum();
        post.setLikesCount(totalLikes);
        postRepository.save(post);

        return Map.of(
                "likesCount", post.getLikesCount(),
                "reactions", buildReactionSummary(reactionsMap, current.getId())
        );
    }

    @PostMapping("/{communityId}/reports")
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    public Map<String, Object> reportCommunityContent(
            @PathVariable String communityId,
            @RequestBody Map<String, Object> body
    ) {
        AuthenticatedUser current = SecurityUtils.requireCurrentUser();
        Community community = accessAndMediaService.requireCommunity(communityId, true, current);
        accessAndMediaService.requireActiveMember(communityId, current, true);

        String targetType = str(body.get("targetType"));
        String targetId = str(body.get("targetId"));
        String reason = str(body.get("reason"));
        if (targetType == null || targetId == null || reason == null) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "targetType, targetId, and reason are required.");
        }
        String normalizedType = targetType.toUpperCase(Locale.ROOT);
        if (!Set.of("POST", "COMMENT", "MESSAGE", "ATTACHMENT").contains(normalizedType)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "targetType must be POST, COMMENT, MESSAGE, or ATTACHMENT.");
        }

        CommunityContentReport report = new CommunityContentReport();
        report.setCommunityId(communityId);
        report.setTargetType(normalizedType);
        report.setTargetId(targetId);
        report.setReporterId(current.getId());
        report.setReason(reason);
        report.setStatus("PENDING");
        report = reportRepository.save(report);

        if ("POST".equals(normalizedType)) {
            postRepository.findById(targetId).ifPresent(p -> {
                p.setIsReported(true);
                p.setReportReason(reason);
                postRepository.save(p);
            });
        }

        notifyAdmins("Reported Issues", "Community Content Reported (" + community.getName() + ")",
                "A " + normalizedType.toLowerCase(Locale.ROOT) + " was reported for moderation review: " + truncate(reason, 120),
                report.getId(), current.getId(), resolveFullName(current.getId()));

        return Map.of("message", "Content reported to administration.", "report", report);
    }

    // =========================================================================
    // 4. COMMUNITY GROUP CHAT & PRIVATE IMAGE SHARING
    // =========================================================================

    @GetMapping("/{communityId}/messages")
    public Map<String, Object> listMessages(
            @PathVariable String communityId,
            @RequestParam(required = false) String search,
            @RequestParam(defaultValue = "1") int page,
            @RequestParam(defaultValue = "50") int limit
    ) {
        AuthenticatedUser current = SecurityUtils.requireCurrentUser();
        accessAndMediaService.requireCommunity(communityId, true, current);
        accessAndMediaService.requireActiveMember(communityId, current, true);

        List<CommunityMessage> all = messageRepository.findByCommunityIdOrderByCreatedAtAsc(communityId)
                .stream()
                .filter(m -> !Boolean.TRUE.equals(m.getIsModerated()))
                .toList();

        String q = search != null ? search.trim().toLowerCase(Locale.ROOT) : "";
        List<CommunityMessage> filtered = q.isEmpty()
                ? all
                : all.stream().filter(m -> !"DELETED".equalsIgnoreCase(m.getStatus()) && containsIgnoreCase(m.getContent(), q)).toList();

        int safeLimit = Math.max(1, Math.min(100, limit));
        int safePage = Math.max(1, page);
        int total = filtered.size();
        // Page 1 shows the latest slice, higher pages load older history
        int endIdx = Math.max(0, total - (safePage - 1) * safeLimit);
        int startIdx = Math.max(0, endIdx - safeLimit);
        List<CommunityMessage> slice = filtered.subList(startIdx, endIdx);

        List<Map<String, Object>> messageDtos = toMessageDtos(slice, current.getId(), all);
        CommunityMessageRead myRead = readRepository.findByCommunityIdAndUserId(communityId, current.getId()).orElse(null);
        long readReceiptUsersCount = readRepository.findByCommunityId(communityId).stream()
                .filter(r -> !r.getUserId().equals(current.getId()))
                .count();

        return Map.of(
                "messages", messageDtos,
                "lastReadMessageId", myRead != null && myRead.getLastReadMessageId() != null ? myRead.getLastReadMessageId() : "",
                "readReceiptUsersCount", readReceiptUsersCount,
                "pagination", Map.of(
                        "total", total,
                        "page", safePage,
                        "limit", safeLimit,
                        "hasMore", startIdx > 0
                )
        );
    }

    @PostMapping("/{communityId}/messages")
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    public Map<String, Object> sendMessage(
            @PathVariable String communityId,
            @RequestBody Map<String, Object> body
    ) {
        AuthenticatedUser current = SecurityUtils.requireCurrentUser();
        Community community = accessAndMediaService.requireCommunity(communityId, false, current);
        accessAndMediaService.requireCommunityPosterOrAdmin(communityId, current, "SEND_GROUP_MESSAGE:" + communityId);

        String content = body.get("content") != null ? body.get("content").toString().trim() : "";
        List<String> attachmentIds = extractStringList(body.get("attachmentIds"));
        String replyToMessageId = str(body.get("replyToMessageId"));

        if (content.isEmpty() && attachmentIds.isEmpty()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Message content or image attachment is required.");
        }
        if (content.length() > MAX_MESSAGE_LENGTH) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Message exceeds maximum length of " + MAX_MESSAGE_LENGTH + " characters.");
        }
        if (replyToMessageId != null) {
            CommunityMessage replied = messageRepository.findById(replyToMessageId).orElse(null);
            if (replied == null || !communityId.equals(replied.getCommunityId())) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "Reply target message does not belong to this community.");
            }
        }

        CommunityMessage msg = new CommunityMessage();
        msg.setCommunityId(communityId);
        msg.setSenderId(current.getId());
        msg.setContent(content.isEmpty() ? "" : content);
        msg.setReplyToMessageId(replyToMessageId);
        msg.setStatus("SENT");
        msg = messageRepository.save(msg);

        for (String attId : attachmentIds) {
            CommunityMessage finalMsg = msg;
            attachmentRepository.findById(attId).ifPresent(att -> {
                if (communityId.equals(att.getCommunityId()) && current.getId().equals(att.getUploaderId())) {
                    att.setMessageId(finalMsg.getId());
                    attachmentRepository.save(att);
                }
            });
        }

        upsertReadReceipt(communityId, current.getId(), msg.getId());

        Map<String, Object> dto = toMessageDtos(List.of(msg), current.getId(), List.of()).get(0);
        broadcastCommunityEvent(communityId, "MESSAGE_CREATED", dto);

        // Notify community members + specific reply target
        String senderName = resolveFullName(current.getId());
        String preview = content.isEmpty() ? "[Shared image attachment]" : truncate(content, 90);
        if (replyToMessageId != null) {
            CommunityMessage replied = messageRepository.findById(replyToMessageId).orElse(null);
            if (replied != null && !replied.getSenderId().equals(current.getId())
                    && accessAndMediaService.isActiveMember(communityId, replied.getSenderId())) {
                notificationService.createNotification(
                        replied.getSenderId(),
                        null,
                        "Group Chat",
                        "Reply in " + community.getName(),
                        senderName + " replied to your message: " + preview,
                        "COMMUNITY_CHAT_REPLY",
                        communityId,
                        current.getId(),
                        senderName
                );
            }
        }
        notifyActiveCommunityMembers(
                communityId,
                current.getId(),
                "Group Chat",
                "New message in " + community.getName(),
                senderName + ": " + preview,
                "COMMUNITY_CHAT_MESSAGE",
                communityId,
                current.getId(),
                senderName
        );

        auditService.log(current.getId(), "COMMUNITY_CHAT_MESSAGE_SENT",
                "Verified mentor sent group chat message " + msg.getId() + " in community " + communityId);

        return Map.of("message", dto);
    }

    @PutMapping("/{communityId}/messages/{messageId}")
    @Transactional
    public Map<String, Object> editMessage(
            @PathVariable String communityId,
            @PathVariable String messageId,
            @RequestBody Map<String, Object> body
    ) {
        AuthenticatedUser current = SecurityUtils.requireCurrentUser();
        accessAndMediaService.requireCommunity(communityId, false, current);
        accessAndMediaService.requireCommunityPosterOrAdmin(communityId, current, "EDIT_GROUP_MESSAGE:" + communityId);

        CommunityMessage msg = messageRepository.findById(messageId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Message not found."));
        if (!communityId.equals(msg.getCommunityId())) {
            throw new ApiException(HttpStatus.NOT_FOUND, "Message not found in this community.");
        }
        if (!current.getId().equals(msg.getSenderId())) {
            throw new ApiException(HttpStatus.FORBIDDEN, "You can only edit your own messages.");
        }
        if ("DELETED".equalsIgnoreCase(msg.getStatus()) || Boolean.TRUE.equals(msg.getIsModerated())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Deleted or moderated messages cannot be edited.");
        }

        String content = str(body.get("content"));
        if (content == null || content.length() > MAX_MESSAGE_LENGTH) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Updated message content must be 1 to " + MAX_MESSAGE_LENGTH + " characters.");
        }
        msg.setContent(content);
        msg.setStatus("EDITED");
        msg = messageRepository.save(msg);

        Map<String, Object> dto = toMessageDtos(List.of(msg), current.getId(), List.of()).get(0);
        broadcastCommunityEvent(communityId, "MESSAGE_UPDATED", dto);
        return Map.of("message", dto);
    }

    @DeleteMapping("/{communityId}/messages/{messageId}")
    @Transactional
    public Map<String, Object> deleteMessage(
            @PathVariable String communityId,
            @PathVariable String messageId
    ) {
        AuthenticatedUser current = SecurityUtils.requireCurrentUser();
        accessAndMediaService.requireCommunity(communityId, true, current);
        accessAndMediaService.requireActiveMember(communityId, current, true);

        CommunityMessage msg = messageRepository.findById(messageId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Message not found."));
        if (!communityId.equals(msg.getCommunityId())) {
            throw new ApiException(HttpStatus.NOT_FOUND, "Message not found in this community.");
        }
        boolean isAdmin = "ADMIN".equalsIgnoreCase(current.getRole());
        if (!isAdmin) {
            accessAndMediaService.requireCommunityPosterOrAdmin(communityId, current, "DELETE_GROUP_MESSAGE:" + communityId);
        }
        if (!isAdmin && !current.getId().equals(msg.getSenderId())) {
            throw new ApiException(HttpStatus.FORBIDDEN, "You can only delete your own messages.");
        }

        msg.setStatus("DELETED");
        msg.setContent("This message was deleted.");
        if (isAdmin && !current.getId().equals(msg.getSenderId())) {
            msg.setIsModerated(true);
        }
        msg = messageRepository.save(msg);

        Map<String, Object> dto = toMessageDtos(List.of(msg), current.getId(), List.of()).get(0);
        broadcastCommunityEvent(communityId, "MESSAGE_DELETED", dto);
        return Map.of("message", "Message deleted", "deletedMessage", dto);
    }

    @PostMapping("/{communityId}/messages/{messageId}/reactions")
    @Transactional
    public Map<String, Object> toggleMessageReaction(
            @PathVariable String communityId,
            @PathVariable String messageId,
            @RequestBody Map<String, Object> body
    ) {
        AuthenticatedUser current = SecurityUtils.requireCurrentUser();
        accessAndMediaService.requireCommunity(communityId, false, current);
        accessAndMediaService.requireCommunityPosterOrAdmin(communityId, current, "REACT_GROUP_MESSAGE:" + communityId);

        CommunityMessage msg = messageRepository.findById(messageId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Message not found."));
        if (!communityId.equals(msg.getCommunityId())) {
            throw new ApiException(HttpStatus.NOT_FOUND, "Message not found in this community.");
        }
        String emoji = str(body.get("emoji"));
        if (emoji == null) emoji = "HEART";

        var existing = reactionRepository.findByMessageIdAndUserIdAndEmoji(messageId, current.getId(), emoji);
        if (existing.isPresent()) {
            reactionRepository.delete(existing.get());
        } else {
            CommunityMessageReaction reaction = new CommunityMessageReaction();
            reaction.setMessageId(messageId);
            reaction.setUserId(current.getId());
            reaction.setEmoji(emoji);
            reactionRepository.save(reaction);
        }

        Map<String, Object> dto = toMessageDtos(List.of(msg), current.getId(), List.of()).get(0);
        broadcastCommunityEvent(communityId, "REACTION_UPDATED", dto);
        return Map.of("message", dto);
    }

    @PostMapping("/{communityId}/messages/read")
    @Transactional
    public Map<String, Object> markMessagesRead(
            @PathVariable String communityId,
            @RequestBody(required = false) Map<String, Object> body
    ) {
        AuthenticatedUser current = SecurityUtils.requireCurrentUser();
        accessAndMediaService.requireCommunity(communityId, true, current);
        accessAndMediaService.requireActiveMember(communityId, current, true);

        String lastReadMessageId = str(body != null ? body.get("lastReadMessageId") : null);
        if (lastReadMessageId == null) {
            List<CommunityMessage> latest = messageRepository.findByCommunityIdOrderByCreatedAtDesc(communityId);
            if (!latest.isEmpty()) {
                lastReadMessageId = latest.get(0).getId();
            }
        }
        upsertReadReceipt(communityId, current.getId(), lastReadMessageId);
        broadcastCommunityEvent(communityId, "READ_RECEIPT", Map.of(
                "communityId", communityId,
                "userId", current.getId(),
                "lastReadMessageId", lastReadMessageId != null ? lastReadMessageId : ""
        ));
        return Map.of("status", "ok", "lastReadMessageId", lastReadMessageId != null ? lastReadMessageId : "");
    }

    @PostMapping(value = {
            "/{communityId}/attachments",
            "/{communityId}/messages/{messageId}/attachments"
    }, consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    public Map<String, Object> uploadCommunityImages(
            @PathVariable String communityId,
            @PathVariable(value = "messageId", required = false) String messageId,
            @RequestParam(value = "target", defaultValue = "CHAT") String target,
            @RequestParam(value = "files", required = false) List<MultipartFile> files,
            @RequestParam(value = "file", required = false) MultipartFile singleFile
    ) {
        AuthenticatedUser current = SecurityUtils.requireCurrentUser();
        accessAndMediaService.requireCommunity(communityId, false, current);
        accessAndMediaService.requireCommunityPosterOrAdmin(communityId, current, "UPLOAD_COMMUNITY_ATTACHMENT:" + communityId);

        List<MultipartFile> combined = new ArrayList<>();
        if (files != null) combined.addAll(files);
        if (singleFile != null && !singleFile.isEmpty()) combined.add(singleFile);

        if (combined.isEmpty()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Please select one or more image files.");
        }
        if (combined.size() > MAX_ATTACHMENTS_PER_UPLOAD) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "You can upload up to " + MAX_ATTACHMENTS_PER_UPLOAD + " images at a time.");
        }
        if (messageId != null) {
            CommunityMessage msg = messageRepository.findById(messageId)
                    .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Message not found."));
            if (!communityId.equals(msg.getCommunityId()) || !current.getId().equals(msg.getSenderId())) {
                throw new ApiException(HttpStatus.FORBIDDEN, "Not allowed to attach images to this message.");
            }
        }

        List<Map<String, Object>> uploaded = new ArrayList<>();
        for (MultipartFile mf : combined) {
            var stored = accessAndMediaService.validateAndStorePrivateImage(mf, "community-media", "cimg");
            CommunityMessageAttachment att = new CommunityMessageAttachment();
            att.setCommunityId(communityId);
            att.setMessageId(messageId);
            att.setUploaderId(current.getId());
            att.setStorageKey(stored.storageKey());
            att.setOriginalFilename(stored.originalFilename());
            att.setMimeType(stored.mimeType());
            att.setFileSize(stored.fileSize());
            att.setSha256Hash(stored.sha256Hash());
            att = attachmentRepository.save(att);
            uploaded.add(toAttachmentDto(att));
        }

        auditService.log(current.getId(), "COMMUNITY_ATTACHMENT_UPLOADED",
                "Verified mentor uploaded " + uploaded.size() + " attachment(s) in community " + communityId);
        return Map.of("attachments", uploaded);
    }

    @GetMapping("/{communityId}/attachments/{attachmentId}")
    public ResponseEntity<byte[]> streamCommunityAttachment(
            @PathVariable String communityId,
            @PathVariable String attachmentId,
            @RequestParam(value = "download", defaultValue = "false") boolean download
    ) {
        AuthenticatedUser current = SecurityUtils.requireCurrentUser();
        accessAndMediaService.requireCommunity(communityId, true, current);
        accessAndMediaService.requireActiveMember(communityId, current, true);

        CommunityMessageAttachment att = attachmentRepository.findById(attachmentId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Attachment not found."));
        if (!communityId.equals(att.getCommunityId())) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Attachment does not belong to this community.");
        }
        if (Boolean.TRUE.equals(att.getIsModerated())) {
            throw new ApiException(HttpStatus.GONE, "This image was removed by moderation.");
        }

        byte[] bytes = accessAndMediaService.readPrivateBytes("community-media", att.getStorageKey());
        ContentDisposition disp = (download ? ContentDisposition.attachment() : ContentDisposition.inline())
                .filename(att.getOriginalFilename(), StandardCharsets.UTF_8)
                .build();

        return ResponseEntity.ok()
                .contentType(MediaType.parseMediaType(att.getMimeType()))
                .header(HttpHeaders.CONTENT_DISPOSITION, disp.toString())
                .header("X-Content-Type-Options", "nosniff")
                .cacheControl(CacheControl.maxAge(5, TimeUnit.MINUTES).cachePrivate())
                .body(bytes);
    }

    // =========================================================================
    // 5. COMMUNITY EVENTS & RSVP
    // =========================================================================

    @GetMapping("/{communityId}/events")
    public Map<String, Object> listEvents(@PathVariable String communityId) {
        AuthenticatedUser current = SecurityUtils.requireCurrentUser();
        accessAndMediaService.requireCommunity(communityId, true, current);
        accessAndMediaService.requireActiveMember(communityId, current, true);

        List<CommunityEvent> events = eventRepository.findByCommunityIdOrderByEventDateAsc(communityId);
        List<Map<String, Object>> result = new ArrayList<>();
        for (CommunityEvent ev : events) {
            result.add(toEventDto(ev, current.getId()));
        }
        return Map.of("events", result);
    }

    @PostMapping("/{communityId}/events")
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    public Map<String, Object> createEvent(
            @PathVariable String communityId,
            @RequestBody Map<String, Object> body
    ) {
        AuthenticatedUser current = SecurityUtils.requireCurrentUser();
        Community community = accessAndMediaService.requireCommunity(communityId, false, current);
        requireCommunityAdminOrPlatformAdmin(communityId, current);

        String title = str(body.get("title"));
        String eventDateStr = str(body.get("eventDate"));
        if (title == null || eventDateStr == null) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Event title and date/time are required.");
        }

        CommunityEvent ev = new CommunityEvent();
        ev.setCommunityId(communityId);
        ev.setCreatedByUserId(current.getId());
        ev.setTitle(title);
        ev.setDescription(str(body.get("description")));
        ev.setLocationOrLink(str(body.get("locationOrLink")));
        ev.setEventDate(parseEventInstant(eventDateStr));
        ev.setStatus("SCHEDULED");
        ev = eventRepository.save(ev);

        notifyActiveCommunityMembers(
                communityId,
                current.getId(),
                "Community Events",
                "New event in " + community.getName(),
                title + " scheduled on " + ev.getEventDate().toString().substring(0, 10),
                "COMMUNITY_EVENT",
                ev.getId(),
                current.getId(),
                resolveFullName(current.getId())
        );

        return Map.of("message", "Event created", "event", toEventDto(ev, current.getId()));
    }

    @PutMapping("/{communityId}/events/{eventId}")
    @Transactional
    public Map<String, Object> updateEvent(
            @PathVariable String communityId,
            @PathVariable String eventId,
            @RequestBody Map<String, Object> body
    ) {
        AuthenticatedUser current = SecurityUtils.requireCurrentUser();
        Community community = accessAndMediaService.requireCommunity(communityId, true, current);
        requireCommunityAdminOrPlatformAdmin(communityId, current);

        CommunityEvent ev = eventRepository.findById(eventId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Event not found."));
        if (!communityId.equals(ev.getCommunityId())) {
            throw new ApiException(HttpStatus.NOT_FOUND, "Event does not belong to this community.");
        }
        if (str(body.get("title")) != null) ev.setTitle(str(body.get("title")));
        if (body.containsKey("description")) ev.setDescription(str(body.get("description")));
        if (body.containsKey("locationOrLink")) ev.setLocationOrLink(str(body.get("locationOrLink")));
        if (str(body.get("eventDate")) != null) ev.setEventDate(parseEventInstant(str(body.get("eventDate"))));
        if (str(body.get("status")) != null) ev.setStatus(str(body.get("status")).toUpperCase(Locale.ROOT));
        ev = eventRepository.save(ev);

        notifyEventRegistrants(ev, community.getName(), "Event updated: " + ev.getTitle());
        return Map.of("message", "Event updated", "event", toEventDto(ev, current.getId()));
    }

    @PatchMapping("/{communityId}/events/{eventId}/cancel")
    @Transactional
    public Map<String, Object> cancelEvent(
            @PathVariable String communityId,
            @PathVariable String eventId
    ) {
        AuthenticatedUser current = SecurityUtils.requireCurrentUser();
        Community community = accessAndMediaService.requireCommunity(communityId, true, current);
        requireCommunityAdminOrPlatformAdmin(communityId, current);

        CommunityEvent ev = eventRepository.findById(eventId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Event not found."));
        if (!communityId.equals(ev.getCommunityId())) {
            throw new ApiException(HttpStatus.NOT_FOUND, "Event does not belong to this community.");
        }
        ev.setStatus("CANCELLED");
        ev = eventRepository.save(ev);

        notifyEventRegistrants(ev, community.getName(), "Event cancelled: " + ev.getTitle());
        return Map.of("message", "Event cancelled", "event", toEventDto(ev, current.getId()));
    }

    @PostMapping("/{communityId}/events/{eventId}/register")
    @Transactional
    public Map<String, Object> registerForEvent(
            @PathVariable String communityId,
            @PathVariable String eventId
    ) {
        AuthenticatedUser current = SecurityUtils.requireCurrentUser();
        accessAndMediaService.requireCommunity(communityId, false, current);
        accessAndMediaService.requireActiveMember(communityId, current, true);

        CommunityEvent ev = eventRepository.findById(eventId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Event not found."));
        if (!communityId.equals(ev.getCommunityId()) || "CANCELLED".equalsIgnoreCase(ev.getStatus())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "This event is not open for registration.");
        }

        CommunityEventRegistration reg = eventRegistrationRepository.findByEventIdAndUserId(eventId, current.getId())
                .orElseGet(() -> {
                    CommunityEventRegistration r = new CommunityEventRegistration();
                    r.setEventId(eventId);
                    r.setUserId(current.getId());
                    return r;
                });
        reg.setStatus("REGISTERED");
        eventRegistrationRepository.save(reg);
        return Map.of("message", "Registered for event", "event", toEventDto(ev, current.getId()));
    }

    @DeleteMapping("/{communityId}/events/{eventId}/register")
    @Transactional
    public Map<String, Object> cancelEventRegistration(
            @PathVariable String communityId,
            @PathVariable String eventId
    ) {
        AuthenticatedUser current = SecurityUtils.requireCurrentUser();
        accessAndMediaService.requireCommunity(communityId, true, current);
        CommunityEvent ev = eventRepository.findById(eventId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Event not found."));
        eventRegistrationRepository.findByEventIdAndUserId(eventId, current.getId()).ifPresent(reg -> {
            reg.setStatus("CANCELLED");
            eventRegistrationRepository.save(reg);
        });
        return Map.of("message", "Registration cancelled", "event", toEventDto(ev, current.getId()));
    }

    // =========================================================================
    // 6. COMMUNITY RESOURCES (MEMBER-RESTRICTED)
    // =========================================================================

    @GetMapping("/{communityId}/resources")
    public Map<String, Object> listResources(@PathVariable String communityId) {
        AuthenticatedUser current = SecurityUtils.requireCurrentUser();
        accessAndMediaService.requireCommunity(communityId, true, current);
        accessAndMediaService.requireActiveMember(communityId, current, true);

        List<CommunityResource> resources = resourceRepository.findByCommunityIdOrderByCreatedAtDesc(communityId);
        List<Map<String, Object>> result = new ArrayList<>();
        for (CommunityResource r : resources) {
            result.add(toResourceDto(r));
        }
        return Map.of("resources", result);
    }

    @PostMapping("/{communityId}/resources")
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    public Map<String, Object> createLinkResource(
            @PathVariable String communityId,
            @RequestBody Map<String, Object> body
    ) {
        AuthenticatedUser current = SecurityUtils.requireCurrentUser();
        accessAndMediaService.requireCommunity(communityId, false, current);
        requireAuthorizedResourceContributor(communityId, current);

        String title = str(body.get("title"));
        String resourceType = str(body.get("resourceType")) != null ? str(body.get("resourceType")).toUpperCase(Locale.ROOT) : "LINK";
        if (title == null) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Resource title is required.");
        }
        CommunityResource r = new CommunityResource();
        r.setCommunityId(communityId);
        r.setUploadedByUserId(current.getId());
        r.setTitle(title);
        r.setDescription(str(body.get("description")));
        r.setResourceType(resourceType);
        r.setUrl(str(body.get("url")));
        r = resourceRepository.save(r);
        return Map.of("message", "Resource shared", "resource", toResourceDto(r));
    }

    @PostMapping(value = "/{communityId}/resources/upload", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    public Map<String, Object> uploadDocumentResource(
            @PathVariable String communityId,
            @RequestParam("file") MultipartFile file,
            @RequestParam("title") String title,
            @RequestParam(value = "description", required = false) String description,
            @RequestParam(value = "resourceType", defaultValue = "DOCUMENT") String resourceType
    ) {
        AuthenticatedUser current = SecurityUtils.requireCurrentUser();
        accessAndMediaService.requireCommunity(communityId, false, current);
        requireAuthorizedResourceContributor(communityId, current);

        var stored = accessAndMediaService.validateAndStoreResourceFile(file);
        CommunityResource r = new CommunityResource();
        r.setCommunityId(communityId);
        r.setUploadedByUserId(current.getId());
        r.setTitle(title.trim());
        r.setDescription(str(description));
        r.setResourceType(resourceType.toUpperCase(Locale.ROOT));
        r.setStorageKey(stored.storageKey());
        r.setOriginalFilename(stored.originalFilename());
        r.setMimeType(stored.mimeType());
        r.setFileSize(stored.fileSize());
        r = resourceRepository.save(r);
        return Map.of("message", "Document resource uploaded", "resource", toResourceDto(r));
    }

    @GetMapping("/{communityId}/resources/{resourceId}/download")
    public ResponseEntity<byte[]> downloadResourceFile(
            @PathVariable String communityId,
            @PathVariable String resourceId
    ) {
        AuthenticatedUser current = SecurityUtils.requireCurrentUser();
        accessAndMediaService.requireCommunity(communityId, true, current);
        accessAndMediaService.requireActiveMember(communityId, current, true);

        CommunityResource r = resourceRepository.findById(resourceId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Resource not found."));
        if (!communityId.equals(r.getCommunityId()) || r.getStorageKey() == null) {
            throw new ApiException(HttpStatus.NOT_FOUND, "Downloadable file not found for this resource.");
        }
        byte[] bytes = accessAndMediaService.readPrivateBytes("community-resources", r.getStorageKey());
        ContentDisposition disp = ContentDisposition.attachment()
                .filename(r.getOriginalFilename() != null ? r.getOriginalFilename() : "resource", StandardCharsets.UTF_8)
                .build();
        return ResponseEntity.ok()
                .contentType(MediaType.parseMediaType(r.getMimeType() != null ? r.getMimeType() : "application/octet-stream"))
                .header(HttpHeaders.CONTENT_DISPOSITION, disp.toString())
                .body(bytes);
    }

    // =========================================================================
    // HELPERS
    // =========================================================================

    private void requireCommunityAdminOrPlatformAdmin(String communityId, AuthenticatedUser current) {
        if ("ADMIN".equalsIgnoreCase(current.getRole())) return;
        CommunityMembership m = accessAndMediaService.requireActiveMember(communityId, current, false);
        if (!"ADMIN".equalsIgnoreCase(m.getRole()) && !"MODERATOR".equalsIgnoreCase(m.getRole())) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Only community or platform administrators can manage community events.");
        }
    }

    private void requireAuthorizedResourceContributor(String communityId, AuthenticatedUser current) {
        accessAndMediaService.requireCommunityPosterOrAdmin(communityId, current, "PUBLISH_COMMUNITY_RESOURCE:" + communityId);
    }

    private void broadcastCommunityEvent(String communityId, String eventType, Object payload) {
        try {
            messagingTemplate.convertAndSend("/topic/communities." + communityId, (Object) Map.of(
                    "type", eventType,
                    "communityId", communityId,
                    "payload", payload,
                    "timestamp", Instant.now().toString()
            ));
        } catch (Exception ignored) {
        }
    }

    private void upsertReadReceipt(String communityId, String userId, String lastReadMessageId) {
        if (lastReadMessageId == null || lastReadMessageId.isBlank()) return;
        CommunityMessageRead read = readRepository.findByCommunityIdAndUserId(communityId, userId)
                .orElseGet(() -> {
                    CommunityMessageRead r = new CommunityMessageRead();
                    r.setCommunityId(communityId);
                    r.setUserId(userId);
                    return r;
                });
        read.setLastReadMessageId(lastReadMessageId);
        read.setLastReadAt(Instant.now());
        readRepository.save(read);
    }

    private void notifyActiveCommunityMembers(
            String communityId,
            String excludeUserId,
            String category,
            String title,
            String message,
            String type,
            String refId,
            String senderId,
            String senderName
    ) {
        List<CommunityMembership> members = membershipRepository.findByCommunityIdAndStatusOrderByJoinedAtDesc(communityId, "ACTIVE");
        for (CommunityMembership member : members) {
            if (member.getUserId().equals(excludeUserId)) continue;
            if (!accessAndMediaService.hasModuleAccess(member.getUserId(), "RETURNER")) continue;
            notificationService.createNotification(
                    member.getUserId(),
                    null,
                    category,
                    title,
                    message,
                    type,
                    refId,
                    senderId,
                    senderName
            );
        }
    }

    private void notifyEventRegistrants(CommunityEvent ev, String communityName, String msg) {
        for (CommunityEventRegistration reg : eventRegistrationRepository.findByEventId(ev.getId())) {
            if (!"REGISTERED".equalsIgnoreCase(reg.getStatus())) continue;
            notificationService.createNotification(
                    reg.getUserId(),
                    null,
                    "Community Events",
                    communityName + ": Event Update",
                    msg,
                    "COMMUNITY_EVENT",
                    ev.getId(),
                    ev.getCreatedByUserId(),
                    communityName
            );
        }
    }

    private void notifyAdmins(String category, String title, String message, String refId, String senderId, String senderName) {
        for (User admin : userRepository.findAll()) {
            if ("ADMIN".equalsIgnoreCase(admin.getRole())) {
                notificationService.createNotification(
                        admin.getId(),
                        null,
                        category,
                        title,
                        message,
                        "COMMUNITY_REPORT",
                        refId,
                        senderId,
                        senderName
                );
            }
        }
    }

    private Map<String, Object> toCommunityDto(Community c, boolean isMember, CommunityMembership membership, String callerId) {
        long memberCount = membershipRepository.countByCommunityIdAndStatus(c.getId(), "ACTIVE");
        long postCount = postRepository.countByCommunityIdAndIsModeratedFalse(c.getId());
        long msgCount = messageRepository.countByCommunityIdAndIsModeratedFalse(c.getId());

        long unreadCount = 0;
        if (isMember) {
            List<CommunityMessage> msgs = messageRepository.findByCommunityIdOrderByCreatedAtAsc(c.getId())
                    .stream().filter(m -> !Boolean.TRUE.equals(m.getIsModerated()) && !"DELETED".equalsIgnoreCase(m.getStatus()))
                    .toList();
            CommunityMessageRead read = readRepository.findByCommunityIdAndUserId(c.getId(), callerId).orElse(null);
            if (read == null || read.getLastReadMessageId() == null) {
                unreadCount = msgs.stream().filter(m -> !m.getSenderId().equals(callerId)).count();
            } else {
                int idx = -1;
                for (int i = 0; i < msgs.size(); i++) {
                    if (msgs.get(i).getId().equals(read.getLastReadMessageId())) {
                        idx = i;
                        break;
                    }
                }
                if (idx >= 0) {
                    for (int i = idx + 1; i < msgs.size(); i++) {
                        if (!msgs.get(i).getSenderId().equals(callerId)) unreadCount++;
                    }
                }
            }
        }

        AuthenticatedUser callerAuth = SecurityUtils.getOptionalCurrentUser();
        boolean isCallerAdmin = callerAuth != null && "ADMIN".equalsIgnoreCase(callerAuth.getRole());
        boolean isAssignedMentor = accessAndMediaService.isAssignedMentorInCommunity(c.getId(), callerId);
        String effectiveCommunityRole = isCallerAdmin
                ? "ADMIN"
                : (isAssignedMentor ? "MENTOR" : (isMember ? "MEMBER" : "NONE"));
        long assignedMentorCount = mentorAssignmentRepository.findByCommunityIdAndStatusOrderByAssignedAtDesc(c.getId(), "ACTIVE").size();

        Map<String, Object> dto = new LinkedHashMap<>();
        dto.put("id", c.getId());
        dto.put("name", c.getName());
        dto.put("slug", c.getSlug());
        dto.put("description", c.getDescription());
        dto.put("category", c.getCategory());
        dto.put("coverImageUrl", c.getCoverImageKey() != null && !c.getCoverImageKey().isBlank()
                ? "/api/communities/" + c.getId() + "/cover"
                : c.getCoverImageUrl());
        dto.put("guidelines", c.getGuidelines());
        dto.put("status", c.getStatus());
        dto.put("memberCount", memberCount);
        dto.put("assignedMentorCount", assignedMentorCount);
        dto.put("postCount", postCount);
        dto.put("messageCount", msgCount);
        dto.put("unreadCount", unreadCount);
        dto.put("isMember", isMember);
        dto.put("membershipStatus", membership != null ? membership.getStatus() : "NONE");
        dto.put("membershipRole", membership != null ? membership.getRole() : null);
        dto.put("currentUserCommunityRole", effectiveCommunityRole);
        dto.put("isCurrentUserAssignedMentor", isAssignedMentor);
        dto.put("isCurrentUserVerifiedMentor", isAssignedMentor);
        dto.put("canPost", isCallerAdmin || (isMember && isAssignedMentor));
        dto.put("canModerate", isCallerAdmin);
        dto.put("recentActivityAt", c.getUpdatedAt());
        dto.put("createdAt", c.getCreatedAt());
        return dto;
    }

    private Map<String, Object> toPostDto(CommunityPost post, List<CommunityMessageAttachment> attachments, String callerId) {
        Profile authorProfile = profileRepository.findByUserId(post.getUserId()).orElse(null);
        List<PostComment> allComments = commentRepository.findByPostIdOrderByCreatedAtAsc(post.getId())
                .stream().filter(c -> !Boolean.TRUE.equals(c.getIsModerated())).toList();

        List<Map<String, Object>> commentDtos = new ArrayList<>();
        for (PostComment c : allComments) {
            commentDtos.add(toCommentDto(c, post.getCommunityId()));
        }

        boolean authorIsCommunityMentor = accessAndMediaService.isAssignedMentorInCommunity(post.getCommunityId(), post.getUserId());

        Map<String, List<String>> reactionsMap = parseReactionsJson(post.getReactionsJson());

        Map<String, Object> dto = new LinkedHashMap<>();
        dto.put("id", post.getId());
        dto.put("userId", post.getUserId());
        dto.put("communityId", post.getCommunityId());
        dto.put("category", post.getCategory());
        dto.put("title", post.getTitle());
        dto.put("content", post.getContent());
        dto.put("likesCount", post.getLikesCount());
        dto.put("reactions", buildReactionSummary(reactionsMap, callerId));
        dto.put("attachments", attachments.stream().map(this::toAttachmentDto).toList());
        dto.put("isReported", post.getIsReported());
        dto.put("createdAt", post.getCreatedAt());
        dto.put("updatedAt", post.getUpdatedAt());
        dto.put("user", Map.of("id", post.getUserId(), "profile", Map.of(
                "fullName", authorProfile != null ? authorProfile.getFullName() : "Community Member",
                "headline", authorProfile != null && authorProfile.getHeadline() != null ? authorProfile.getHeadline() : "",
                "isVerifiedMentor", authorIsCommunityMentor,
                "communityRole", authorIsCommunityMentor ? "MENTOR" : "MEMBER"
        )));
        dto.put("comments", commentDtos);
        dto.put("_count", Map.of("comments", commentDtos.size()));
        return dto;
    }

    private Map<String, Object> toCommentDto(PostComment c, String communityId) {
        Profile cp = profileRepository.findByUserId(c.getUserId()).orElse(null);
        boolean commentAuthorIsMentor = accessAndMediaService.isAssignedMentorInCommunity(communityId, c.getUserId());
        Map<String, Object> cm = new LinkedHashMap<>();
        cm.put("id", c.getId());
        cm.put("postId", c.getPostId());
        cm.put("userId", c.getUserId());
        cm.put("parentCommentId", c.getParentCommentId());
        cm.put("content", c.getContent());
        cm.put("createdAt", c.getCreatedAt());
        cm.put("user", Map.of("id", c.getUserId(), "profile", Map.of(
                "fullName", cp != null ? cp.getFullName() : "Member",
                "headline", cp != null && cp.getHeadline() != null ? cp.getHeadline() : "",
                "isVerifiedMentor", commentAuthorIsMentor,
                "communityRole", commentAuthorIsMentor ? "MENTOR" : "MEMBER"
        )));
        return cm;
    }

    private List<Map<String, Object>> toMessageDtos(List<CommunityMessage> msgs, String callerId, List<CommunityMessage> fullContext) {
        if (msgs.isEmpty()) return List.of();
        List<String> msgIds = msgs.stream().map(CommunityMessage::getId).toList();
        List<String> senderIds = msgs.stream().map(CommunityMessage::getSenderId).distinct().toList();

        Map<String, Profile> profiles = profileRepository.findByUserIdIn(senderIds).stream()
                .collect(Collectors.toMap(Profile::getUserId, p -> p, (a, b) -> a));
        Map<String, List<CommunityMessageAttachment>> attsByMsg = attachmentRepository.findByMessageIdIn(msgIds).stream()
                .filter(a -> !Boolean.TRUE.equals(a.getIsModerated()))
                .collect(Collectors.groupingBy(CommunityMessageAttachment::getMessageId));
        Map<String, List<CommunityMessageReaction>> reactsByMsg = reactionRepository.findByMessageIdIn(msgIds).stream()
                .collect(Collectors.groupingBy(CommunityMessageReaction::getMessageId));
        Map<String, CommunityMessage> replyById = new HashMap<>();
        for (CommunityMessage cm : fullContext) replyById.put(cm.getId(), cm);

        List<Map<String, Object>> dtos = new ArrayList<>();
        for (CommunityMessage m : msgs) {
            Profile p = profiles.get(m.getSenderId());
            Map<String, List<String>> emojiUsers = new LinkedHashMap<>();
            for (CommunityMessageReaction r : reactsByMsg.getOrDefault(m.getId(), List.of())) {
                emojiUsers.computeIfAbsent(r.getEmoji(), k -> new ArrayList<>()).add(r.getUserId());
            }

            Map<String, Object> replySnippet = null;
            if (m.getReplyToMessageId() != null) {
                CommunityMessage target = replyById.get(m.getReplyToMessageId());
                if (target == null) target = messageRepository.findById(m.getReplyToMessageId()).orElse(null);
                if (target != null) {
                    replySnippet = Map.of(
                            "id", target.getId(),
                            "senderName", resolveFullName(target.getSenderId()),
                            "content", "DELETED".equalsIgnoreCase(target.getStatus()) ? "Message deleted" : truncate(target.getContent(), 80)
                    );
                }
            }

            Map<String, Object> dto = new LinkedHashMap<>();
            dto.put("id", m.getId());
            dto.put("communityId", m.getCommunityId());
            dto.put("senderId", m.getSenderId());
            dto.put("senderName", p != null ? p.getFullName() : "Member");
            dto.put("senderHeadline", p != null && p.getHeadline() != null ? p.getHeadline() : "");
            boolean senderIsMentor = accessAndMediaService.isAssignedMentorInCommunity(m.getCommunityId(), m.getSenderId());
            dto.put("isVerifiedMentor", senderIsMentor);
            dto.put("communityRole", senderIsMentor ? "MENTOR" : "MEMBER");
            dto.put("content", m.getContent());
            dto.put("replyToMessageId", m.getReplyToMessageId());
            dto.put("replyTo", replySnippet);
            dto.put("status", m.getStatus());
            dto.put("attachments", "DELETED".equalsIgnoreCase(m.getStatus())
                    ? List.of()
                    : attsByMsg.getOrDefault(m.getId(), List.of()).stream().map(this::toAttachmentDto).toList());
            dto.put("reactions", buildReactionSummary(emojiUsers, callerId));
            dto.put("isOwn", callerId.equals(m.getSenderId()));
            dto.put("createdAt", m.getCreatedAt());
            dto.put("updatedAt", m.getUpdatedAt());
            dtos.add(dto);
        }
        return dtos;
    }

    private Map<String, Object> toAttachmentDto(CommunityMessageAttachment att) {
        Map<String, Object> map = new LinkedHashMap<>();
        map.put("id", att.getId());
        map.put("communityId", att.getCommunityId());
        map.put("originalFilename", att.getOriginalFilename());
        map.put("mimeType", att.getMimeType());
        map.put("fileSize", att.getFileSize());
        map.put("createdAt", att.getCreatedAt());
        return map;
    }

    private Map<String, Object> toEventDto(CommunityEvent ev, String callerId) {
        long regCount = eventRegistrationRepository.countByEventIdAndStatus(ev.getId(), "REGISTERED");
        boolean isRegistered = eventRegistrationRepository.findByEventIdAndUserId(ev.getId(), callerId)
                .map(r -> "REGISTERED".equalsIgnoreCase(r.getStatus()))
                .orElse(false);
        Map<String, Object> map = new LinkedHashMap<>();
        map.put("id", ev.getId());
        map.put("communityId", ev.getCommunityId());
        map.put("title", ev.getTitle());
        map.put("description", ev.getDescription());
        map.put("eventDate", ev.getEventDate());
        map.put("locationOrLink", ev.getLocationOrLink());
        map.put("status", ev.getStatus());
        map.put("attendeeCount", regCount);
        map.put("isRegistered", isRegistered);
        map.put("createdAt", ev.getCreatedAt());
        return map;
    }

    private Map<String, Object> toResourceDto(CommunityResource r) {
        Map<String, Object> map = new LinkedHashMap<>();
        map.put("id", r.getId());
        map.put("communityId", r.getCommunityId());
        map.put("uploadedByUserId", r.getUploadedByUserId());
        map.put("uploadedByName", resolveFullName(r.getUploadedByUserId()));
        map.put("title", r.getTitle());
        map.put("description", r.getDescription());
        map.put("resourceType", r.getResourceType());
        map.put("url", r.getUrl());
        map.put("hasFile", r.getStorageKey() != null && !r.getStorageKey().isBlank());
        map.put("originalFilename", r.getOriginalFilename());
        map.put("mimeType", r.getMimeType());
        map.put("fileSize", r.getFileSize());
        map.put("createdAt", r.getCreatedAt());
        return map;
    }

    private Map<String, List<String>> parseReactionsJson(String raw) {
        if (raw == null || raw.isBlank()) return new LinkedHashMap<>();
        try {
            Map<String, Object> parsed = jsonUtils.parseMap(raw);
            Map<String, List<String>> out = new LinkedHashMap<>();
            if (parsed != null) {
                parsed.forEach((k, v) -> {
                    if (v instanceof Collection<?> col) {
                        out.put(k, col.stream().filter(Objects::nonNull).map(Object::toString).toList());
                    }
                });
            }
            return out;
        } catch (Exception e) {
            return new LinkedHashMap<>();
        }
    }

    private List<Map<String, Object>> buildReactionSummary(Map<String, List<String>> reactionsMap, String callerId) {
        List<Map<String, Object>> summary = new ArrayList<>();
        reactionsMap.forEach((emoji, userIds) -> {
            if (!userIds.isEmpty()) {
                summary.add(Map.of(
                        "emoji", emoji,
                        "count", userIds.size(),
                        "reactedByMe", userIds.contains(callerId)
                ));
            }
        });
        return summary;
    }

    private List<String> extractStringList(Object obj) {
        if (!(obj instanceof Collection<?> col)) return List.of();
        return col.stream().filter(Objects::nonNull).map(Object::toString).map(String::trim).filter(s -> !s.isEmpty()).toList();
    }

    private Instant parseEventInstant(String raw) {
        try {
            return Instant.parse(raw);
        } catch (Exception ignored) {
            try {
                if (raw.length() == 16) return Instant.parse(raw + ":00Z");
                if (raw.length() == 10) return Instant.parse(raw + "T10:00:00Z");
            } catch (Exception ignored2) {
            }
            throw new ApiException(HttpStatus.BAD_REQUEST, "Invalid event date format. Provide ISO timestamp.");
        }
    }

    private String resolveFullName(String userId) {
        return profileRepository.findByUserId(userId)
                .map(Profile::getFullName)
                .filter(n -> n != null && !n.isBlank())
                .orElse("CareerBridge Member");
    }

    private String truncate(String s, int max) {
        if (s == null) return "";
        return s.length() <= max ? s : s.substring(0, max) + "...";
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
