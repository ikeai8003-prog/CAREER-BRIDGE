package com.careerbridge.notifications;

import com.careerbridge.healthcare.HealthNotification;
import com.careerbridge.healthcare.HealthNotificationRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.stream.Collectors;

@Service
public class NotificationService {

    private final NotificationRepository notificationRepository;
    private final HealthNotificationRepository healthNotificationRepository;
    private final NotificationDismissalRepository dismissalRepository;

    public NotificationService(
            NotificationRepository notificationRepository,
            HealthNotificationRepository healthNotificationRepository,
            NotificationDismissalRepository dismissalRepository
    ) {
        this.notificationRepository = notificationRepository;
        this.healthNotificationRepository = healthNotificationRepository;
        this.dismissalRepository = dismissalRepository;
    }

    public Notification notifyUser(String userId, String title, String message, String type) {
        Notification notification = new Notification();
        notification.setUserId(userId);
        notification.setTitle(title);
        notification.setMessage(message);
        notification.setType(type == null || type.isBlank() ? "SYSTEM" : type);
        notification.setIsRead(false);
        notification.setIsDeleted(false);
        return notificationRepository.save(notification);
    }

    public List<Map<String, Object>> getUnifiedNotificationsForUser(String userId, String userEmail, String filter) {
        Set<String> dismissedIds = dismissalRepository.findByUserId(userId).stream()
                .map(NotificationDismissal::getNotificationId)
                .collect(Collectors.toSet());

        List<Map<String, Object>> unified = new ArrayList<>();

        // 1. System & General Notifications
        List<Notification> sysList = notificationRepository.findByUserIdAndIsDeletedFalseOrderByCreatedAtDesc(userId);
        for (Notification n : sysList) {
            if (dismissedIds.contains(n.getId())) continue;

            Map<String, Object> map = new HashMap<>();
            map.put("id", n.getId());
            map.put("userId", n.getUserId());
            map.put("title", n.getTitle());
            map.put("message", n.getMessage());
            map.put("type", n.getType());
            map.put("isRead", Boolean.TRUE.equals(n.getIsRead()));
            map.put("createdAt", n.getCreatedAt() != null ? n.getCreatedAt().toString() : Instant.now().toString());
            map.put("source", "SYSTEM");
            unified.add(map);
        }

        // 2. Health & Maternal Notifications (if user has email)
        if (userEmail != null && !userEmail.isBlank()) {
            List<HealthNotification> healthList = healthNotificationRepository
                    .findByUserEmailAndIsDeletedFalseOrderByCreatedAtDesc(userEmail.toLowerCase());
            for (HealthNotification hn : healthList) {
                if (dismissedIds.contains(hn.getId())) continue;

                Map<String, Object> map = new HashMap<>();
                map.put("id", hn.getId());
                map.put("userId", hn.getUserId() != null ? hn.getUserId() : userId);
                map.put("title", hn.getTitle());
                map.put("message", hn.getMessage());
                map.put("type", hn.getType() != null ? hn.getType() : "HEALTH");
                map.put("isRead", Boolean.TRUE.equals(hn.getIsRead()));
                map.put("isActioned", Boolean.TRUE.equals(hn.getIsActioned()));
                map.put("scheduledTime", hn.getScheduledTime());
                map.put("medicineId", hn.getMedicineId());
                map.put("createdAt", hn.getCreatedAt() != null ? hn.getCreatedAt().toString() : Instant.now().toString());
                map.put("source", "HEALTH");
                unified.add(map);
            }
        }

        // Sort by createdAt descending
        unified.sort((a, b) -> {
            String tA = (String) a.get("createdAt");
            String tB = (String) b.get("createdAt");
            if (tA == null && tB == null) return 0;
            if (tA == null) return 1;
            if (tB == null) return -1;
            return tB.compareTo(tA);
        });

        // Apply filter if specified
        if ("READ".equalsIgnoreCase(filter)) {
            return unified.stream().filter(m -> Boolean.TRUE.equals(m.get("isRead"))).collect(Collectors.toList());
        } else if ("UNREAD".equalsIgnoreCase(filter)) {
            return unified.stream().filter(m -> Boolean.FALSE.equals(m.get("isRead"))).collect(Collectors.toList());
        }

        return unified;
    }

    public List<Notification> getRecentForUser(String userId) {
        return notificationRepository.findTop50ByUserIdAndIsDeletedFalseOrderByCreatedAtDesc(userId);
    }

    @Transactional
    public boolean deleteOneForUser(String userId, String userEmail, String notificationId) {
        boolean foundAndDeleted = false;

        // Check standard notification
        Optional<Notification> optSys = notificationRepository.findById(notificationId);
        if (optSys.isPresent()) {
            Notification n = optSys.get();
            if (!userId.equals(n.getUserId())) {
                return false; // Forbidden: belongs to someone else
            }
            n.setIsDeleted(true);
            n.setDeletedAt(Instant.now());
            notificationRepository.save(n);
            foundAndDeleted = true;
        }

        // Check health notification
        Optional<HealthNotification> optHealth = healthNotificationRepository.findById(notificationId);
        if (optHealth.isPresent()) {
            HealthNotification hn = optHealth.get();
            boolean match = (userId != null && userId.equals(hn.getUserId())) ||
                    (userEmail != null && userEmail.equalsIgnoreCase(hn.getUserEmail()));
            if (!match) {
                return false; // Forbidden
            }
            hn.setIsDeleted(true);
            hn.setDeletedAt(Instant.now());
            healthNotificationRepository.save(hn);
            foundAndDeleted = true;
        }

        // Also record dismissal for non-repudiation and operational alerts
        if (!dismissalRepository.existsByUserIdAndNotificationId(userId, notificationId)) {
            dismissalRepository.save(new NotificationDismissal(userId, notificationId));
            foundAndDeleted = true;
        }

        return foundAndDeleted;
    }

    @Transactional
    public int deleteSelectedForUser(String userId, String userEmail, List<String> notificationIds) {
        if (notificationIds == null || notificationIds.isEmpty()) return 0;

        int count = 0;
        Instant now = Instant.now();

        // 1. Soft-delete matching system notifications owned by this user
        List<Notification> sysList = notificationRepository.findByIdInAndUserId(notificationIds, userId);
        for (Notification n : sysList) {
            n.setIsDeleted(true);
            n.setDeletedAt(now);
            count++;
        }
        if (!sysList.isEmpty()) {
            notificationRepository.saveAll(sysList);
        }

        // 2. Soft-delete matching health notifications owned by this user
        if (userEmail != null && !userEmail.isBlank()) {
            List<HealthNotification> healthList = healthNotificationRepository
                    .findByIdInAndUserEmailIgnoreCase(notificationIds, userEmail.toLowerCase());
            for (HealthNotification hn : healthList) {
                hn.setIsDeleted(true);
                hn.setDeletedAt(now);
                count++;
            }
            if (!healthList.isEmpty()) {
                healthNotificationRepository.saveAll(healthList);
            }
        }

        // 3. Record dismissal for all requested IDs to ensure operational alerts are hidden
        List<NotificationDismissal> dismissals = new ArrayList<>();
        for (String id : notificationIds) {
            if (!dismissalRepository.existsByUserIdAndNotificationId(userId, id)) {
                dismissals.add(new NotificationDismissal(userId, id));
            }
        }
        if (!dismissals.isEmpty()) {
            dismissalRepository.saveAll(dismissals);
            if (count == 0) {
                count = dismissals.size();
            }
        }

        return count;
    }

    @Transactional
    public void deleteAllForUser(String userId) {
        notificationRepository.deleteByUserId(userId);
        dismissalRepository.deleteByUserId(userId);
    }

    @Transactional
    public int clearAllForUser(String userId, String userEmail) {
        Instant now = Instant.now();
        int count = 0;

        // 1. Soft-delete all active system notifications for user
        List<Notification> sysList = notificationRepository.findByUserIdAndIsDeletedFalseOrderByCreatedAtDesc(userId);
        for (Notification n : sysList) {
            n.setIsDeleted(true);
            n.setDeletedAt(now);
            count++;
        }
        if (!sysList.isEmpty()) {
            notificationRepository.saveAll(sysList);
        }

        // 2. Soft-delete all active health notifications for user
        if (userEmail != null && !userEmail.isBlank()) {
            List<HealthNotification> healthList = healthNotificationRepository
                    .findByUserEmailAndIsDeletedFalseOrderByCreatedAtDesc(userEmail.toLowerCase());
            for (HealthNotification hn : healthList) {
                hn.setIsDeleted(true);
                hn.setDeletedAt(now);
                count++;
            }
            if (!healthList.isEmpty()) {
                healthNotificationRepository.saveAll(healthList);
            }
        }

        return count;
    }

    @Transactional
    public void markAllRead(String userId, String userEmail) {
        // System notifications
        List<Notification> unreadSys = notificationRepository.findByUserIdAndIsReadFalseAndIsDeletedFalse(userId);
        unreadSys.forEach(n -> n.setIsRead(true));
        if (!unreadSys.isEmpty()) {
            notificationRepository.saveAll(unreadSys);
        }

        // Health notifications
        if (userEmail != null && !userEmail.isBlank()) {
            List<HealthNotification> healthList = healthNotificationRepository
                    .findByUserEmailAndIsDeletedFalseOrderByCreatedAtDesc(userEmail.toLowerCase());
            List<HealthNotification> unreadHealth = healthList.stream()
                    .filter(hn -> Boolean.FALSE.equals(hn.getIsRead()))
                    .collect(Collectors.toList());
            unreadHealth.forEach(hn -> hn.setIsRead(true));
            if (!unreadHealth.isEmpty()) {
                healthNotificationRepository.saveAll(unreadHealth);
            }
        }
    }

    @Transactional
    public boolean markOneRead(String userId, String userEmail, String notificationId) {
        Optional<Notification> optSys = notificationRepository.findById(notificationId);
        if (optSys.isPresent()) {
            Notification n = optSys.get();
            if (!userId.equals(n.getUserId())) {
                return false; // Forbidden
            }
            n.setIsRead(true);
            notificationRepository.save(n);
            return true;
        }

        Optional<HealthNotification> optHealth = healthNotificationRepository.findById(notificationId);
        if (optHealth.isPresent()) {
            HealthNotification hn = optHealth.get();
            boolean match = (userId != null && userId.equals(hn.getUserId())) ||
                    (userEmail != null && userEmail.equalsIgnoreCase(hn.getUserEmail()));
            if (!match) {
                return false; // Forbidden
            }
            hn.setIsRead(true);
            healthNotificationRepository.save(hn);
            return true;
        }

        return false;
    }
}
