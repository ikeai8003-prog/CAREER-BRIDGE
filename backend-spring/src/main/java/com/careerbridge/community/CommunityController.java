package com.careerbridge.community;

import com.careerbridge.config.ApiException;
import com.careerbridge.profiles.Profile;
import com.careerbridge.profiles.ProfileRepository;
import com.careerbridge.security.AuthenticatedUser;
import com.careerbridge.security.SecurityUtils;
import org.springframework.http.HttpStatus;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/community")
public class CommunityController {

    private final CommunityPostRepository communityPostRepository;
    private final PostCommentRepository postCommentRepository;
    private final PostReportRepository postReportRepository;
    private final ProfileRepository profileRepository;

    public CommunityController(
            CommunityPostRepository communityPostRepository,
            PostCommentRepository postCommentRepository,
            PostReportRepository postReportRepository,
            ProfileRepository profileRepository
    ) {
        this.communityPostRepository = communityPostRepository;
        this.postCommentRepository = postCommentRepository;
        this.postReportRepository = postReportRepository;
        this.profileRepository = profileRepository;
    }

    @GetMapping("/posts")
    public Map<String, Object> listPosts(
            @RequestParam(required = false) String category,
            @RequestParam(required = false) String search
    ) {
        List<CommunityPost> posts = communityPostRepository.findAllByOrderByCreatedAtDesc();
        String q = search != null ? search.trim().toLowerCase() : "";

        List<Map<String, Object>> result = new ArrayList<>();
        for (CommunityPost post : posts) {
            if (Boolean.TRUE.equals(post.getIsModerated())) continue;
            if (category != null && !category.isBlank() && !"ALL".equalsIgnoreCase(category)
                    && !category.equalsIgnoreCase(post.getCategory())) {
                continue;
            }
            if (!q.isEmpty() && !contains(post.getTitle(), q) && !contains(post.getContent(), q)) {
                continue;
            }

            Profile authorProfile = profileRepository.findByUserId(post.getUserId()).orElse(null);
            List<PostComment> comments = postCommentRepository.findByPostIdOrderByCreatedAtAsc(post.getId());
            List<Map<String, Object>> commentDtos = new ArrayList<>();
            for (PostComment c : comments) {
                Profile cp = profileRepository.findByUserId(c.getUserId()).orElse(null);
                Map<String, Object> cm = new LinkedHashMap<>();
                cm.put("id", c.getId());
                cm.put("postId", c.getPostId());
                cm.put("userId", c.getUserId());
                cm.put("content", c.getContent());
                cm.put("createdAt", c.getCreatedAt());
                cm.put("user", Map.of("id", c.getUserId(), "profile", Map.of(
                        "fullName", cp != null ? cp.getFullName() : "Member",
                        "headline", cp != null && cp.getHeadline() != null ? cp.getHeadline() : ""
                )));
                commentDtos.add(cm);
            }

            Map<String, Object> dto = new LinkedHashMap<>();
            dto.put("id", post.getId());
            dto.put("userId", post.getUserId());
            dto.put("category", post.getCategory());
            dto.put("title", post.getTitle());
            dto.put("content", post.getContent());
            dto.put("likesCount", post.getLikesCount());
            dto.put("isReported", post.getIsReported());
            dto.put("isModerated", post.getIsModerated());
            dto.put("createdAt", post.getCreatedAt());
            dto.put("updatedAt", post.getUpdatedAt());
            dto.put("user", Map.of("id", post.getUserId(), "profile", Map.of(
                    "fullName", authorProfile != null ? authorProfile.getFullName() : "Community Member",
                    "headline", authorProfile != null && authorProfile.getHeadline() != null ? authorProfile.getHeadline() : "",
                    "lifeSituation", authorProfile != null && authorProfile.getLifeSituation() != null ? authorProfile.getLifeSituation() : ""
            )));
            dto.put("comments", commentDtos);
            dto.put("_count", Map.of("comments", commentDtos.size()));
            result.add(dto);
        }

        return Map.of("posts", result);
    }

    @PostMapping("/posts")
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    public Map<String, Object> createPost(@RequestBody Map<String, Object> body) {
        AuthenticatedUser current = SecurityUtils.requireCurrentUser();
        String category = str(body.get("category"));
        String title = str(body.get("title"));
        String content = str(body.get("content"));
        if (category == null || title == null || content == null) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Category, title, and content are required.");
        }

        CommunityPost post = new CommunityPost();
        post.setUserId(current.getId());
        post.setCategory(category);
        post.setTitle(title);
        post.setContent(content);
        communityPostRepository.save(post);
        return Map.of("message", "Post published", "post", post);
    }

    @PostMapping("/posts/{id}/like")
    @Transactional
    public Map<String, Object> likePost(@PathVariable String id) {
        SecurityUtils.requireCurrentUser();
        CommunityPost post = communityPostRepository.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Post not found."));
        post.setLikesCount((post.getLikesCount() != null ? post.getLikesCount() : 0) + 1);
        communityPostRepository.save(post);
        return Map.of("post", post);
    }

    @PostMapping("/posts/{id}/comments")
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    public Map<String, Object> commentPost(@PathVariable String id, @RequestBody Map<String, Object> body) {
        AuthenticatedUser current = SecurityUtils.requireCurrentUser();
        String content = str(body.get("content"));
        if (content == null) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Comment content is required.");
        }
        if (!communityPostRepository.existsById(id)) {
            throw new ApiException(HttpStatus.NOT_FOUND, "Post not found.");
        }
        PostComment comment = new PostComment();
        comment.setPostId(id);
        comment.setUserId(current.getId());
        comment.setContent(content);
        postCommentRepository.save(comment);
        return Map.of("message", "Comment added", "comment", comment);
    }

    @PostMapping("/posts/{id}/report")
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    public Map<String, Object> reportPost(@PathVariable String id, @RequestBody Map<String, Object> body) {
        AuthenticatedUser current = SecurityUtils.requireCurrentUser();
        String reason = str(body.get("reason"));
        if (reason == null) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Report reason is required.");
        }
        CommunityPost post = communityPostRepository.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Post not found."));

        post.setIsReported(true);
        post.setReportReason(reason);
        communityPostRepository.save(post);

        PostReport report = new PostReport();
        report.setPostId(id);
        report.setReporterId(current.getId());
        report.setReason(reason);
        report.setStatus("PENDING");
        postReportRepository.save(report);

        return Map.of("message", "Post reported for admin review", "report", report);
    }

    private boolean contains(String field, String needle) {
        return field != null && field.toLowerCase().contains(needle);
    }

    private String str(Object o) {
        if (o == null) return null;
        String s = o.toString().trim();
        return s.isEmpty() ? null : s;
    }
}

