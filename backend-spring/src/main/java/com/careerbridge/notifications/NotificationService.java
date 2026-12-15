package com.careerbridge.notifications;

import com.careerbridge.healthcare.HealthNotification;
import com.careerbridge.healthcare.HealthNotificationRepository;
import com.careerbridge.healthcare.HealthcareFacility;
import com.careerbridge.healthcare.HealthcareFacilityRepository;
import com.careerbridge.healthcare.HospitalAppointment;
import com.careerbridge.healthcare.HospitalStaff;
import com.careerbridge.healthcare.HospitalStaffRepository;
import com.careerbridge.profiles.Profile;
import com.careerbridge.profiles.ProfileRepository;
import com.careerbridge.users.User;
import com.careerbridge.users.UserRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.ArrayList;
import java.util.Collections;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.stream.Collectors;

@Service
public class NotificationService {

    private static final Logger log = LoggerFactory.getLogger(NotificationService.class);

    private final NotificationRepository notificationRepository;
    private final HealthNotificationRepository healthNotificationRepository;
    private final NotificationDismissalRepository dismissalRepository;
    private final UserNotificationPreferenceRepository preferenceRepository;
    private final ProfileRepository profileRepository;
    private final UserRepository userRepository;
    private final HospitalStaffRepository staffRepository;
    private final HealthcareFacilityRepository facilityRepository;
    private final NotificationSseManager sseManager;

    /**
     * Platform-specific categories according to CareerBridge specifications.
     */
    public static final Map<String, List<String>> PLATFORM_CATEGORIES = Map.of(
            "PREGNANT", List.of(
                    "Pregnancy Health",
                    "Appointments",
                    "Hospital Messages",
                    "Medications",
                    "Diet Plans",
                    "Medical Reports",
                    "Pregnancy Updates",
                    "Community",
                    "Group Chat",
                    "Community Events",
                    "Mentorship"
            ),
            "MATERNITY_LEAVE", List.of(
                    "Leave Applications",
                    "Leave Approval",
                    "HR Messages",
                    "Salary & Benefits",
                    "Leave Balance",
                    "Return-to-Work",
                    "Company Updates",
                    "Community",
                    "Group Chat",
                    "Community Events",
                    "Mentorship"
            ),
            "CAREER_BREAK", List.of(
                    "Job Opportunities",
                    "Course Recommendations",
                    "Skill Development",
                    "Resume Updates",
                    "Career Assessment",
                    "Interviews",
                    "Recruiter Messages",
                    "Returnships",
                    "Community",
                    "Group Chat",
                    "Community Events",
                    "Mentorship"
            ),
            "PLACED_EMPLOYEE", List.of(
                    "Job Applications",
                    "Interviews",
                    "Recruiter Messages",
                    "Referrals",
                    "Offer Letters",
                    "Onboarding",
                    "Training",
                    "Workplace Updates",
                    "Community",
                    "Group Chat",
                    "Community Events",
                    "Mentorship",
                    "Mentor Verification"
            ),
            "HOSPITAL", List.of(
                    "Patient Registrations",
                    "Appointments",
                    "Patient Messages",
                    "Prescriptions",
                    "Diet Plans",
                    "Medical Reports",
                    "Follow-ups",
                    "Profile Updates"
            ),
            "ADMIN", List.of(
                    "User Registrations",
                    "Hospital Verification",
                    "Employer Verification",
                    "Profile Approvals",
                    "Account Updates",
                    "Support Tickets",
                    "Reported Issues",
                    "Mentor Verification",
                    "System Alerts"
            ),
            "RECRUITER", List.of(
                    "Candidate Applications",
                    "Application Status",
                    "Interview Invitations",
                    "Interview Confirmations",
                    "Candidate Responses",
                    "Employer Messages"
            ),
            "EMPLOYER", List.of(
                    "Recruiter Requests",
                    "Job Applications",
                    "Candidate Submissions",
                    "Interview Updates",
                    "Recruitment Messages",
                    "Company Updates"
            )
    );

    /**
     * Resolves target tab for deep linking when clicking a notification.
     */
    public static String resolveTargetTab(String platform, String category) {
        if (category == null) return "dashboard";
        String cat = category.trim();
        String plat = platform != null ? platform.trim().toUpperCase() : "";

        if ("HOSPITAL".equals(plat)) {
            if ("Appointments".equalsIgnoreCase(cat)) return "hospital-appointments";
            if ("Diet Plans".equalsIgnoreCase(cat)) return "hospital-diet-plans";
            if ("Medical Reports".equalsIgnoreCase(cat)) return "hospital-records";
            if ("Prescriptions".equalsIgnoreCase(cat)) return "hospital-medications";
            if ("Patient Registrations".equalsIgnoreCase(cat)) return "hospital-patients";
            if ("Patient Messages".equalsIgnoreCase(cat)) return "hospital-communication";
            if ("Follow-ups".equalsIgnoreCase(cat)) return "hospital-appointments";
            if ("Profile Updates".equalsIgnoreCase(cat)) return "hospital-settings";
        }
        if ("PREGNANT".equals(plat)) {
            if ("Appointments".equalsIgnoreCase(cat)) return "healthcare-visits";
            if ("Diet Plans".equalsIgnoreCase(cat)) return "pregnancy-wellness";
            if ("Medical Reports".equalsIgnoreCase(cat)) return "healthcare-visits";
            if ("Medications".equalsIgnoreCase(cat)) return "pregnancy-wellness";
            if ("Hospital Messages".equalsIgnoreCase(cat)) return "healthcare-visits";
            if ("Pregnancy Health".equalsIgnoreCase(cat)) return "pregnancy-tracker";
            if ("Pregnancy Updates".equalsIgnoreCase(cat)) return "pregnancy-tracker";
        }
        if ("MATERNITY_LEAVE".equals(plat)) {
            if ("Leave Applications".equalsIgnoreCase(cat) || "Leave Approval".equalsIgnoreCase(cat) || "Leave Balance".equalsIgnoreCase(cat)) return "maternity-leave-planner";
            if ("HR Messages".equalsIgnoreCase(cat)) return "maternity-dashboard";
            if ("Salary & Benefits".equalsIgnoreCase(cat)) return "finance";
            if ("Return-to-Work".equalsIgnoreCase(cat)) return "maternity-return-planner";
            if ("Company Updates".equalsIgnoreCase(cat)) return "community";
        }
        if ("CAREER_BREAK".equals(plat)) {
            if ("Job Opportunities".equalsIgnoreCase(cat) || "Interviews".equalsIgnoreCase(cat) || "Returnships".equalsIgnoreCase(cat)) return "jobs";
            if ("Course Recommendations".equalsIgnoreCase(cat) || "Skill Development".equalsIgnoreCase(cat)) return "learning";
            if ("Resume Updates".equalsIgnoreCase(cat) || "Career Assessment".equalsIgnoreCase(cat)) return "passport";
            if ("Recruiter Messages".equalsIgnoreCase(cat)) return "jobs";
        }
        if ("PLACED_EMPLOYEE".equals(plat)) {
            if ("Job Applications".equalsIgnoreCase(cat) || "Offer Letters".equalsIgnoreCase(cat)) return "applications";
            if ("Referrals".equalsIgnoreCase(cat)) return "placed-my-referrals";
            if ("Onboarding".equalsIgnoreCase(cat)) return "dashboard";
            if ("Training".equalsIgnoreCase(cat)) return "learning";
            if ("Workplace Updates".equalsIgnoreCase(cat)) return "community";
        }
        if ("RECRUITER".equals(plat) || "EMPLOYER".equals(plat)) {
            if ("Candidate Applications".equalsIgnoreCase(cat) || "Job Applications".equalsIgnoreCase(cat) || "Candidate Submissions".equalsIgnoreCase(cat)) return "employer-applications";
            if ("Interview Invitations".equalsIgnoreCase(cat) || "Interview Confirmations".equalsIgnoreCase(cat) || "Interview Updates".equalsIgnoreCase(cat)) return "employer-interviews";
            if ("Employer Messages".equalsIgnoreCase(cat) || "Recruitment Messages".equalsIgnoreCase(cat)) return "employer-messages";
            if ("Recruiter Requests".equalsIgnoreCase(cat)) return "employer-candidates";
            if ("Company Updates".equalsIgnoreCase(cat)) return "employer-settings";
        }
        if ("ADMIN".equals(plat)) {
            if ("User Registrations".equalsIgnoreCase(cat) || "Account Updates".equalsIgnoreCase(cat)) return "admin-users";
            if ("Hospital Verification".equalsIgnoreCase(cat)) return "admin-facilities";
            if ("Employer Verification".equalsIgnoreCase(cat)) return "admin-recruiters";
            if ("Profile Approvals".equalsIgnoreCase(cat)) return "admin-profile-approvals";
            if ("Support Tickets".equalsIgnoreCase(cat)) return "admin-tickets";
            if ("Reported Issues".equalsIgnoreCase(cat) || "Mentor Verification".equalsIgnoreCase(cat) || "Community".equalsIgnoreCase(cat)) return "admin-community";
            if ("System Alerts".equalsIgnoreCase(cat)) return "admin-analytics";
        }

        if ("Community".equalsIgnoreCase(cat)
                || "Group Chat".equalsIgnoreCase(cat)
                || "Community Events".equalsIgnoreCase(cat)
                || "Mentorship".equalsIgnoreCase(cat)
                || "Mentor Verification".equalsIgnoreCase(cat)) {
            return "community";
        }

        switch (cat) {
            case "Pregnancy Health": return "pregnancy-tracker";
            case "Appointments": return "healthcare-visits";
            case "Hospital Messages": return "healthcare-visits";
            case "Medications": return "pregnancy-wellness";
            case "Diet Plans": return "pregnancy-wellness";
            case "Medical Reports": return "healthcare-visits";
            case "Pregnancy Updates": return "pregnancy-tracker";

            case "Leave Applications": return "maternity-leave-planner";
            case "Leave Approval": return "maternity-leave-planner";
            case "HR Messages": return "maternity-dashboard";
            case "Salary & Benefits": return "finance";
            case "Leave Balance": return "maternity-leave-planner";
            case "Return-to-Work": return "maternity-return-planner";
            case "Company Updates": return "community";

            case "Job Opportunities": return "jobs";
            case "Course Recommendations": return "learning";
            case "Skill Development": return "learning";
            case "Resume Updates": return "passport";
            case "Career Assessment": return "passport";
            case "Interviews": return "jobs";
            case "Recruiter Messages": return "jobs";
            case "Returnships": return "jobs";

            case "Job Applications": return "applications";
            case "Referrals": return "placed-my-referrals";
            case "Offer Letters": return "applications";
            case "Onboarding": return "dashboard";
            case "Training": return "learning";
            case "Workplace Updates": return "community";

            case "Patient Registrations": return "hospital-patients";
            case "Patient Messages": return "hospital-communication";
            case "Prescriptions": return "hospital-medications";
            case "Follow-ups": return "hospital-appointments";

            case "User Registrations": return "admin-users";
            case "Hospital Verification": return "admin-facilities";
            case "Employer Verification": return "admin-recruiters";
            case "Account Updates": return "admin-users";
            case "Support Tickets": return "admin-tickets";
            case "Reported Issues": return "admin-community";
            case "System Alerts": return "admin-analytics";

            default: return "dashboard";
        }
    }

    public NotificationService(
            NotificationRepository notificationRepository,
            HealthNotificationRepository healthNotificationRepository,
            NotificationDismissalRepository dismissalRepository,
            UserNotificationPreferenceRepository preferenceRepository,
            ProfileRepository profileRepository,
            UserRepository userRepository,
            HospitalStaffRepository staffRepository,
            HealthcareFacilityRepository facilityRepository,
            NotificationSseManager sseManager
    ) {
        this.notificationRepository = notificationRepository;
        this.healthNotificationRepository = healthNotificationRepository;
        this.dismissalRepository = dismissalRepository;
        this.preferenceRepository = preferenceRepository;
        this.profileRepository = profileRepository;
        this.userRepository = userRepository;
        this.staffRepository = staffRepository;
        this.facilityRepository = facilityRepository;
        this.sseManager = sseManager;
    }

    public NotificationSseManager getSseManager() {
        return sseManager;
    }

    /**
     * Detects user platform dynamically based on role, profile situation, and placement status.
     */
    public String determinePlatform(String userId, String userRole) {
        String resolvedRole = userRole;
        if ((resolvedRole == null || resolvedRole.isBlank()) && userId != null && !userId.isBlank()) {
            resolvedRole = userRepository.findById(userId).map(User::getRole).orElse(null);
        }
        if (resolvedRole != null) {
            String r = resolvedRole.trim().toUpperCase();
            if (r.contains("ADMIN") && !"HOSPITAL_ADMIN".equals(r)) {
                return "ADMIN";
            }
            if ("HOSPITAL_ADMIN".equals(r) || "DOCTOR".equals(r) || "RECEPTIONIST".equals(r)
                    || "NURSE".equals(r) || "NUTRITIONIST".equals(r)) {
                return "HOSPITAL";
            }
            if ("EMPLOYER".equals(r)) {
                return "EMPLOYER";
            }
            if ("RECRUITER".equals(r)) {
                return "RECRUITER";
            }
        }
        if (userId != null) {
            Optional<Profile> optProfile = profileRepository.findByUserId(userId);
            if (optProfile.isPresent()) {
                Profile p = optProfile.get();
                if (Boolean.TRUE.equals(p.getIsPlaced())) {
                    return "PLACED_EMPLOYEE";
                }
                String situation = p.getLifeSituation();
                if (situation != null) {
                    String s = situation.trim().toUpperCase();
                    if ("PREGNANT".equals(s)) {
                        return "PREGNANT";
                    }
                    if ("MATERNITY_LEAVE".equals(s)) {
                        return "MATERNITY_LEAVE";
                    }
                }
            }
        }
        return "CAREER_BREAK";
    }

    public List<String> getCategoriesForPlatform(String platform) {
        if (platform == null) return Collections.emptyList();
        return PLATFORM_CATEGORIES.getOrDefault(platform.toUpperCase(), Collections.emptyList());
    }

    public String resolvePlatform(String userId, String userRole, String requestedPlatform) {
        String naturalPlatform = determinePlatform(userId, userRole);
        if (requestedPlatform == null || requestedPlatform.isBlank()) {
            return naturalPlatform;
        }

        String req = requestedPlatform.trim().toUpperCase();
        if ("ADMIN".equalsIgnoreCase(userRole)) {
            if (PLATFORM_CATEGORIES.containsKey(req)) {
                return req;
            }
            return "ADMIN";
        }

        if ("HOSPITAL".equals(req)) {
            if ("HOSPITAL".equals(naturalPlatform)) {
                return "HOSPITAL";
            }
            return naturalPlatform;
        }

        if ("EMPLOYER".equals(req) || "RECRUITER".equals(req)) {
            if ("EMPLOYER".equals(naturalPlatform) || "RECRUITER".equals(naturalPlatform)) {
                return req;
            }
            return naturalPlatform;
        }

        if (PLATFORM_CATEGORIES.containsKey(req)) {
            if ("ADMIN".equals(req) || "HOSPITAL".equals(req)) {
                return naturalPlatform;
            }
            return req;
        }

        return naturalPlatform;
    }

    @Transactional
    public Notification notifyUser(String userId, String title, String message, String type) {
        return createNotification(userId, null, null, title, message, type, null, null, null);
    }

    @Transactional
    public Notification notifyUser(
            String userId,
            String platform,
            String category,
            String title,
            String message,
            String type,
            String referenceId
    ) {
        return createNotification(userId, platform, category, title, message, type, referenceId, null, null);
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
            String senderName
    ) {
        if (userId == null || userId.isBlank()) {
            return null;
        }
        if (!userRepository.existsById(userId)) {
            log.warn("Cannot create notification for non-existent userId: title={}, userId={}", title, userId);
            return null;
        }

        // Check user notification preferences
        Optional<UserNotificationPreference> optPref = preferenceRepository.findByUserId(userId);
        if (optPref.isPresent()) {
            UserNotificationPreference pref = optPref.get();
            if (Boolean.FALSE.equals(pref.getBrowserNotifications()) && Boolean.FALSE.equals(pref.getEmailNotifications())) {
                // User disabled all notifications
                return null;
            }
            if ("Appointments".equalsIgnoreCase(category) && Boolean.FALSE.equals(pref.getAppointmentAlerts())) {
                return null;
            }
            if ("Job Opportunities".equalsIgnoreCase(category) && Boolean.FALSE.equals(pref.getJobAlerts())) {
                return null;
            }
            if ("System Alerts".equalsIgnoreCase(category) && Boolean.FALSE.equals(pref.getSystemAlerts())) {
                return null;
            }
        }

        // Resolve platform if blank
        String activePlatform = (platform != null && !platform.isBlank())
                ? platform.toUpperCase()
                : determinePlatform(userId, null);

        Notification notification = new Notification();
        notification.setUserId(userId);
        notification.setPlatform(clip(activePlatform, 64));
        notification.setCategory(clip(category != null ? category : "System Alerts", 128));
        notification.setTitle(clip(title != null ? title : "Notification", 191));
        notification.setMessage(message != null ? message : "");
        notification.setType(clip(type == null || type.isBlank() ? "SYSTEM" : type, 191));
        notification.setReferenceId(clip(referenceId, 191));
        notification.setSenderId(clip(senderId, 191));
        notification.setSenderName(clip(senderName, 191));
        notification.setIsRead(false);
        notification.setIsDeleted(false);

        Notification saved = notificationRepository.save(notification);

        // Real-time Push via SSE to all active browser connections of this recipient
        Map<String, Object> ssePayload = new LinkedHashMap<>();
        ssePayload.put("id", saved.getId());
        ssePayload.put("userId", saved.getUserId());
        ssePayload.put("platform", saved.getPlatform());
        ssePayload.put("category", saved.getCategory());
        ssePayload.put("title", saved.getTitle());
        ssePayload.put("message", saved.getMessage());
        ssePayload.put("type", saved.getType());
        ssePayload.put("referenceId", saved.getReferenceId());
        ssePayload.put("senderId", saved.getSenderId());
        ssePayload.put("senderName", saved.getSenderName());
        ssePayload.put("targetTab", resolveTargetTab(saved.getPlatform(), saved.getCategory()));
        ssePayload.put("isRead", false);
        ssePayload.put("createdAt", saved.getCreatedAt() != null ? saved.getCreatedAt().toString() : Instant.now().toString());

        long unreadCount = "HOSPITAL".equalsIgnoreCase(activePlatform)
                ? notificationRepository.countByUserIdAndPlatformAndIsReadFalseAndIsDeletedFalse(userId, "HOSPITAL")
                : notificationRepository.countByUserIdAndIsReadFalseAndIsDeletedFalse(userId);
        ssePayload.put("unreadCount", unreadCount);

        sseManager.sendToUser(userId, ssePayload);

        return saved;
    }

    @Transactional
    public void notifyRole(
            String role,
            String platform,
            String category,
            String title,
            String message,
            String type,
            String referenceId,
            String senderId,
            String senderName
    ) {
        List<User> users = userRepository.findByRoleOrderByCreatedAtDesc(role);
        for (User u : users) {
            createNotification(u.getId(), platform, category, title, message, type, referenceId, senderId, senderName);
        }
    }

    @Transactional
    public void notifyHospitalStaff(
            String hospitalId,
            String category,
            String title,
            String message,
            String type,
            String referenceId,
            String senderId,
            String senderName
    ) {
        notifyHospitalCareTeam(hospitalId, "ALL", null, category, title, message, type, referenceId, senderId, senderName);
    }

    @Transactional
    public void notifyAdmins(
            String category,
            String title,
            String message,
            String type,
            String referenceId,
            String senderId,
            String senderName
    ) {
        notifyRole("ADMIN", "ADMIN", category, title, message, type, referenceId, senderId, senderName);
    }

    @Transactional
    public void notifyAdminsOnceForReference(
            String category,
            String title,
            String message,
            String type,
            String referenceId,
            String senderId,
            String senderName
    ) {
        List<User> admins = userRepository.findByRoleOrderByCreatedAtDesc("ADMIN");
        for (User admin : admins) {
            if (referenceId != null && !referenceId.isBlank()) {
                boolean alreadyNotified = notificationRepository
                        .findByUserIdAndIsDeletedFalseOrderByCreatedAtDesc(admin.getId())
                        .stream()
                        .anyMatch(n -> referenceId.equals(n.getReferenceId())
                                && (type == null || type.equalsIgnoreCase(n.getType())));
                if (alreadyNotified) {
                    continue;
                }
            }
            createNotification(admin.getId(), "ADMIN", category, title, message, type, referenceId, senderId, senderName);
        }
    }

    // =========================================================================
    // APPOINTMENT TWO-WAY LIFECYCLE NOTIFICATIONS
    // =========================================================================

    @Transactional
    public void onPatientBookedAppointment(HospitalAppointment appt, String patientName) {
        String msg = (patientName != null ? patientName : "Patient") + " requested an appointment on "
                + appt.getAppointmentDate() + " at " + appt.getAppointmentTime() + ".";
        notifyHospitalStaff(
                appt.getHospitalId(),
                "Appointments",
                "New Appointment Request",
                msg,
                "APPOINTMENT",
                appt.getId(),
                appt.getPatientUserId(),
                patientName
        );
    }

    @Transactional
    public void onHospitalAcceptedAppointment(HospitalAppointment appt, String hospitalName, String doctorName) {
        String msg = "Your appointment with " + (doctorName != null ? doctorName : "your doctor")
                + " at " + (hospitalName != null ? hospitalName : "the hospital")
                + " on " + appt.getAppointmentDate() + " at " + appt.getAppointmentTime() + " is confirmed.";

        String patientPlatform = determinePlatform(appt.getPatientUserId(), null);
        createNotification(
                appt.getPatientUserId(),
                patientPlatform,
                "Appointments",
                "Appointment Confirmed",
                msg,
                "APPOINTMENT",
                appt.getId(),
                appt.getHospitalId(),
                hospitalName
        );
    }

    @Transactional
    public void onHospitalRejectedAppointment(HospitalAppointment appt, String hospitalName, String reason) {
        String msg = "Your appointment request for " + appt.getAppointmentDate() + " was declined by "
                + (hospitalName != null ? hospitalName : "the hospital")
                + (reason != null && !reason.isBlank() ? ": " + reason : ".");

        String patientPlatform = determinePlatform(appt.getPatientUserId(), null);
        createNotification(
                appt.getPatientUserId(),
                patientPlatform,
                "Appointments",
                "Appointment Declined",
                msg,
                "APPOINTMENT",
                appt.getId(),
                appt.getHospitalId(),
                hospitalName
        );
    }

    @Transactional
    public void onHospitalRescheduledAppointment(HospitalAppointment appt, String hospitalName, String newDate, String newTime) {
        String msg = (hospitalName != null ? hospitalName : "The hospital") + " proposed a new schedule: "
                + newDate + " at " + newTime + ". Please review and accept or decline.";

        String patientPlatform = determinePlatform(appt.getPatientUserId(), null);
        createNotification(
                appt.getPatientUserId(),
                patientPlatform,
                "Appointments",
                "Appointment Rescheduled - Action Required",
                msg,
                "APPOINTMENT",
                appt.getId(),
                appt.getHospitalId(),
                hospitalName
        );
    }

    @Transactional
    public void onPatientRescheduleResponse(HospitalAppointment appt, boolean accepted, String patientName, String notes) {
        String title = accepted ? "Patient Accepted Reschedule" : "Patient Declined Reschedule";
        String msg = (patientName != null ? patientName : "Patient") + (accepted ? " accepted" : " declined")
                + " the proposed schedule for appointment on " + appt.getAppointmentDate() + " at " + appt.getAppointmentTime()
                + (notes != null && !notes.isBlank() ? " (" + notes + ")" : ".");

        notifyHospitalStaff(
                appt.getHospitalId(),
                "Appointments",
                title,
                msg,
                "APPOINTMENT",
                appt.getId(),
                appt.getPatientUserId(),
                patientName
        );
    }

    // =========================================================================
    // UNIFIED NOTIFICATIONS QUERY
    // =========================================================================

    public Map<String, Object> getUnifiedNotificationsForUser(
            String userId,
            String userEmail,
            String userRole,
            String filter,
            String requestedPlatform,
            String requestedCategory
    ) {
        String activePlatform = resolvePlatform(userId, userRole, requestedPlatform);
        List<String> platformCategories = getCategoriesForPlatform(activePlatform);

        Set<String> dismissedIds = dismissalRepository.findByUserId(userId).stream()
                .map(NotificationDismissal::getNotificationId)
                .collect(Collectors.toSet());

        List<Map<String, Object>> unified = new ArrayList<>();

        // 1. Fetch system & platform notifications
        List<Notification> sysList = notificationRepository.findByUserIdAndIsDeletedFalseOrderByCreatedAtDesc(userId);
        for (Notification n : sysList) {
            if (dismissedIds.contains(n.getId())) continue;

            String nPlatform = n.getPlatform();
            if (nPlatform != null && !nPlatform.isBlank()) {
                if (!nPlatform.equalsIgnoreCase(activePlatform)) {
                    continue;
                }
            } else {
                if ("CAREER_BREAK".equalsIgnoreCase(activePlatform) && isPregnancyTitle(n.getTitle())) {
                    continue;
                }
                if ("PREGNANT".equalsIgnoreCase(activePlatform) && isCareerTitle(n.getTitle())) {
                    continue;
                }
            }

            String cat = n.getCategory();
            if (cat == null || cat.isBlank()) {
                cat = inferCategory(activePlatform, n.getType(), n.getTitle());
            }

            Map<String, Object> map = new HashMap<>();
            map.put("id", n.getId());
            map.put("userId", n.getUserId());
            map.put("platform", activePlatform);
            map.put("category", cat);
            map.put("title", n.getTitle());
            map.put("message", n.getMessage());
            map.put("description", n.getMessage());
            map.put("type", n.getType() != null ? n.getType() : "SYSTEM");
            map.put("referenceId", n.getReferenceId());
            map.put("senderId", n.getSenderId());
            map.put("senderName", n.getSenderName());
            map.put("targetTab", resolveTargetTab(activePlatform, cat));
            map.put("isRead", Boolean.TRUE.equals(n.getIsRead()));
            map.put("createdAt", n.getCreatedAt() != null ? n.getCreatedAt().toString() : Instant.now().toString());
            map.put("source", "SYSTEM");
            unified.add(map);
        }

        // 2. Health notifications (Strictly isolated: ONLY included for PREGNANT platform)
        if ("PREGNANT".equalsIgnoreCase(activePlatform) && userEmail != null && !userEmail.isBlank()) {
            List<HealthNotification> healthList = healthNotificationRepository
                    .findByUserEmailAndIsDeletedFalseOrderByCreatedAtDesc(userEmail.toLowerCase());
            for (HealthNotification hn : healthList) {
                if (dismissedIds.contains(hn.getId())) continue;

                String mappedCategory = mapHealthTypeToCategory(hn.getType());

                Map<String, Object> map = new HashMap<>();
                map.put("id", hn.getId());
                map.put("userId", hn.getUserId() != null ? hn.getUserId() : userId);
                map.put("platform", "PREGNANT");
                map.put("category", mappedCategory);
                map.put("title", hn.getTitle());
                map.put("message", hn.getMessage());
                map.put("description", hn.getMessage());
                map.put("type", hn.getType() != null ? hn.getType() : "HEALTH");
                map.put("referenceId", hn.getMedicineId());
                map.put("targetTab", resolveTargetTab("PREGNANT", mappedCategory));
                map.put("isRead", Boolean.TRUE.equals(hn.getIsRead()));
                map.put("isActioned", Boolean.TRUE.equals(hn.getIsActioned()));
                map.put("scheduledTime", hn.getScheduledTime());
                map.put("medicineId", hn.getMedicineId());
                map.put("createdAt", hn.getCreatedAt() != null ? hn.getCreatedAt().toString() : Instant.now().toString());
                map.put("source", "HEALTH");
                unified.add(map);
            }
        }

        // Sort descending by createdAt
        unified.sort((a, b) -> {
            String tA = (String) a.get("createdAt");
            String tB = (String) b.get("createdAt");
            if (tA == null && tB == null) return 0;
            if (tA == null) return 1;
            if (tB == null) return -1;
            return tB.compareTo(tA);
        });

        // Compute dynamic category summary
        List<Map<String, Object>> dynamicCategories = new ArrayList<>();
        for (String catName : platformCategories) {
            long totalCount = unified.stream()
                    .filter(n -> catName.equalsIgnoreCase((String) n.get("category")))
                    .count();
            long unreadInCat = unified.stream()
                    .filter(n -> catName.equalsIgnoreCase((String) n.get("category")) && !Boolean.TRUE.equals(n.get("isRead")))
                    .count();

            Map<String, Object> catMap = new LinkedHashMap<>();
            catMap.put("id", catName.toLowerCase().replace(" ", "-"));
            catMap.put("name", catName);
            catMap.put("count", totalCount);
            catMap.put("unreadCount", unreadInCat);
            catMap.put("targetTab", resolveTargetTab(activePlatform, catName));
            dynamicCategories.add(catMap);
        }

        // Filter by category if requested
        List<Map<String, Object>> filteredList = unified;
        if (requestedCategory != null && !requestedCategory.isBlank() && !"ALL".equalsIgnoreCase(requestedCategory)) {
            String targetCat = requestedCategory.trim();
            filteredList = filteredList.stream()
                    .filter(n -> targetCat.equalsIgnoreCase((String) n.get("category"))
                            || targetCat.equalsIgnoreCase((String) n.get("id"))
                            || targetCat.replace("-", " ").equalsIgnoreCase((String) n.get("category")))
                    .collect(Collectors.toList());
        }

        // Filter by read/unread
        if ("UNREAD".equalsIgnoreCase(filter)) {
            filteredList = filteredList.stream()
                    .filter(n -> !Boolean.TRUE.equals(n.get("isRead")))
                    .collect(Collectors.toList());
        } else if ("READ".equalsIgnoreCase(filter)) {
            filteredList = filteredList.stream()
                    .filter(n -> Boolean.TRUE.equals(n.get("isRead")))
                    .collect(Collectors.toList());
        }

        long unreadCount = unified.stream().filter(n -> !Boolean.TRUE.equals(n.get("isRead"))).count();
        long readCount = unified.stream().filter(n -> Boolean.TRUE.equals(n.get("isRead"))).count();

        Map<String, Object> response = new LinkedHashMap<>();
        response.put("platform", activePlatform);
        response.put("categories", dynamicCategories);
        response.put("notifications", filteredList);
        response.put("unreadCount", unreadCount);
        response.put("readCount", readCount);
        response.put("totalCount", unified.size());
        return response;
    }

    public Map<String, Object> getCategoriesSummaryForUser(String userId, String userEmail, String userRole, String requestedPlatform) {
        Map<String, Object> unified = getUnifiedNotificationsForUser(userId, userEmail, userRole, "ALL", requestedPlatform, null);
        return Map.of(
                "platform", unified.get("platform"),
                "categories", unified.get("categories"),
                "unreadCount", unified.get("unreadCount"),
                "totalCount", unified.get("totalCount")
        );
    }

    public List<Notification> getRecentForUser(String userId) {
        return notificationRepository.findTop5ByUserIdAndIsDeletedFalseOrderByCreatedAtDesc(userId);
    }

    @Transactional
    public boolean deleteOneForUser(String userId, String userEmail, String notificationId) {
        boolean foundAndDeleted = false;

        Optional<Notification> optSys = notificationRepository.findByIdAndUserId(notificationId, userId);
        if (optSys.isPresent()) {
            Notification n = optSys.get();
            n.setIsDeleted(true);
            n.setDeletedAt(Instant.now());
            notificationRepository.save(n);
            foundAndDeleted = true;
        }

        Optional<HealthNotification> optHealth = healthNotificationRepository.findById(notificationId);
        if (optHealth.isPresent()) {
            HealthNotification hn = optHealth.get();
            boolean belongsToUser = (hn.getUserId() != null && userId.equals(hn.getUserId()))
                    || (userEmail != null && hn.getUserEmail() != null && userEmail.equalsIgnoreCase(hn.getUserEmail()));
            if (belongsToUser) {
                hn.setIsDeleted(true);
                hn.setDeletedAt(Instant.now());
                healthNotificationRepository.save(hn);
                foundAndDeleted = true;
            }
        }

        if (foundAndDeleted && !dismissalRepository.existsByUserIdAndNotificationId(userId, notificationId)) {
            dismissalRepository.save(new NotificationDismissal(userId, notificationId));
        }

        return foundAndDeleted;
    }

    @Transactional
    public int deleteSelectedForUser(String userId, String userEmail, List<String> notificationIds) {
        if (notificationIds == null || notificationIds.isEmpty()) {
            return 0;
        }

        int count = 0;
        List<Notification> sysList = notificationRepository.findByIdInAndUserId(notificationIds, userId);
        for (Notification n : sysList) {
            n.setIsDeleted(true);
            n.setDeletedAt(Instant.now());
            count++;
        }
        if (!sysList.isEmpty()) {
            notificationRepository.saveAll(sysList);
        }

        if (userEmail != null && !userEmail.isBlank()) {
            List<HealthNotification> healthList = healthNotificationRepository
                    .findByIdInAndUserEmailIgnoreCase(notificationIds, userEmail.toLowerCase());
            for (HealthNotification hn : healthList) {
                hn.setIsDeleted(true);
                hn.setDeletedAt(Instant.now());
                count++;
            }
            if (!healthList.isEmpty()) {
                healthNotificationRepository.saveAll(healthList);
            }
        }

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
        clearAllForUser(userId, null);
    }

    @Transactional
    public int clearAllForUser(String userId, String userEmail) {
        int count = 0;
        List<Notification> sysList = notificationRepository.findByUserIdAndIsDeletedFalseOrderByCreatedAtDesc(userId);
        for (Notification n : sysList) {
            n.setIsDeleted(true);
            n.setDeletedAt(Instant.now());
            count++;
        }
        if (!sysList.isEmpty()) {
            notificationRepository.saveAll(sysList);
        }

        if (userEmail != null && !userEmail.isBlank()) {
            List<HealthNotification> healthList = healthNotificationRepository
                    .findByUserEmailAndIsDeletedFalseOrderByCreatedAtDesc(userEmail.toLowerCase());
            for (HealthNotification hn : healthList) {
                hn.setIsDeleted(true);
                hn.setDeletedAt(Instant.now());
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
        List<Notification> unreadSys = notificationRepository.findByUserIdAndIsReadFalseAndIsDeletedFalse(userId);
        for (Notification n : unreadSys) {
            n.setIsRead(true);
        }
        if (!unreadSys.isEmpty()) {
            notificationRepository.saveAll(unreadSys);
        }

        if (userEmail != null && !userEmail.isBlank()) {
            List<HealthNotification> healthList = healthNotificationRepository
                    .findByUserEmailAndIsDeletedFalseOrderByCreatedAtDesc(userEmail.toLowerCase());
            List<HealthNotification> unreadHealth = healthList.stream()
                    .filter(h -> !Boolean.TRUE.equals(h.getIsRead()))
                    .peek(h -> h.setIsRead(true))
                    .collect(Collectors.toList());
            if (!unreadHealth.isEmpty()) {
                healthNotificationRepository.saveAll(unreadHealth);
            }
        }
    }

    @Transactional
    public boolean markOneRead(String userId, String userEmail, String notificationId) {
        Optional<Notification> optSys = notificationRepository.findByIdAndUserId(notificationId, userId);
        if (optSys.isPresent()) {
            Notification n = optSys.get();
            n.setIsRead(true);
            notificationRepository.save(n);
            return true;
        }

        Optional<HealthNotification> optHealth = healthNotificationRepository.findById(notificationId);
        if (optHealth.isPresent()) {
            HealthNotification hn = optHealth.get();
            boolean belongsToUser = (hn.getUserId() != null && userId.equals(hn.getUserId()))
                    || (userEmail != null && hn.getUserEmail() != null && userEmail.equalsIgnoreCase(hn.getUserEmail()));
            if (belongsToUser) {
                hn.setIsRead(true);
                healthNotificationRepository.save(hn);
                return true;
            }
        }

        return false;
    }

    // =========================================================================
    // PREFERENCES
    // =========================================================================

    public UserNotificationPreference getPreferences(String userId) {
        return preferenceRepository.findByUserId(userId).orElseGet(() -> {
            UserNotificationPreference defaultPref = new UserNotificationPreference();
            defaultPref.setUserId(userId);
            return preferenceRepository.save(defaultPref);
        });
    }

    @Transactional
    public UserNotificationPreference updatePreferences(String userId, Map<String, Object> body) {
        UserNotificationPreference pref = getPreferences(userId);
        if (body.containsKey("emailNotifications")) {
            pref.setEmailNotifications(Boolean.TRUE.equals(body.get("emailNotifications")));
        }
        if (body.containsKey("browserNotifications")) {
            pref.setBrowserNotifications(Boolean.TRUE.equals(body.get("browserNotifications")));
        }
        if (body.containsKey("appointmentAlerts")) {
            pref.setAppointmentAlerts(Boolean.TRUE.equals(body.get("appointmentAlerts")));
        }
        if (body.containsKey("jobAlerts")) {
            pref.setJobAlerts(Boolean.TRUE.equals(body.get("jobAlerts")));
        }
        if (body.containsKey("systemAlerts")) {
            pref.setSystemAlerts(Boolean.TRUE.equals(body.get("systemAlerts")));
        }
        if (body.containsKey("hospitalAlerts")) {
            pref.setHospitalAlerts(Boolean.TRUE.equals(body.get("hospitalAlerts")));
        }
        return preferenceRepository.save(pref);
    }

    private static String mapHealthTypeToCategory(String type) {
        if (type == null) return "Pregnancy Health";
        switch (type.toUpperCase()) {
            case "MEDICATION": return "Medications";
            case "DIET": return "Diet Plans";
            case "APPOINTMENT": return "Appointments";
            case "VITALS":
            case "HEALTH":
            default:
                return "Medical Reports";
        }
    }

    private static String inferCategory(String platform, String type, String title) {
        String t = (title + " " + (type != null ? type : "")).toLowerCase();
        if ("PREGNANT".equalsIgnoreCase(platform)) {
            if (t.contains("appoint") || t.contains("visit") || t.contains("slot")) return "Appointments";
            if (t.contains("diet") || t.contains("nutrition") || t.contains("meal")) return "Diet Plans";
            if (t.contains("medic") || t.contains("pill") || t.contains("dose") || t.contains("supplement")) return "Medications";
            if (t.contains("report") || t.contains("lab") || t.contains("scan") || t.contains("test")) return "Medical Reports";
            if (t.contains("message") || t.contains("hospital")) return "Hospital Messages";
            if (t.contains("week") || t.contains("trimester") || t.contains("baby")) return "Pregnancy Updates";
            return "Pregnancy Health";
        }
        if ("MATERNITY_LEAVE".equalsIgnoreCase(platform)) {
            if (t.contains("apply") || t.contains("request") || t.contains("form")) return "Leave Applications";
            if (t.contains("approv") || t.contains("confirm")) return "Leave Approval";
            if (t.contains("hr") || t.contains("message")) return "HR Messages";
            if (t.contains("salary") || t.contains("benefit") || t.contains("pay") || t.contains("scheme")) return "Salary & Benefits";
            if (t.contains("balance") || t.contains("remain") || t.contains("days")) return "Leave Balance";
            if (t.contains("return") || t.contains("resume") || t.contains("restart")) return "Return-to-Work";
            return "Company Updates";
        }
        if ("CAREER_BREAK".equalsIgnoreCase(platform)) {
            if (t.contains("job") || t.contains("open") || t.contains("hire")) return "Job Opportunities";
            if (t.contains("course") || t.contains("enroll") || t.contains("cert")) return "Course Recommendations";
            if (t.contains("skill") || t.contains("learn")) return "Skill Development";
            if (t.contains("resume") || t.contains("passport")) return "Resume Updates";
            if (t.contains("assess") || t.contains("score")) return "Career Assessment";
            if (t.contains("interview") || t.contains("call")) return "Interviews";
            if (t.contains("returnship")) return "Returnships";
            return "Recruiter Messages";
        }
        if ("PLACED_EMPLOYEE".equalsIgnoreCase(platform)) {
            if (t.contains("referral") || t.contains("refer")) return "Referrals";
            if (t.contains("offer")) return "Offer Letters";
            if (t.contains("onboard")) return "Onboarding";
            if (t.contains("train")) return "Training";
            return "Workplace Updates";
        }
        if ("HOSPITAL".equalsIgnoreCase(platform)) {
            if (t.contains("patient") || t.contains("regist")) return "Patient Registrations";
            if (t.contains("appoint") || t.contains("slot")) return "Appointments";
            if (t.contains("prescri") || t.contains("medic")) return "Prescriptions";
            if (t.contains("diet") || t.contains("nutri")) return "Diet Plans";
            if (t.contains("report") || t.contains("lab")) return "Medical Reports";
            if (t.contains("follow")) return "Follow-ups";
            return "Patient Messages";
        }
        if ("RECRUITER".equalsIgnoreCase(platform) || "EMPLOYER".equalsIgnoreCase(platform)) {
            if (t.contains("interview")) return "Interview Invitations";
            if (t.contains("status")) return "Application Status";
            if (t.contains("candidate") || t.contains("applicant")) return "Candidate Applications";
            return "Recruitment Messages";
        }
        if ("ADMIN".equalsIgnoreCase(platform)) {
            if (t.contains("user") || t.contains("regist")) return "User Registrations";
            if (t.contains("hospital")) return "Hospital Verification";
            if (t.contains("employer") || t.contains("recruiter")) return "Employer Verification";
            if (t.contains("ticket") || t.contains("support")) return "Support Tickets";
            if (t.contains("report") || t.contains("issue")) return "Reported Issues";
            if (t.contains("alert") || t.contains("system")) return "System Alerts";
            return "Account Updates";
        }
        return "System Alerts";
    }

    private static boolean isPregnancyTitle(String title) {
        if (title == null) return false;
        String t = title.toLowerCase();
        return t.contains("pregnancy") || t.contains("prenatal") || t.contains("trimester") || t.contains("fetal")
                || t.contains("ultrasound") || t.contains("mcp card") || t.contains("antenatal");
    }

    private static boolean isCareerTitle(String title) {
        if (title == null) return false;
        String t = title.toLowerCase();
        return t.contains("interview") || t.contains("resume") || t.contains("application")
                || t.contains("recruiter") || t.contains("job opportunity") || t.contains("returnship");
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
        Notification n = createNotification(userId, platform, category, title, message, type, referenceId, senderId, senderName);
        if (n != null && targetRole != null) {
            n.setTargetRole(clip(targetRole, 64));
            return notificationRepository.save(n);
        }
        return n;
    }

    private String clip(String value, int maxLen) {
        if (value == null) return null;
        return value.length() <= maxLen ? value : value.substring(0, maxLen);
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

        // 1. If assigned doctor staff ID is provided and has a linked userId (legacy), include only if non-null
        if (assignedDoctorStaffId != null && !assignedDoctorStaffId.isBlank()) {
            staffRepository.findByIdAndHospitalId(assignedDoctorStaffId, hospitalId)
                    .filter(s -> Boolean.TRUE.equals(s.getIsActive()) && s.getUserId() != null && !s.getUserId().isBlank())
                    .ifPresent(s -> recipientUserIds.add(s.getUserId()));
        }

        // 2. Always include Hospital Administrators for hospital care team & patient-hospital communications
        staffRepository.findByHospitalIdAndStaffRoleAndIsActiveTrueOrderByFullNameAsc(hospitalId, "HOSPITAL_ADMIN")
                .forEach(s -> {
                    if (s.getUserId() != null && !s.getUserId().isBlank()) {
                        recipientUserIds.add(s.getUserId());
                    }
                });

        facilityRepository.findById(hospitalId).ifPresent(facility -> {
            if (facility.getOwnerUserId() != null && !facility.getOwnerUserId().isBlank()) {
                recipientUserIds.add(facility.getOwnerUserId());
            }
        });

        // Create notification for each resolved recipient
        for (String rUserId : recipientUserIds) {
            Notification n = createNotification(
                    rUserId,
                    "HOSPITAL",
                    category != null ? category : "Appointments",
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

        try {
            HealthNotification hn = new HealthNotification();
            hn.setUserId(patientUserId);
            String resolvedEmail = (patientEmail != null && !patientEmail.isBlank())
                    ? patientEmail.trim().toLowerCase()
                    : (patientUserId != null && !patientUserId.isBlank()
                            ? "mobile-" + patientUserId + "@mobile.local"
                            : "patient@careerbridge.org");
            hn.setUserEmail(resolvedEmail);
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

}
