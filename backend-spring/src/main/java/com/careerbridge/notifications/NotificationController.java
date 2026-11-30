package com.careerbridge.notifications;

import com.careerbridge.config.ApiException;
import com.careerbridge.security.AuthenticatedUser;
import com.careerbridge.security.SecurityUtils;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.time.Instant;
import java.util.Collections;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/notifications")
public class NotificationController {

    private final NotificationService notificationService;

    public NotificationController(NotificationService notificationService) {
        this.notificationService = notificationService;
    }

    @GetMapping(value = "/stream", produces = "text/event-stream")
    public org.springframework.web.servlet.mvc.method.annotation.SseEmitter streamNotifications() {
        AuthenticatedUser user = SecurityUtils.requireCurrentUser();
        return notificationService.getSseManager().subscribe(user.getId());
    }

    @GetMapping("/preferences")
    public UserNotificationPreference getMyPreferences() {
        AuthenticatedUser user = SecurityUtils.requireCurrentUser();
        return notificationService.getPreferences(user.getId());
    }

    @org.springframework.web.bind.annotation.PutMapping("/preferences")
    public UserNotificationPreference updateMyPreferences(@RequestBody Map<String, Object> body) {
        AuthenticatedUser user = SecurityUtils.requireCurrentUser();
        return notificationService.updatePreferences(user.getId(), body);
    }

    @PostMapping
    public Notification createNotificationEndpoint(@RequestBody Map<String, Object> body) {
        AuthenticatedUser user = SecurityUtils.requireCurrentUser();
        String targetUserId = (String) body.get("userId");
        if (targetUserId == null || targetUserId.isBlank()) {
            targetUserId = user.getId();
        }
        String platform = (String) body.get("platform");
        String category = (String) body.get("category");
        String title = (String) body.get("title");
        String message = (String) body.get("message");
        String type = (String) body.get("type");
        String referenceId = (String) body.get("referenceId");

        return notificationService.createNotification(
                targetUserId,
                platform,
                category,
                title != null ? title : "Notification",
                message != null ? message : "",
                type != null ? type : "SYSTEM",
                referenceId,
                user.getId(),
                user.getEmail()
        );
    }

    @GetMapping
    public Map<String, Object> listMyNotifications(
            @RequestParam(required = false) String filter,
            @RequestParam(required = false) String platform,
            @RequestParam(required = false) String category
    ) {
        AuthenticatedUser user = SecurityUtils.requireCurrentUser();
        return notificationService.getUnifiedNotificationsForUser(
                user.getId(), user.getEmail(), user.getRole(), filter, platform, category);
    }

    @GetMapping("/categories")
    public Map<String, Object> getMyCategories(
            @RequestParam(required = false) String platform
    ) {
        AuthenticatedUser user = SecurityUtils.requireCurrentUser();
        return notificationService.getCategoriesSummaryForUser(
                user.getId(), user.getEmail(), user.getRole(), platform);
    }

    @PatchMapping("/read-all")
    public Map<String, Object> markAllRead(@RequestParam(required = false) String platform) {
        AuthenticatedUser user = SecurityUtils.requireCurrentUser();
        if ("HOSPITAL".equalsIgnoreCase(platform)) {
            notificationService.markAllHospitalRead(user.getId());
        } else {
            notificationService.markAllRead(user.getId(), user.getEmail());
        }
        return Map.of("message", "All notifications marked as read.", "success", true);
    }

    @PatchMapping("/{id}/read")
    public Map<String, Object> markOneRead(@PathVariable String id) {
        AuthenticatedUser user = SecurityUtils.requireCurrentUser();
        boolean marked = notificationService.markOneRead(user.getId(), user.getEmail(), id);
        if (!marked) {
            throw new ApiException(HttpStatus.NOT_FOUND, "Notification not found or access denied.");
        }
        return Map.of("message", "Notification marked as read.", "success", true);
    }

    @DeleteMapping("/{id}")
    public Map<String, Object> deleteOneNotification(@PathVariable String id) {
        AuthenticatedUser user = SecurityUtils.requireCurrentUser();
        boolean deleted = notificationService.deleteOneForUser(user.getId(), user.getEmail(), id);
        if (!deleted) {
            throw new ApiException(HttpStatus.NOT_FOUND, "Notification not found or access denied.");
        }
        return Map.of("message", "Notification deleted successfully.", "success", true);
    }

    @DeleteMapping("/selected")
    public Map<String, Object> deleteSelectedNotifications(@RequestBody(required = false) Map<String, Object> body) {
        AuthenticatedUser user = SecurityUtils.requireCurrentUser();
        List<String> ids = extractNotificationIds(body);
        int count = notificationService.deleteSelectedForUser(user.getId(), user.getEmail(), ids);
        return Map.of(
                "message", count + " notification(s) deleted successfully.",
                "deletedCount", count,
                "success", true
        );
    }

    @PostMapping("/delete-selected")
    public Map<String, Object> deleteSelectedNotificationsPost(@RequestBody(required = false) Map<String, Object> body) {
        return deleteSelectedNotifications(body);
    }

    @DeleteMapping("/clear-all")
    public Map<String, Object> clearAllNotifications() {
        AuthenticatedUser user = SecurityUtils.requireCurrentUser();
        int count = notificationService.clearAllForUser(user.getId(), user.getEmail());
        return Map.of(
                "message", "All notifications cleared.",
                "clearedCount", count,
                "success", true
        );
    }

    @PostMapping("/clear-all")
    public Map<String, Object> clearAllNotificationsPost() {
        return clearAllNotifications();
    }

    @SuppressWarnings("unchecked")
    private List<String> extractNotificationIds(Map<String, Object> body) {
        if (body == null) return Collections.emptyList();
        Object raw = body.get("notificationIds");
        if (raw == null) raw = body.get("ids");
        if (raw instanceof List<?>) {
            return ((List<?>) raw).stream().map(Object::toString).toList();
        }
        return Collections.emptyList();
    }
    @DeleteMapping("/clear")
    public Map<String, Object> clearNotifications(@RequestParam(required = false) String platform) {
        AuthenticatedUser user = SecurityUtils.requireCurrentUser();
        if ("HOSPITAL".equalsIgnoreCase(platform)) {
            notificationService.clearAllHospitalNotifications(user.getId());
            return Map.of("message", "Hospital notifications cleared.", "success", true);
        } else {
            int count = notificationService.clearAllForUser(user.getId(), user.getEmail());
            return Map.of("message", "Notifications cleared.", "clearedCount", count, "success", true);
        }
    }
}
