package com.careerbridge.dashboard;

import com.careerbridge.common.ResponseMapper;
import com.careerbridge.profiles.Profile;
import com.careerbridge.profiles.UserSupportRequirement;
import com.careerbridge.profiles.UserSupportRequirementRepository;
import com.careerbridge.users.User;
import org.springframework.stereotype.Service;

import java.util.*;
import java.util.stream.Collectors;

@Service
public class DashboardConfigurationService {

    private final UserSupportRequirementRepository supportRequirementRepository;

    public DashboardConfigurationService(UserSupportRequirementRepository supportRequirementRepository) {
        this.supportRequirementRepository = supportRequirementRepository;
    }

    public List<String> resolveUserSupportNeeds(String userId, Profile profile) {
        if (userId != null && !userId.isBlank()) {
            List<UserSupportRequirement> rows = supportRequirementRepository.findByUserIdOrderByCreatedAtAsc(userId);
            if (!rows.isEmpty()) {
                List<String> list = new ArrayList<>();
                for (UserSupportRequirement row : rows) {
                    String norm = normalizeSupportKey(row.getRequirementCode());
                    if (!norm.isBlank() && !list.contains(norm)) {
                        list.add(norm);
                    }
                }
                if (!list.isEmpty()) {
                    return list;
                }
            }
        }
        return parseSupportRequirements(profile != null ? profile.getAdditionalSupportRequirements() : null);
    }

    public Map<String, Object> buildPersonalizedConfiguration(User user, Profile profile) {
        String role = user.getRole() != null ? user.getRole().toUpperCase().trim() : "RETURNER";
        Map<String, Object> response = new LinkedHashMap<>();
        response.put("userId", user.getId());
        response.put("email", user.getEmail());
        response.put("role", role);

        // 1. ADMIN ROLE DASHBOARD CONFIGURATION (PRESERVED)
        if ("ADMIN".equals(role)) {
            response.put("dashboardType", "ADMIN_COMMAND_CENTER");
            response.put("dashboardTitle", "Platform Administration Command Center");
            response.put("dashboardSubtitle", "Hospital verification requests, system audit logging, tickets, and user oversight");
            response.put("welcomeMessage", "Welcome back, Administrator. Manage platform verification requests, user governance, and audit logs.");
            response.put("isOnboardingCompleted", true);
            response.put("primarySituation", "ADMIN");
            response.put("lifeSituation", "ADMIN");
            response.put("supportRequirements", Collections.emptyList());
            response.put("selectedNeeds", Collections.emptyList());
            response.put("dashboardSections", Collections.emptyList());
            response.put("widgetConfigs", Collections.emptyList());
            response.put("sidebarItems", Collections.emptyList());
            response.put("routeIds", Collections.emptyList());
            response.put("preferences", Collections.emptyMap());
            response.put("activeWidgets", List.of(
                    "PLATFORM_OVERVIEW_WIDGET",
                    "USER_MANAGEMENT_WIDGET",
                    "HOSPITAL_VERIFICATIONS_WIDGET",
                    "AUDIT_LOG_WIDGET",
                    "SUPPORT_TICKETS_WIDGET"
            ));
            response.put("quickActions", List.of(
                    Map.of("id", "verify-hospitals", "label", "Hospital Verifications", "action", "admin-hospitals"),
                    Map.of("id", "audit-logs", "label", "System Audit Logs", "action", "admin-audit"),
                    Map.of("id", "manage-users", "label", "Manage Accounts", "action", "admin-users")
            ));
            response.put("user", ResponseMapper.userWithProfile(user, null));
            return response;
        }

        // 2. HOSPITAL / CLINICAL ROLE DASHBOARD CONFIGURATION (PRESERVED)
        if ("HOSPITAL_ADMIN".equals(role) || "DOCTOR".equals(role) || "NURSE".equals(role)
                || "RECEPTIONIST".equals(role) || "NUTRITIONIST".equals(role) || "HOSPITAL".equals(role)) {
            response.put("dashboardType", "HOSPITAL_PORTAL_DASHBOARD");
            response.put("dashboardTitle", "Maternal Healthcare Hospital Operations");
            response.put("dashboardSubtitle", "Patient directory, doctor availability, appointment bookings, prescriptions, and diet plans");
            response.put("welcomeMessage", "Welcome to the Hospital Operations Portal. Coordinate patient care, appointments, and clinical plans.");
            response.put("isOnboardingCompleted", true);
            response.put("primarySituation", "HOSPITAL");
            response.put("lifeSituation", "HOSPITAL");
            response.put("supportRequirements", Collections.emptyList());
            response.put("selectedNeeds", Collections.emptyList());
            response.put("dashboardSections", Collections.emptyList());
            response.put("widgetConfigs", Collections.emptyList());
            response.put("sidebarItems", Collections.emptyList());
            response.put("routeIds", Collections.emptyList());
            response.put("preferences", Collections.emptyMap());
            response.put("activeWidgets", List.of(
                    "PATIENT_DIRECTORY_WIDGET",
                    "APPOINTMENT_SCHEDULE_WIDGET",
                    "DIET_MEDICATION_MANAGER_WIDGET",
                    "DOCTOR_AVAILABILITY_WIDGET",
                    "HOSPITAL_NOTIFICATIONS_WIDGET"
            ));
            response.put("quickActions", List.of(
                    Map.of("id", "patient-management", "label", "Patient Management", "action", "hospital-patients"),
                    Map.of("id", "appointments", "label", "Appointments & Slots", "action", "hospital-appointments"),
                    Map.of("id", "doctors", "label", "Doctor Availability", "action", "hospital-doctors")
            ));
            response.put("user", ResponseMapper.userWithProfile(user, null));
            return response;
        }

        // 3. EMPLOYER / RECRUITER ROLE DASHBOARD CONFIGURATION (PRESERVED)
        if ("EMPLOYER".equals(role)) {
            response.put("dashboardType", "EMPLOYER_PORTAL_DASHBOARD");
            response.put("dashboardTitle", "Talent Acquisition & Returnship Center");
            response.put("dashboardSubtitle", "Candidate sourcing, women comeback recruitment, active listings, and application pipeline");
            response.put("welcomeMessage", "Welcome to your Talent Acquisition Hub. Discover qualified returners and manage active listings.");
            response.put("isOnboardingCompleted", true);
            response.put("primarySituation", "EMPLOYER");
            response.put("lifeSituation", "EMPLOYER");
            response.put("supportRequirements", Collections.emptyList());
            response.put("selectedNeeds", Collections.emptyList());
            response.put("dashboardSections", Collections.emptyList());
            response.put("widgetConfigs", Collections.emptyList());
            response.put("sidebarItems", Collections.emptyList());
            response.put("routeIds", Collections.emptyList());
            response.put("preferences", Collections.emptyMap());
            response.put("activeWidgets", List.of(
                    "CANDIDATE_SEARCH_WIDGET",
                    "ACTIVE_JOB_POSTINGS_WIDGET",
                    "APPLICATIONS_PIPELINE_WIDGET",
                    "COMPANY_VERIFICATION_WIDGET"
            ));
            response.put("quickActions", List.of(
                    Map.of("id", "post-job", "label", "Post Returnship Role", "action", "employer-postings"),
                    Map.of("id", "pipeline", "label", "View Candidate Pipeline", "action", "employer-pipeline"),
                    Map.of("id", "talent-search", "label", "Discover Returners", "action", "employer-talent")
            ));
            response.put("user", ResponseMapper.userWithProfile(user, null));
            return response;
        }

        // 4. WOMEN / RETURNER / GENERAL USER ROLE CONFIGURATION
        String rawSituation = profile != null ? profile.getLifeSituation() : null;
        if (rawSituation == null || rawSituation.isBlank()) {
            rawSituation = "CAREER_BREAK_RETURN";
        }
        String normalizedSituation = normalizeSituation(rawSituation);
        List<String> supportList = resolveUserSupportNeeds(user.getId(), profile);

        Map<String, Object> preferences = extractPreferences(profile);
        String firstName = extractFirstName(user, profile);

        boolean hasExplicitCompletion = profile != null
                && (Boolean.TRUE.equals(profile.getOnboardingCompleted())
                || "COMPLETED".equalsIgnoreCase(profile.getOnboardingStatus()));

        boolean isOnboardingCompleted = hasExplicitCompletion
                || (profile != null
                && profile.getLifeSituation() != null
                && !profile.getLifeSituation().isBlank()
                && !supportList.isEmpty());

        String dashboardType = mapToDashboardType(normalizedSituation);
        String dashboardTitle = buildDynamicDashboardTitle(normalizedSituation, supportList);
        String dashboardSubtitle = buildDynamicSubtitle(normalizedSituation, supportList, preferences);
        String welcomeMessage = buildDynamicWelcomeMessage(firstName, normalizedSituation, supportList, preferences);

        // Build ordered dashboard sections, widget configs, and deduplicated sidebar items
        List<Map<String, Object>> dashboardSections = new ArrayList<>();
        List<Map<String, Object>> widgetConfigs = new ArrayList<>();
        Set<String> activeWidgets = new LinkedHashSet<>();
        Map<String, Map<String, Object>> sidebarMap = new LinkedHashMap<>();

        // Always include My Dashboard first
        sidebarMap.put("dashboard", createSidebarItem("dashboard", "My Dashboard", "layout-dashboard", "Home", null));

        int order = 1;
        for (String need : supportList) {
            Map<String, Object> section = mapNeedToSection(need, order, normalizedSituation, preferences);
            if (section != null) {
                dashboardSections.add(section);
                order++;
            }

            List<Map<String, Object>> needWidgets = mapNeedToWidgets(need, normalizedSituation, preferences);
            for (Map<String, Object> w : needWidgets) {
                String wid = String.valueOf(w.get("widgetId"));
                if (!activeWidgets.contains(wid)) {
                    activeWidgets.add(wid);
                    widgetConfigs.add(w);
                }
            }

            List<Map<String, Object>> navItems = mapNeedToSidebarItems(need, normalizedSituation);
            for (Map<String, Object> nav : navItems) {
                String navId = String.valueOf(nav.get("id"));
                sidebarMap.putIfAbsent(navId, nav);
            }
        }

        // Always include My Profile and Settings at the end
        sidebarMap.put("profile", createSidebarItem("profile", "My Profile", "user", null, null));
        sidebarMap.put("settings", createSidebarItem("settings", "Settings", "settings", null, null));

        List<Map<String, Object>> sidebarItems = new ArrayList<>(sidebarMap.values());
        List<String> routeIds = sidebarItems.stream()
                .map(i -> String.valueOf(i.get("id")))
                .collect(Collectors.toList());

        List<Map<String, Object>> recommendedModules = getRecommendedModules(normalizedSituation, supportList);
        List<Map<String, Object>> quickActions = getQuickActions(normalizedSituation, supportList);

        response.put("isOnboardingCompleted", isOnboardingCompleted);
        response.put("onboardingStatus", isOnboardingCompleted ? "COMPLETED" : "INCOMPLETE");
        response.put("dashboardType", dashboardType);
        response.put("dashboardTitle", dashboardTitle);
        response.put("dashboardSubtitle", dashboardSubtitle);
        response.put("welcomeMessage", welcomeMessage);
        response.put("primarySituation", normalizedSituation);
        response.put("lifeSituation", normalizedSituation);
        response.put("situationTitle", getSituationTitle(normalizedSituation));
        response.put("situationDescription", getSituationDescription(normalizedSituation));
        response.put("preferences", preferences);
        response.put("supportRequirements", supportList);
        response.put("selectedNeeds", supportList);
        response.put("dashboardSections", dashboardSections);
        response.put("widgetConfigs", widgetConfigs);
        response.put("sidebarItems", sidebarItems);
        response.put("sidebar", sidebarItems);
        response.put("dashboard", Map.of(
                "title", dashboardTitle,
                "subtitle", dashboardSubtitle,
                "welcomeMessage", welcomeMessage,
                "sections", dashboardSections,
                "widgets", widgetConfigs,
                "priorityActions", quickActions
        ));
        response.put("routeIds", routeIds);
        response.put("activeWidgets", new ArrayList<>(activeWidgets));
        response.put("recommendedModules", recommendedModules);
        response.put("quickActions", quickActions);
        response.put("priorityActions", quickActions);
        response.put("user", ResponseMapper.userWithProfile(user, profile));
        response.put("profile", ResponseMapper.profileMap(profile));

        return response;
    }

    public Map<String, Object> extractPreferences(Profile profile) {
        Map<String, Object> prefs = new LinkedHashMap<>();
        if (profile == null) {
            prefs.put("location", null);
            prefs.put("education", null);
            prefs.put("language", null);
            prefs.put("workPreference", "HYBRID");
            prefs.put("mainGoal", null);
            return prefs;
        }
        prefs.put("location", profile.getPreferredLocation());
        prefs.put("workPreference", profile.getWorkPreference() != null ? profile.getWorkPreference() : "HYBRID");
        prefs.put("mainGoal", profile.getCareerGoals());

        String education = profile.getEducation();
        String language = profile.getPreferredLanguage();
        String rawLearning = profile.getPreferredLearning();
        if (rawLearning != null && !rawLearning.isBlank()) {
            if (education == null || education.isBlank()) education = extractJsonField(rawLearning, "education");
            if (language == null || language.isBlank()) language = extractJsonField(rawLearning, "language");
        }
        prefs.put("education", education);
        prefs.put("language", language != null ? language : "en");
        return prefs;
    }

    private String extractJsonField(String json, String fieldName) {
        String keyPattern = "\"" + fieldName + "\"";
        int idx = json.indexOf(keyPattern);
        if (idx == -1) return null;
        int colonIdx = json.indexOf(':', idx + keyPattern.length());
        if (colonIdx == -1) return null;
        int firstQuote = json.indexOf('"', colonIdx + 1);
        if (firstQuote == -1) return null;
        int secondQuote = json.indexOf('"', firstQuote + 1);
        if (secondQuote == -1) return null;
        String val = json.substring(firstQuote + 1, secondQuote).trim();
        return val.isEmpty() ? null : val;
    }

    private String extractFirstName(User user, Profile profile) {
        if (profile != null && profile.getFullName() != null && !profile.getFullName().isBlank()) {
            String[] parts = profile.getFullName().trim().split("\\s+");
            if (parts.length > 0 && !parts[0].isBlank()) return parts[0];
        }
        if (user.getEmail() != null && user.getEmail().contains("@")) {
            return user.getEmail().substring(0, user.getEmail().indexOf('@'));
        }
        return "Friend";
    }

    private String buildDynamicDashboardTitle(String situation, List<String> supportList) {
        if (supportList.isEmpty()) {
            return "Personalize Your CareerBridge Experience";
        }
        if (supportList.size() == 1) {
            return switch (supportList.get(0)) {
                case "PREGNANCY_MATERNITY" -> "Maternal Care & Pregnancy Support Hub";
                case "HEALTHCARE_WELLNESS" -> "Healthcare & Clinical Wellness Hub";
                case "GOV_SCHEMES_BENEFITS" -> "Government Schemes & Benefits Hub";
                case "CHILDCARE_SUPPORT" -> "Childcare & Family Support Hub";
                case "MENTAL_HEALTH" -> "Mental Health & Emotional Wellness Space";
                case "CAREER_GUIDANCE" -> "Career Guidance & Comeback Roadmap";
                case "SKILL_DEVELOPMENT" -> "Skill Development & Learning Center";
                case "INTERVIEW_PREP" -> "Interview Preparation & Confidence Lab";
                case "JOBS_RETURNSHIPS" -> "Returnships & Flexible Career Hub";
                case "MENTORSHIP_COMMUNITY" -> "Mentorship & Women Community Hub";
                default -> getDashboardTitle(mapToDashboardType(situation));
            };
        }
        boolean hasMaternal = supportList.contains("PREGNANCY_MATERNITY") || supportList.contains("HEALTHCARE_WELLNESS");
        boolean hasCareer = supportList.contains("CAREER_GUIDANCE") || supportList.contains("JOBS_RETURNSHIPS")
                || supportList.contains("SKILL_DEVELOPMENT") || supportList.contains("INTERVIEW_PREP");
        boolean hasSchemes = supportList.contains("GOV_SCHEMES_BENEFITS");

        if (hasMaternal && hasCareer) {
            return "Holistic Maternal Care & Career Comeback Workspace";
        }
        if (hasMaternal && hasSchemes) {
            return "Maternal Wellness & Government Benefits Workspace";
        }
        if (hasMaternal) {
            return "Maternal Wellness & Family Support Workspace";
        }
        if (hasCareer) {
            return "Personalized Career Relaunch & Upskilling Workspace";
        }
        return "Your Personalized Support Workspace";
    }

    private String buildDynamicSubtitle(String situation, List<String> supportList, Map<String, Object> prefs) {
        if (supportList.isEmpty()) {
            return "Select your support requirements to configure sections, recommendations, and navigation.";
        }
        String joinedNeeds = supportList.stream()
                .map(n -> mapNeedLabel(n))
                .limit(3)
                .collect(Collectors.joining(" • "));
        String extra = supportList.size() > 3 ? " (+ " + (supportList.size() - 3) + " more)" : "";
        String location = prefs.get("location") != null ? " • Tailored for " + prefs.get("location") : "";
        return joinedNeeds + extra + location;
    }

    private String buildDynamicWelcomeMessage(String firstName, String situation, List<String> supportList, Map<String, Object> prefs) {
        String sitTitle = getSituationTitle(situation);
        String goal = prefs.get("mainGoal") != null ? String.valueOf(prefs.get("mainGoal")) : null;
        String location = prefs.get("location") != null ? String.valueOf(prefs.get("location")) : null;
        if (supportList.isEmpty()) {
            return "Welcome, " + firstName + "! Complete your support selections to build your personalized workspace.";
        }
        StringBuilder sb = new StringBuilder();
        sb.append("Welcome back, ").append(firstName).append(". Your ").append(sitTitle.toLowerCase())
                .append(" workspace is curated around ").append(supportList.size())
                .append(supportList.size() == 1 ? " active support focus" : " active support focuses");
        if (location != null && !location.isBlank()) {
            sb.append(" in ").append(location);
        }
        sb.append(".");
        if (goal != null && !goal.isBlank()) {
            sb.append(" Primary goal: \"").append(goal).append("\".");
        }
        return sb.toString();
    }

    private String mapNeedLabel(String need) {
        return switch (need) {
            case "HEALTHCARE_WELLNESS" -> "Healthcare & Wellness";
            case "PREGNANCY_MATERNITY" -> "Pregnancy & Maternity";
            case "GOV_SCHEMES_BENEFITS" -> "Government Schemes";
            case "CHILDCARE_SUPPORT" -> "Childcare Support";
            case "MENTAL_HEALTH" -> "Mental Health";
            case "CAREER_GUIDANCE" -> "Career Guidance";
            case "SKILL_DEVELOPMENT" -> "Skill Development";
            case "INTERVIEW_PREP" -> "Interview Prep";
            case "JOBS_RETURNSHIPS" -> "Jobs & Returnships";
            case "MENTORSHIP_COMMUNITY" -> "Mentorship & Community";
            default -> need;
        };
    }

    private Map<String, Object> createSidebarItem(String id, String label, String icon, String tag, String needCode) {
        Map<String, Object> item = new LinkedHashMap<>();
        item.put("id", id);
        item.put("label", label);
        item.put("icon", icon);
        if (tag != null) item.put("tag", tag);
        if (needCode != null) item.put("needCode", needCode);
        return item;
    }

    private List<Map<String, Object>> mapNeedToSidebarItems(String need, String situation) {
        String norm = normalizeSupportKey(need);
        return switch (norm) {
            case "PREGNANCY_MATERNITY" -> List.of(
                    createSidebarItem("pregnancy-tracker", "Pregnancy & Maternity", "baby", "Care", norm),
                    createSidebarItem("resources", "Healthcare & Wellness", "heart-handshake", "Wellness", norm),
                    createSidebarItem("healthcare-visits", "My Appointments", "calendar", null, norm)
            );
            case "HEALTHCARE_WELLNESS" -> List.of(
                    createSidebarItem("resources", "Healthcare & Wellness", "heart-handshake", "Wellness", norm),
                    createSidebarItem("healthcare-visits", "My Appointments", "calendar", null, norm),
                    createSidebarItem("pregnancy-hospitals", "Partner Hospitals", "building", null, norm)
            );
            case "GOV_SCHEMES_BENEFITS" -> List.of(
                    createSidebarItem("schemes", "Government Schemes", "landmark", "Schemes", norm),
                    createSidebarItem("finance", "Benefits & Eligibility", "piggy-bank", null, norm),
                    createSidebarItem("pregnancy-rights", "Application Guidance", "scale", null, norm)
            );
            case "CHILDCARE_SUPPORT" -> List.of(
                    createSidebarItem("childcare-creche", "Childcare Support", "baby", "Creche", norm),
                    createSidebarItem("maternity-family", "Family Resources", "users", null, norm)
            );
            case "MENTAL_HEALTH" -> List.of(
                    createSidebarItem("maternity-mental-health", "Mental Wellness", "smile", "Support", norm),
                    createSidebarItem("resources", "Healthcare & Wellness", "heart-handshake", null, norm)
            );
            case "CAREER_GUIDANCE" -> List.of(
                    createSidebarItem("passport", "Career Roadmap", "compass", "Passport", norm),
                    createSidebarItem("ai", "AI Career Coach", "bot", null, norm)
            );
            case "SKILL_DEVELOPMENT" -> List.of(
                    createSidebarItem("learning", "Skill Development", "book-open", "Courses", norm),
                    createSidebarItem("skills-assessment", "Skills Assessment", "activity", null, norm)
            );
            case "INTERVIEW_PREP" -> List.of(
                    createSidebarItem("interview-prep", "Interview Preparation", "video", "Practice", norm)
            );
            case "JOBS_RETURNSHIPS" -> List.of(
                    createSidebarItem("jobs", "Jobs & Returnships", "briefcase", "Hiring", norm),
                    createSidebarItem("applications", "Application Tracking", "check-circle", null, norm)
            );
            case "MENTORSHIP_COMMUNITY" -> List.of(
                    createSidebarItem("community", "Mentorship & Community", "users", "Network", norm)
            );
            default -> Collections.emptyList();
        };
    }

    private List<Map<String, Object>> mapNeedToWidgets(String need, String situation, Map<String, Object> prefs) {
        String norm = normalizeSupportKey(need);
        return switch (norm) {
            case "HEALTHCARE_WELLNESS" -> List.of(
                    Map.of("widgetId", "HEALTHCARE_WELLNESS_WIDGET", "sectionKey", "healthcare_wellness", "type", "HOSPITALS_AND_APPOINTMENTS", "title", "Partner Hospitals & Clinical Appointments")
            );
            case "PREGNANCY_MATERNITY" -> List.of(
                    Map.of("widgetId", "PREGNANCY_MATERNITY_WIDGET", "sectionKey", "pregnancy_maternity", "type", "MATERNAL_TRACKER_AND_DIET", "title", "Maternal Overview, Scans & Nutrition")
            );
            case "GOV_SCHEMES_BENEFITS" -> List.of(
                    Map.of("widgetId", "GOV_SCHEMES_BENEFITS_WIDGET", "sectionKey", "government_schemes", "type", "SCHEMES_AND_ELIGIBILITY", "title", "Schemes, Eligibility & Application Status")
            );
            case "CHILDCARE_SUPPORT" -> List.of(
                    Map.of("widgetId", "CHILDCARE_SUPPORT_WIDGET", "sectionKey", "childcare_support", "type", "CHILDCARE_DIRECTORY", "title", "Verified Daycare & Family Support")
            );
            case "MENTAL_HEALTH" -> List.of(
                    Map.of("widgetId", "MENTAL_HEALTH_WIDGET", "sectionKey", "mental_health", "type", "MENTAL_WELLNESS", "title", "Mental Wellness & Counseling Support")
            );
            case "CAREER_GUIDANCE" -> List.of(
                    Map.of("widgetId", "CAREER_GUIDANCE_WIDGET", "sectionKey", "career_guidance", "type", "CAREER_ROADMAP", "title", "Career Gap Passport™ & Readiness")
            );
            case "SKILL_DEVELOPMENT" -> List.of(
                    Map.of("widgetId", "SKILL_DEVELOPMENT_WIDGET", "sectionKey", "skill_development", "type", "LEARNING_PROGRESS", "title", "Recommended Skills & Learning Progress")
            );
            case "INTERVIEW_PREP" -> List.of(
                    Map.of("widgetId", "INTERVIEW_PREPARATION_WIDGET", "sectionKey", "interview_prep", "type", "INTERVIEW_PRACTICE", "title", "AI Mock Interviews & Framing")
            );
            case "JOBS_RETURNSHIPS" -> List.of(
                    Map.of("widgetId", "JOBS_RETURNSHIPS_WIDGET", "sectionKey", "jobs_returnships", "type", "JOBS_SAVED_AND_APPLICATIONS", "title", "Matching Returnships, Saved Jobs & Applications")
            );
            case "MENTORSHIP_COMMUNITY" -> List.of(
                    Map.of("widgetId", "MENTORSHIP_COMMUNITY_WIDGET", "sectionKey", "mentorship_community", "type", "COMMUNITY_DISCUSSIONS", "title", "Mentor Discovery & Peer Discussions")
            );
            default -> Collections.emptyList();
        };
    }

    private Map<String, Object> mapNeedToSection(String need, int order, String situation, Map<String, Object> prefs) {
        String norm = normalizeSupportKey(need);
        Map<String, Object> base = switch (norm) {
            case "HEALTHCARE_WELLNESS" -> Map.of(
                    "key", "healthcare_wellness",
                    "code", "HEALTHCARE_WELLNESS",
                    "title", "Healthcare & Wellness",
                    "description", "Healthcare resources, wellness guidance, appointments and relevant health information",
                    "visible", true
            );
            case "PREGNANCY_MATERNITY" -> Map.of(
                    "key", "pregnancy_maternity",
                    "code", "PREGNANCY_MATERNITY",
                    "title", "Pregnancy & Maternity Support",
                    "description", "Pregnancy tracker where applicable, maternity resources, postpartum guidance and maternity support",
                    "visible", true
            );
            case "GOV_SCHEMES_BENEFITS" -> Map.of(
                    "key", "government_schemes",
                    "code", "GOV_SCHEMES_BENEFITS",
                    "title", "Government Schemes & Benefits",
                    "description", "PMMVY, JSY, Ayushman Bharat and other relevant schemes, eligibility and application guidance",
                    "visible", true
            );
            case "CHILDCARE_SUPPORT" -> Map.of(
                    "key", "childcare_support",
                    "code", "CHILDCARE_SUPPORT",
                    "title", "Childcare Support",
                    "description", "Childcare resources, baby care, parenting guidance and family support",
                    "visible", true
            );
            case "MENTAL_HEALTH" -> Map.of(
                    "key", "mental_health",
                    "code", "MENTAL_HEALTH",
                    "title", "Mental Health Support",
                    "description", "Mental wellness resources, stress management, self-care and support resources",
                    "visible", true
            );
            case "CAREER_GUIDANCE" -> Map.of(
                    "key", "career_guidance",
                    "code", "CAREER_GUIDANCE",
                    "title", "Career Guidance",
                    "description", "Career roadmap, career guidance and professional opportunities",
                    "visible", true
            );
            case "SKILL_DEVELOPMENT" -> Map.of(
                    "key", "skill_development",
                    "code", "SKILL_DEVELOPMENT",
                    "title", "Skill Development & Learning",
                    "description", "Recommended skills, learning resources and courses",
                    "visible", true
            );
            case "INTERVIEW_PREP" -> Map.of(
                    "key", "interview_prep",
                    "code", "INTERVIEW_PREP",
                    "title", "Interview Preparation",
                    "description", "Interview preparation, practice questions and interview guidance",
                    "visible", true
            );
            case "JOBS_RETURNSHIPS" -> Map.of(
                    "key", "jobs_returnships",
                    "code", "JOBS_RETURNSHIPS",
                    "title", "Jobs & Returnships",
                    "description", "Relevant job opportunities, returnship opportunities and application tracking",
                    "visible", true
            );
            case "MENTORSHIP_COMMUNITY" -> Map.of(
                    "key", "mentorship_community",
                    "code", "MENTORSHIP_COMMUNITY",
                    "title", "Mentorship & Community Support",
                    "description", "Mentor discovery, community resources, peer support and relevant events",
                    "visible", true
            );
            default -> null;
        };
        if (base == null) return null;
        Map<String, Object> section = new LinkedHashMap<>(base);
        section.put("order", order);
        return section;
    }

    public static String normalizeSituation(String raw) {
        if (raw == null) return "CAREER_BREAK_RETURN";
        String upper = raw.trim().toUpperCase().replace("-", "_").replace(" ", "_");
        return switch (upper) {
            case "CURRENTLY_PREGNANT", "PREGNANT" -> "PREGNANT";
            case "MATERNITY_LEAVE", "ON_MATERNITY_LEAVE" -> "MATERNITY_LEAVE";
            case "RECENTLY_BECAME_A_MOTHER", "NEW_MOTHER", "MATERNITY_RETURN" -> "NEW_MOTHER";
            case "CHILDCARE_FAMILY", "CAREGIVER_FAMILY", "CAREGIVER_BREAK", "TAKING_CARE_OF_CHILDREN_FAMILY" -> "CAREGIVER_FAMILY";
            case "CAREER_BREAK", "CAREER_BREAK_RETURN", "ON_A_CAREER_BREAK" -> "CAREER_BREAK_RETURN";
            case "RETURN_TO_WORK", "PLANNING_RETURN", "PLANNING_TO_RETURN_TO_WORK" -> "PLANNING_RETURN";
            case "CURRENTLY_WORKING" -> "CURRENTLY_WORKING";
            default -> "OTHER";
        };
    }

    public static String normalizeSupportKey(String raw) {
        if (raw == null) return "";
        String upper = raw.trim().toUpperCase().replace("-", "_").replace(" ", "_");
        return switch (upper) {
            case "HEALTHCARE_WELLNESS", "HEALTHCARE_AND_WELLNESS", "HEALTHCARE" -> "HEALTHCARE_WELLNESS";
            case "PREGNANCY_MATERNITY", "PREGNANCY_MATERNITY_SUPPORT", "PREGNANCY_AND_MATERNITY_SUPPORT", "PREGNANCY" -> "PREGNANCY_MATERNITY";
            case "GOV_SCHEMES_BENEFITS", "GOVERNMENT_SCHEMES_BENEFITS", "GOVERNMENT_SCHEMES_AND_BENEFITS", "GOV_SCHEMES" -> "GOV_SCHEMES_BENEFITS";
            case "CHILDCARE_SUPPORT", "CHILDCARE_AND_FAMILY", "CHILDCARE" -> "CHILDCARE_SUPPORT";
            case "MENTAL_HEALTH", "MENTAL_HEALTH_SUPPORT", "EMOTIONAL_WELLNESS" -> "MENTAL_HEALTH";
            case "CAREER_GUIDANCE", "CAREER_ROADMAP" -> "CAREER_GUIDANCE";
            case "SKILL_DEVELOPMENT", "SKILL_DEVELOPMENT_LEARNING", "SKILL_DEVELOPMENT_AND_LEARNING", "SKILLS_LEARNING" -> "SKILL_DEVELOPMENT";
            case "INTERVIEW_PREP", "INTERVIEW_PREPARATION" -> "INTERVIEW_PREP";
            case "JOBS_RETURNSHIPS", "JOBS_AND_RETURNSHIPS", "RETURNSHIPS" -> "JOBS_RETURNSHIPS";
            case "MENTORSHIP_COMMUNITY", "MENTORSHIP_COMMUNITY_SUPPORT", "MENTORSHIP_AND_COMMUNITY_SUPPORT" -> "MENTORSHIP_COMMUNITY";
            default -> upper;
        };
    }

    public static List<String> parseSupportRequirements(String raw) {
        if (raw == null || raw.isBlank()) return Collections.emptyList();
        String sanitized = raw.contains("|") ? raw.substring(0, raw.indexOf('|')).trim() : raw.trim();
        if (sanitized.isBlank()) return Collections.emptyList();
        List<String> list = new ArrayList<>();
        if (sanitized.startsWith("[") && sanitized.endsWith("]")) {
            String content = sanitized.substring(1, sanitized.length() - 1);
            for (String s : content.split(",")) {
                String clean = s.replaceAll("\"", "").replaceAll("'", "").trim();
                if (!clean.isEmpty()) {
                    String norm = normalizeSupportKey(clean);
                    if (!norm.isBlank() && !list.contains(norm)) {
                        list.add(norm);
                    }
                }
            }
        } else {
            for (String s : sanitized.split(",")) {
                String clean = s.trim();
                if (!clean.isEmpty()) {
                    String norm = normalizeSupportKey(clean);
                    if (!norm.isBlank() && !list.contains(norm)) {
                        list.add(norm);
                    }
                }
            }
        }
        return list;
    }

    private String mapToDashboardType(String situation) {
        return switch (situation) {
            case "PREGNANT" -> "PREGNANCY_DASHBOARD";
            case "MATERNITY_LEAVE" -> "MATERNITY_LEAVE_DASHBOARD";
            case "NEW_MOTHER" -> "MOTHERHOOD_DASHBOARD";
            case "CAREGIVER_FAMILY" -> "FAMILY_CHILDCARE_DASHBOARD";
            case "CAREER_BREAK_RETURN" -> "CAREER_COMEBACK_DASHBOARD";
            case "PLANNING_RETURN" -> "RETURN_TO_WORK_DASHBOARD";
            case "CURRENTLY_WORKING" -> "PROFESSIONAL_GROWTH_DASHBOARD";
            default -> "GENERAL_PERSONALIZED_DASHBOARD";
        };
    }

    private String getDashboardTitle(String dashboardType) {
        return switch (dashboardType) {
            case "PREGNANCY_DASHBOARD" -> "Pregnancy Healthcare & Maternal Wellness Dashboard";
            case "MATERNITY_LEAVE_DASHBOARD" -> "Maternity Leave & Recovery Dashboard";
            case "MOTHERHOOD_DASHBOARD" -> "Motherhood & Postpartum Wellness Dashboard";
            case "FAMILY_CHILDCARE_DASHBOARD" -> "Family & Childcare Support Dashboard";
            case "CAREER_COMEBACK_DASHBOARD" -> "Career Comeback & Returnship Dashboard";
            case "RETURN_TO_WORK_DASHBOARD" -> "Return-to-Work & Job Readiness Dashboard";
            case "PROFESSIONAL_GROWTH_DASHBOARD" -> "Professional Growth & Career Advancement Dashboard";
            default -> "Personalized Support & Resources Dashboard";
        };
    }

    private String getSituationTitle(String situation) {
        return switch (situation) {
            case "PREGNANT" -> "Currently Pregnant";
            case "MATERNITY_LEAVE" -> "On Maternity Leave";
            case "NEW_MOTHER" -> "Recently Became a Mother";
            case "CAREGIVER_FAMILY" -> "Taking Care of Children / Family";
            case "CAREER_BREAK_RETURN" -> "On a Career Break";
            case "PLANNING_RETURN" -> "Planning to Return to Work";
            case "CURRENTLY_WORKING" -> "Currently Working";
            default -> "Other";
        };
    }

    private String getSituationDescription(String situation) {
        return switch (situation) {
            case "PREGNANT" -> "I am expecting a baby and looking for pregnancy healthcare, wellness, hospital support, and guidance throughout my pregnancy.";
            case "MATERNITY_LEAVE" -> "I am currently taking maternity leave and looking for support with recovery, childcare, benefits, finances, and planning my return to work.";
            case "NEW_MOTHER" -> "I have recently welcomed a baby and need support with postpartum wellness, baby care, healthcare, and adjusting to motherhood.";
            case "CAREGIVER_FAMILY" -> "I am managing childcare or family responsibilities and looking for support with family wellness, childcare, flexible opportunities, and personal growth.";
            case "CAREER_BREAK_RETURN" -> "I have taken a break from my professional career and want help rebuilding my skills, updating my resume, and exploring career opportunities.";
            case "PLANNING_RETURN" -> "I am preparing to restart my career and need guidance with job readiness, interviews, skill development, and finding suitable opportunities.";
            case "CURRENTLY_WORKING" -> "I am currently employed and looking for professional growth, learning opportunities, career development, wellness, or work-life balance support.";
            default -> "My current situation does not fit the options above. I would like to explore the support and resources that are relevant to me.";
        };
    }

    private List<Map<String, Object>> getRecommendedModules(String situation, List<String> support) {
        List<Map<String, Object>> modules = new ArrayList<>();
        if (support.contains("PREGNANCY_MATERNITY") || support.contains("HEALTHCARE_WELLNESS")) {
            modules.add(Map.of("id", "pregnancy-tracker", "title", "Maternal Care & Checkups", "tab", "pregnancy-tracker", "badge", "Healthcare"));
            modules.add(Map.of("id", "pregnancy-wellness", "title", "Nutrition & Doctor Diet Plan", "tab", "pregnancy-wellness", "badge", "Clinical"));
        }
        if (support.contains("CHILDCARE_SUPPORT")) {
            modules.add(Map.of("id", "resources-childcare", "title", "Creche & Childcare Locator", "tab", "childcare-creche", "badge", "Support"));
        }
        if (support.contains("CAREER_GUIDANCE") || support.contains("JOBS_RETURNSHIPS")) {
            modules.add(Map.of("id", "passport", "title", "Career Gap Passport™", "tab", "passport", "badge", "Comeback"));
            modules.add(Map.of("id", "jobs", "title", "Flexible Returnships", "tab", "jobs", "badge", "Opportunities"));
        }
        if (support.contains("GOV_SCHEMES_BENEFITS")) {
            modules.add(Map.of("id", "schemes", "title", "Government Schemes & Maternity Grants", "tab", "schemes", "badge", "Benefits"));
        }
        if (support.contains("MENTORSHIP_COMMUNITY")) {
            modules.add(Map.of("id", "community", "title", "Women Mentorship Community", "tab", "community", "badge", "Network"));
        }
        return modules;
    }

    private List<Map<String, Object>> getQuickActions(String situation, List<String> support) {
        List<Map<String, Object>> actions = new ArrayList<>();
        if (support.contains("PREGNANCY_MATERNITY") || support.contains("HEALTHCARE_WELLNESS")) {
            actions.add(Map.of("id", "log-visit", "label", "Antenatal Visit & Consultations", "action", "pregnancy-tracker"));
            actions.add(Map.of("id", "hospitals", "label", "Find Partner Hospitals", "action", "pregnancy-hospitals"));
        }
        if (support.contains("GOV_SCHEMES_BENEFITS")) {
            actions.add(Map.of("id", "rights", "label", "Maternity Benefit Act & Schemes", "action", "schemes"));
        }
        if (support.contains("CHILDCARE_SUPPORT")) {
            actions.add(Map.of("id", "creche", "label", "Locate Verified Creche", "action", "childcare-creche"));
        }
        if (support.contains("MENTAL_HEALTH")) {
            actions.add(Map.of("id", "mental-wellness", "label", "Mental Wellness Resources", "action", "maternity-mental-health"));
        }
        if (support.contains("CAREER_GUIDANCE")) {
            actions.add(Map.of("id", "passport", "label", "Update Career Gap Passport™", "action", "passport"));
        }
        if (support.contains("SKILL_DEVELOPMENT")) {
            actions.add(Map.of("id", "learning", "label", "Explore Courses", "action", "learning"));
        }
        if (support.contains("INTERVIEW_PREP")) {
            actions.add(Map.of("id", "mock-interview", "label", "AI Mock Interview Practice", "action", "interview-prep"));
        }
        if (support.contains("JOBS_RETURNSHIPS")) {
            actions.add(Map.of("id", "browse-jobs", "label", "Explore Returnships", "action", "jobs"));
        }
        if (support.contains("MENTORSHIP_COMMUNITY")) {
            actions.add(Map.of("id", "mentors", "label", "Connect With Mentors", "action", "community"));
        }
        return actions;
    }
}
