package com.careerbridge.notifications;

import com.careerbridge.healthcare.HealthNotification;
import com.careerbridge.healthcare.HealthNotificationRepository;
import com.careerbridge.healthcare.HealthcareFacility;
import com.careerbridge.healthcare.HealthcareFacilityRepository;
import com.careerbridge.healthcare.HospitalStaff;
import com.careerbridge.healthcare.HospitalStaffRepository;
import com.careerbridge.users.User;
import com.careerbridge.users.UserRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

@Service
public class NotificationService {

    private static final Logger log = LoggerFactory.getLogger(NotificationService.class);

    private final NotificationRepository notificationRepository;
    private final HealthNotificationRepository healthNotificationRepository;
    private final HospitalStaffRepository staffRepository;
    private final HealthcareFacilityRepository facilityRepository;
    private final UserRepository userRepository;

    public NotificationService(
            NotificationRepository notificationRepository,
            HealthNotificationRepository healthNotificationRepository,
            HospitalStaffRepository staffRepository,
            HealthcareFacilityRepository facilityRepository,
            UserRepository userRepository
    ) {
        this.notificationRepository = notificationRepository;
        this.healthNotificationRepository = healthNotificationRepository;
        this.staffRepository = staffRepository;
        this.facilityRepository = facilityRepository;
        this.userRepository = userRepository;
    }

    public Notification notifyUser(String userId, String title, String message, String type) {
        return createNotification(userId, "PLATFORM", "General", title, message, type, null, null, null, null);
    }

    @Transactional
    public Notification createNotification(
            String userId,
            String platform,
            String category,
            String title,
            String message,
            String type,
            String referenceId,
            String senderId,
            String senderName,
            String targetRole
    ) {
        if (userId == null || userId.isBlank()) {
            log.warn("Cannot create notification with empty userId: title={}", title);
            return null;
        }

        if (!userRepository.existsById(userId)) {
            log.warn("Cannot create notification for non-existent userId: title={}, userId={}", title, userId);
            return null;
        }

        Notification notification = new Notification();
        notification.setUserId(userId);
        notification.setPlatform(platform != null ? platform : "HOSPITAL");
        notification.setCategory(category != null ? category : "System Alerts");
        notification.setTitle(title != null ? title : "Notification");
        notification.setMessage(message != null ? message : "");
        notification.setType(type != null && !type.isBlank() ? type : "SYSTEM");
        notification.setReferenceId(referenceId);
        notification.setSenderId(senderId);
        notification.setSenderName(senderName);
        notification.setTargetRole(targetRole);
        notification.setIsRead(false);
        notification.setIsDeleted(false);
        notification.setCreatedAt(Instant.now());

        return notificationRepository.save(notification);
    }

    /**
     * Notify hospital care team (Hospital Admins and/or specific Assigned Doctor) for hospital events.
     */
    @Transactional
    public List<Notification> notifyHospitalCareTeam(
            String hospitalId,
            String targetRole,
            String assignedDoctorStaffId,
            String category,
            String title,
            String message,
            String type,
            String referenceId,
            String senderId,
            String senderName
    ) {
        List<Notification> created = new ArrayList<>();
        if (hospitalId == null || hospitalId.isBlank()) return created;

        Set<String> recipientUserIds = new HashSet<>();

        // 1. If assigned doctor staff ID is provided, notify that doctor
        if (assignedDoctorStaffId != null && !assignedDoctorStaffId.isBlank()) {
            staffRepository.findByIdAndHospitalId(assignedDoctorStaffId, hospitalId)
                    .filter(HospitalStaff::getIsActive)
                    .ifPresent(s -> recipientUserIds.add(s.getUserId()));
        }

        // 2. If targetRole includes DOCTOR and no specific doctor, or if target is ALL
        if ("DOCTOR".equalsIgnoreCase(targetRole) && recipientUserIds.isEmpty()) {
            List<HospitalStaff> doctors = staffRepository
                    .findByHospitalIdAndStaffRoleAndIsActiveTrueOrderByFullNameAsc(hospitalId, "DOCTOR");
            for (HospitalStaff doc : doctors) {
                recipientUserIds.add(doc.getUserId());
            }
        }

        // 3. Hospital Admins always receive operational alerts (registrations, bookings, cancellations, messages, reports)
        if (targetRole == null || "HOSPITAL_ADMIN".equalsIgnoreCase(targetRole) || "ALL".equalsIgnoreCase(targetRole)) {
            List<HospitalStaff> admins = staffRepository
                    .findByHospitalIdAndStaffRoleAndIsActiveTrueOrderByFullNameAsc(hospitalId, "HOSPITAL_ADMIN");
            for (HospitalStaff admin : admins) {
                recipientUserIds.add(admin.getUserId());
            }
            // Also notify facility owner user if present
            facilityRepository.findById(hospitalId).ifPresent(f -> {
                if (f.getOwnerUserId() != null && !f.getOwnerUserId().isBlank()) {
                    recipientUserIds.add(f.getOwnerUserId());
                }
            });
        }

        for (String recipientId : recipientUserIds) {
            Notification n = createNotification(
                    recipientId,
                    "HOSPITAL",
                    category,
                    title,
                    message,
                    type,
                    referenceId,
                    senderId,
                    senderName,
                    targetRole != null ? targetRole : "HOSPITAL_ADMIN"
            );
            if (n != null) created.add(n);
        }

        return created;
    }

    /**
     * Notify pregnant/maternity patient across both universal notification table and health notification table.
     */
    @Transactional
    public Notification notifyPatient(
            String patientUserId,
            String patientEmail,
            String category,
            String title,
            String message,
            String type,
            String referenceId,
            String hospitalId,
            String hospitalName
    ) {
        if (patientUserId == null && patientEmail != null) {
            patientUserId = userRepository.findByEmailIgnoreCase(patientEmail)
                    .map(User::getId)
                    .orElse(null);
        }

        Notification notification = null;
        if (patientUserId != null) {
            notification = createNotification(
                    patientUserId,
                    "PREGNANT_WOMEN",
                    category,
                    title,
                    message,
                    type,
                    referenceId,
                    hospitalId,
                    hospitalName,
                    "PATIENT"
            );
        }

        // Also save to healthnotification for backwards compatibility with health-specific views
        try {
            HealthNotification hn = new HealthNotification();
            hn.setUserId(patientUserId);
            hn.setUserEmail(patientEmail != null ? patientEmail.toLowerCase() : "patient@careerbridge.org");
            hn.setType(type != null ? type : "APPOINTMENT");
            hn.setTitle(title != null ? title : "Care Update");
            hn.setMessage(message != null ? message : "");
            hn.setScheduledTime("Now");
            hn.setIsRead(false);
            hn.setIsActioned(false);
            healthNotificationRepository.save(hn);
        } catch (Exception e) {
            log.warn("Could not save to healthnotification: {}", e.getMessage());
        }

        return notification;
    }

    public List<Notification> getRecentForUser(String userId) {
        return notificationRepository.findByUserIdAndIsDeletedFalseOrderByCreatedAtDesc(userId);
    }

    public List<Notification> getHospitalNotifications(String userId, String category) {
        if (category != null && !category.isBlank() && !"ALL".equalsIgnoreCase(category)) {
            return notificationRepository.findByUserIdAndPlatformAndCategoryAndIsDeletedFalseOrderByCreatedAtDesc(
                    userId, "HOSPITAL", category
            );
        }
        return notificationRepository.findByUserIdAndPlatformAndIsDeletedFalseOrderByCreatedAtDesc(userId, "HOSPITAL");
    }

    public long getHospitalUnreadCount(String userId) {
        return notificationRepository.countByUserIdAndPlatformAndIsReadFalseAndIsDeletedFalse(userId, "HOSPITAL");
    }

    @Transactional
    public void markRead(String notificationId, String userId) {
        notificationRepository.findByIdAndUserId(notificationId, userId).ifPresent(n -> {
            n.setIsRead(true);
            notificationRepository.save(n);
        });
    }

    @Transactional
    public void markAllRead(String userId) {
        List<Notification> unread = notificationRepository.findByUserIdAndIsReadFalseAndIsDeletedFalse(userId);
        unread.forEach(n -> n.setIsRead(true));
        if (!unread.isEmpty()) {
            notificationRepository.saveAll(unread);
        }
    }

    @Transactional
    public void markAllHospitalRead(String userId) {
        List<Notification> unread = notificationRepository.findByUserIdAndPlatformAndIsReadFalseAndIsDeletedFalse(userId, "HOSPITAL");
        unread.forEach(n -> n.setIsRead(true));
        if (!unread.isEmpty()) {
            notificationRepository.saveAll(unread);
        }
    }

    @Transactional
    public void deleteNotification(String notificationId, String userId) {
        notificationRepository.findByIdAndUserId(notificationId, userId).ifPresent(n -> {
            n.setIsDeleted(true);
            n.setDeletedAt(Instant.now());
            notificationRepository.save(n);
        });
    }

    @Transactional
    public void clearAllHospitalNotifications(String userId) {
        List<Notification> all = notificationRepository.findByUserIdAndPlatformAndIsDeletedFalseOrderByCreatedAtDesc(userId, "HOSPITAL");
        Instant now = Instant.now();
        all.forEach(n -> {
            n.setIsDeleted(true);
            n.setDeletedAt(now);
        });
        if (!all.isEmpty()) {
            notificationRepository.saveAll(all);
        }
    }

    public void deleteAllForUser(String userId) {
        notificationRepository.deleteByUserId(userId);
    }
}
