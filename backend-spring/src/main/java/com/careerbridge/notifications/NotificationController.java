package com.careerbridge.notifications;

import com.careerbridge.config.ApiException;
import com.careerbridge.security.AuthenticatedUser;
import com.careerbridge.security.SecurityUtils;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.time.Instant;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/notifications")
public class NotificationController {

    private final NotificationRepository notificationRepository;
    private final NotificationService notificationService;

    public NotificationController(
            NotificationRepository notificationRepository,
            NotificationService notificationService
    ) {
        this.notificationRepository = notificationRepository;
        this.notificationService = notificationService;
    }

    @GetMapping
    public Map<String, Object> listMyNotifications(
            @RequestParam(required = false) String platform,
            @RequestParam(required = false) String category
    ) {
        AuthenticatedUser user = SecurityUtils.requireCurrentUser();
        List<Notification> notifications;

        if (platform != null && !platform.isBlank()) {
            if (category != null && !category.isBlank() && !"ALL".equalsIgnoreCase(category)) {
                notifications = notificationRepository.findByUserIdAndPlatformAndCategoryAndIsDeletedFalseOrderByCreatedAtDesc(
                        user.getId(), platform.toUpperCase(), category
                );
            } else {
                notifications = notificationRepository.findByUserIdAndPlatformAndIsDeletedFalseOrderByCreatedAtDesc(
                        user.getId(), platform.toUpperCase()
                );
            }
        } else {
            notifications = notificationService.getRecentForUser(user.getId());
        }

        long unreadCount = notifications.stream().filter(n -> Boolean.FALSE.equals(n.getIsRead())).count();
        return Map.of("notifications", notifications, "unreadCount", unreadCount);
    }

    @PatchMapping("/read-all")
    public Map<String, Object> markAllRead(@RequestParam(required = false) String platform) {
        AuthenticatedUser user = SecurityUtils.requireCurrentUser();
        if ("HOSPITAL".equalsIgnoreCase(platform)) {
            notificationService.markAllHospitalRead(user.getId());
        } else {
            notificationService.markAllRead(user.getId());
        }
        return Map.of("message", "All notifications marked as read.");
    }

    @PatchMapping("/{id}/read")
    public Map<String, Object> markOneRead(@PathVariable String id) {
        AuthenticatedUser user = SecurityUtils.requireCurrentUser();
        Notification n = notificationRepository.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Notification not found."));
        if (!user.getId().equals(n.getUserId())) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Not authorized.");
        }
        n.setIsRead(true);
        notificationRepository.save(n);
        return Map.of("notification", n);
    }

    @DeleteMapping("/{id}")
    public Map<String, Object> deleteNotification(@PathVariable String id) {
        AuthenticatedUser user = SecurityUtils.requireCurrentUser();
        Notification n = notificationRepository.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Notification not found."));
        if (!user.getId().equals(n.getUserId())) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Not authorized to delete this notification.");
        }
        n.setIsDeleted(true);
        n.setDeletedAt(Instant.now());
        notificationRepository.save(n);
        return Map.of("message", "Notification deleted successfully.");
    }

    @DeleteMapping("/clear")
    public Map<String, Object> clearNotifications(@RequestParam(required = false) String platform) {
        AuthenticatedUser user = SecurityUtils.requireCurrentUser();
        if ("HOSPITAL".equalsIgnoreCase(platform)) {
            notificationService.clearAllHospitalNotifications(user.getId());
        } else {
            List<Notification> all = notificationRepository.findByUserIdAndIsDeletedFalseOrderByCreatedAtDesc(user.getId());
            Instant now = Instant.now();
            all.forEach(n -> {
                n.setIsDeleted(true);
                n.setDeletedAt(now);
            });
            notificationRepository.saveAll(all);
        }
        return Map.of("message", "Notifications cleared.");
    }
}
