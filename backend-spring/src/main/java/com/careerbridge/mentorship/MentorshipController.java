package com.careerbridge.mentorship;

import com.careerbridge.admin.AuditService;
import com.careerbridge.community.CommunityAccessAndMediaService;
import com.careerbridge.config.ApiException;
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
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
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

@RestController
@RequestMapping("/api")
public class MentorshipController {

    private final MentorProfileRepository mentorProfileRepository;
    private final MentorVerificationHistoryRepository historyRepository;
    private final MentorshipRequestRepository requestRepository;
    private final MentorshipSessionRepository sessionRepository;
    private final MentorshipMessageRepository messageRepository;
    private final ProfileRepository profileRepository;
    private final UserRepository userRepository;
    private final CommunityAccessAndMediaService accessAndMediaService;
    private final NotificationService notificationService;
    private final SimpMessagingTemplate messagingTemplate;
    private final AuditService auditService;

    public MentorshipController(
            MentorProfileRepository mentorProfileRepository,
            MentorVerificationHistoryRepository historyRepository,
            MentorshipRequestRepository requestRepository,
            MentorshipSessionRepository sessionRepository,
            MentorshipMessageRepository messageRepository,
            ProfileRepository profileRepository,
            UserRepository userRepository,
            CommunityAccessAndMediaService accessAndMediaService,
            NotificationService notificationService,
            SimpMessagingTemplate messagingTemplate,
            AuditService auditService
    ) {
        this.mentorProfileRepository = mentorProfileRepository;
        this.historyRepository = historyRepository;
        this.requestRepository = requestRepository;
        this.sessionRepository = sessionRepository;
        this.messageRepository = messageRepository;
        this.profileRepository = profileRepository;
        this.userRepository = userRepository;
        this.accessAndMediaService = accessAndMediaService;
        this.notificationService = notificationService;
        this.messagingTemplate = messagingTemplate;
        this.auditService = auditService;
    }

    // =========================================================================
    // 1. BROWSE VERIFIED MENTORS & MENTOR PROFILES
    // =========================================================================

    @GetMapping("/mentors")
    public Map<String, Object> listVerifiedMentors(
            @RequestParam(required = false) String search,
            @RequestParam(required = false) String skill,
            @RequestParam(required = false) String industry,
            @RequestParam(required = false) Integer minExperience
    ) {
        AuthenticatedUser current = SecurityUtils.requireCurrentUser();
        accessAndMediaService.requireModuleOptIn(current);

        List<MentorProfile> verified = mentorProfileRepository.findByVerificationStatusOrderByVerifiedAtDescCreatedAtDesc("VERIFIED");
        String q = search != null ? search.trim().toLowerCase(Locale.ROOT) : "";
        String sk = skill != null ? skill.trim().toLowerCase(Locale.ROOT) : "";
        String ind = industry != null ? industry.trim().toLowerCase(Locale.ROOT) : "";

        List<Map<String, Object>> result = new ArrayList<>();
        for (MentorProfile mp : verified) {
            if (Boolean.FALSE.equals(mp.getIsActive())) {
                continue;
            }
            Profile p = profileRepository.findByUserId(mp.getUserId()).orElse(null);
            String fullName = p != null ? p.getFullName() : "Verified Mentor";

            if (minExperience != null && (mp.getYearsExperience() == null || mp.getYearsExperience() < minExperience)) {
                continue;
            }
            if (!ind.isEmpty() && !"all".equalsIgnoreCase(ind) && !containsIgnoreCase(mp.getIndustry(), ind)) {
                continue;
            }
            if (!sk.isEmpty() && !containsIgnoreCase(mp.getSkills(), sk) && !containsIgnoreCase(mp.getMentorshipAreas(), sk)) {
                continue;
            }
            if (!q.isEmpty()
                    && !containsIgnoreCase(fullName, q)
                    && !containsIgnoreCase(mp.getCompanyName(), q)
                    && !containsIgnoreCase(mp.getCurrentJobRole(), q)
                    && !containsIgnoreCase(mp.getIndustry(), q)
                    && !containsIgnoreCase(mp.getSkills(), q)
                    && !containsIgnoreCase(mp.getMentorshipAreas(), q)
                    && !containsIgnoreCase(mp.getLanguages(), q)
                    && !containsIgnoreCase(mp.getBio(), q)) {
                continue;
            }
            result.add(toMentorDto(mp, p));
        }

        return Map.of("mentors", result);
    }

    @GetMapping("/mentors/me")
    public Map<String, Object> getMyMentorApplicationStatus() {
        AuthenticatedUser current = SecurityUtils.requireCurrentUser();
        accessAndMediaService.requireModuleOptIn(current);
        MentorProfile mp = mentorProfileRepository.findByUserId(current.getId()).orElse(null);
        Profile p = profileRepository.findByUserId(current.getId()).orElse(null);
        List<MentorVerificationHistory> history = historyRepository.findByUserIdOrderByCreatedAtDesc(current.getId());
        return Map.of(
                "mentorProfile", mp != null ? toMentorDto(mp, p) : Map.of(),
                "hasApplication", mp != null,
                "isVerified", accessAndMediaService.isVerifiedMentor(current.getId()),
                "assignedCommunityIds", accessAndMediaService.getAssignedCommunityIds(current.getId()),
                "history", history
        );
    }

    @GetMapping("/mentors/{mentorUserId}")
    public Map<String, Object> getMentorDetails(@PathVariable String mentorUserId) {
        AuthenticatedUser current = SecurityUtils.requireCurrentUser();
        accessAndMediaService.requireModuleOptIn(current);

        MentorProfile mp = mentorProfileRepository.findByUserId(mentorUserId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Mentor profile not found."));
        boolean activeVerified = "VERIFIED".equalsIgnoreCase(mp.getVerificationStatus()) && !Boolean.FALSE.equals(mp.getIsActive());
        if (!activeVerified && !"ADMIN".equalsIgnoreCase(current.getRole()) && !current.getId().equals(mentorUserId)) {
            throw new ApiException(HttpStatus.NOT_FOUND, "Verified mentor profile not found.");
        }
        Profile p = profileRepository.findByUserId(mentorUserId).orElse(null);
        return Map.of("mentor", toMentorDto(mp, p));
    }

    @PostMapping(value = "/mentors/applications/resume", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @ResponseStatus(HttpStatus.CREATED)
    public Map<String, Object> uploadMentorApplicationResume(@RequestParam("file") MultipartFile file) {
        AuthenticatedUser current = SecurityUtils.requireCurrentUser();
        accessAndMediaService.requireModuleOptIn(current);
        var stored = accessAndMediaService.validateAndStorePrivateFile(file, "mentor-resumes", "mres");
        return Map.of(
                "resumeDocumentKey", stored.storageKey(),
                "resumeFilename", stored.originalFilename()
        );
    }

    @GetMapping("/mentors/{mentorUserId}/resume")
    public ResponseEntity<byte[]> downloadMentorResume(@PathVariable String mentorUserId) {
        AuthenticatedUser current = SecurityUtils.requireCurrentUser();
        if (!"ADMIN".equalsIgnoreCase(current.getRole()) && !current.getId().equals(mentorUserId)) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Not authorized to access mentor verification resume.");
        }
        MentorProfile mp = mentorProfileRepository.findByUserId(mentorUserId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Mentor profile not found."));
        if (mp.getResumeDocumentKey() == null || mp.getResumeDocumentKey().isBlank()) {
            throw new ApiException(HttpStatus.NOT_FOUND, "No resume uploaded for this mentor profile.");
        }
        byte[] bytes = accessAndMediaService.readPrivateBytes("mentor-resumes", mp.getResumeDocumentKey());
        String filename = mp.getResumeFilename() != null ? mp.getResumeFilename() : "mentor-resume.pdf";
        return ResponseEntity.ok()
                .cacheControl(CacheControl.noStore().mustRevalidate())
                .header(HttpHeaders.CONTENT_DISPOSITION, ContentDisposition.attachment().filename(filename).build().toString())
                .contentType(MediaType.APPLICATION_OCTET_STREAM)
                .body(bytes);
    }

    // =========================================================================
    // 2. MENTOR ONBOARDING APPLICATION & VERIFIED MENTOR AVAILABILITY
    // =========================================================================

    @PostMapping("/mentors/applications")
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    public Map<String, Object> submitMentorApplication(@RequestBody Map<String, Object> body) {
        AuthenticatedUser current = SecurityUtils.requireCurrentUser();
        accessAndMediaService.requireModuleOptIn(current);

        String jobRole = str(body.get("currentJobRole"));
        String industry = str(body.get("industry"));
        String skills = str(body.get("skills"));
        String areas = str(body.get("mentorshipAreas"));
        String bio = str(body.get("bio"));
        if (jobRole == null || industry == null || skills == null || areas == null || bio == null) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Current job role, industry, skills, mentorship areas, and introduction bio are required.");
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

        MentorProfile mp = mentorProfileRepository.findByUserId(current.getId()).orElseGet(MentorProfile::new);
        if ("VERIFIED".equalsIgnoreCase(mp.getVerificationStatus())) {
            throw new ApiException(HttpStatus.CONFLICT, "Your mentor profile is already verified.");
        }

        mp.setUserId(current.getId());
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
        if (str(body.get("resumeDocumentKey")) != null) {
            mp.setResumeDocumentKey(str(body.get("resumeDocumentKey")));
            mp.setResumeFilename(str(body.get("resumeFilename")));
        }
        mp.setVerificationStatus("PENDING");
        mp.setAddedMethod("APPLICATION");
        mp.setIsActive(true);
        mp.setRejectionReason(null);
        mp = mentorProfileRepository.save(mp);

        MentorVerificationHistory hist = new MentorVerificationHistory();
        hist.setMentorProfileId(mp.getId());
        hist.setUserId(current.getId());
        hist.setAction("SUBMITTED");
        hist.setReason("Mentor application submitted for administrator verification.");
        historyRepository.save(hist);

        String applicantName = resolveName(current.getId());
        for (User admin : userRepository.findAll()) {
            if ("ADMIN".equalsIgnoreCase(admin.getRole())) {
                notificationService.createNotification(
                        admin.getId(),
                        null,
                        "Mentor Verification",
                        "New Mentor Application: " + applicantName,
                        applicantName + " (" + jobRole + ", " + industry + ") applied for verified mentor status.",
                        "MENTOR_APPLICATION",
                        mp.getId(),
                        current.getId(),
                        applicantName
                );
            }
        }

        Profile p = profileRepository.findByUserId(current.getId()).orElse(null);
        return Map.of("message", "Mentor application submitted for administrator review.", "mentorProfile", toMentorDto(mp, p));
    }

    @PatchMapping("/mentors/me/availability")
    @Transactional
    public Map<String, Object> updateMentorAvailability(@RequestBody Map<String, Object> body) {
        AuthenticatedUser current = SecurityUtils.requireCurrentUser();
        accessAndMediaService.requireModuleOptIn(current);

        MentorProfile mp = mentorProfileRepository.findByUserId(current.getId())
                .orElseThrow(() -> new ApiException(HttpStatus.FORBIDDEN, "Only verified mentors can update mentor availability."));
        if (!"VERIFIED".equalsIgnoreCase(mp.getVerificationStatus())) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Mentor verification is required before managing mentorship availability.");
        }

        String status = str(body.get("availabilityStatus"));
        if (status != null) {
            String upper = status.toUpperCase(Locale.ROOT);
            if (!Set.of("AVAILABLE", "BUSY", "UNAVAILABLE").contains(upper)) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "Availability status must be AVAILABLE, BUSY, or UNAVAILABLE.");
            }
            mp.setAvailabilityStatus(upper);
        }
        if (body.containsKey("availabilityNotes")) {
            mp.setAvailabilityNotes(str(body.get("availabilityNotes")));
        }
        mp = mentorProfileRepository.save(mp);
        Profile p = profileRepository.findByUserId(current.getId()).orElse(null);
        return Map.of("message", "Mentor availability updated", "mentorProfile", toMentorDto(mp, p));
    }

    // =========================================================================
    // 3. MENTORSHIP REQUESTS, SESSIONS & PRIVATE 1:1 CONVERSATIONS
    // =========================================================================

    @GetMapping("/mentorship/requests")
    public Map<String, Object> listMyMentorshipRequests() {
        AuthenticatedUser current = SecurityUtils.requireCurrentUser();
        accessAndMediaService.requireModuleOptIn(current);

        boolean isVerifiedMentor = accessAndMediaService.isVerifiedMentor(current.getId());
        List<MentorshipRequest> outgoing = requestRepository.findByMenteeIdOrderByCreatedAtDesc(current.getId());
        List<MentorshipRequest> incoming = isVerifiedMentor
                ? requestRepository.findByMentorUserIdOrderByCreatedAtDesc(current.getId())
                : List.of();

        return Map.of(
                "outgoingRequests", outgoing.stream().map(this::toRequestDto).toList(),
                "incomingRequests", incoming.stream().map(this::toRequestDto).toList(),
                "isVerifiedMentor", isVerifiedMentor
        );
    }

    @PostMapping("/mentorship/requests")
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    public Map<String, Object> createMentorshipRequest(@RequestBody Map<String, Object> body) {
        AuthenticatedUser current = SecurityUtils.requireCurrentUser();
        accessAndMediaService.requireModuleOptIn(current);

        String mentorUserId = str(body.get("mentorUserId"));
        String reason = str(body.get("reason"));
        if (mentorUserId == null || reason == null) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "mentorUserId and reason for requesting mentorship are required.");
        }
        if (mentorUserId.equals(current.getId())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "You cannot send a mentorship request to yourself.");
        }
        MentorProfile mentor = mentorProfileRepository.findByUserId(mentorUserId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Verified mentor not found."));
        if (!"VERIFIED".equalsIgnoreCase(mentor.getVerificationStatus())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Only verified mentors can receive mentorship requests.");
        }
        if (requestRepository.findByMenteeIdAndMentorUserIdAndStatus(current.getId(), mentorUserId, "PENDING").isPresent()) {
            throw new ApiException(HttpStatus.CONFLICT, "You already have a pending mentorship request with this mentor.");
        }

        MentorshipRequest req = new MentorshipRequest();
        req.setMenteeId(current.getId());
        req.setMentorUserId(mentorUserId);
        req.setReason(reason);
        req.setPreferredTopics(str(body.get("preferredTopics")));
        req.setStatus("PENDING");
        req = requestRepository.save(req);

        String menteeName = resolveName(current.getId());
        notificationService.createNotification(
                mentorUserId,
                null,
                "Mentorship",
                "New Mentorship Request from " + menteeName,
                menteeName + " requested mentorship: " + truncate(reason, 120),
                "MENTORSHIP_REQUEST",
                req.getId(),
                current.getId(),
                menteeName
        );

        return Map.of("message", "Mentorship request sent", "request", toRequestDto(req));
    }

    @PatchMapping("/mentorship/requests/{requestId}")
    @Transactional
    public Map<String, Object> respondToMentorshipRequest(
            @PathVariable String requestId,
            @RequestBody Map<String, Object> body
    ) {
        AuthenticatedUser current = SecurityUtils.requireCurrentUser();
        accessAndMediaService.requireModuleOptIn(current);

        MentorshipRequest req = requestRepository.findById(requestId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Mentorship request not found."));
        if (!current.getId().equals(req.getMentorUserId())) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Only the requested mentor can respond to this request.");
        }
        if (!accessAndMediaService.isVerifiedMentor(current.getId())) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Active verified mentor status is required to accept or manage mentees.");
        }

        String statusInput = str(body.get("status"));
        if (statusInput == null) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "status is required (ACCEPTED, DECLINED, or COMPLETED).");
        }
        String normalized = switch (statusInput.toUpperCase(Locale.ROOT)) {
            case "ACCEPT", "ACCEPTED" -> "ACCEPTED";
            case "DECLINE", "DECLINED" -> "DECLINED";
            case "COMPLETE", "COMPLETED" -> "COMPLETED";
            default -> throw new ApiException(HttpStatus.BAD_REQUEST, "Invalid status. Allowed: ACCEPTED, DECLINED, COMPLETED.");
        };

        req.setStatus(normalized);
        if (body.containsKey("responseNote")) {
            req.setResponseNote(str(body.get("responseNote")));
        }
        req = requestRepository.save(req);

        String mentorName = resolveName(current.getId());
        notificationService.createNotification(
                req.getMenteeId(),
                null,
                "Mentorship",
                "Mentorship Request " + normalized,
                mentorName + " marked your mentorship request as " + normalized.toLowerCase(Locale.ROOT) + ".",
                "MENTORSHIP_RESPONSE",
                req.getId(),
                current.getId(),
                mentorName
        );

        return Map.of("message", "Mentorship request updated", "request", toRequestDto(req));
    }

    @PostMapping("/mentorship/requests/{requestId}/sessions")
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    public Map<String, Object> scheduleSession(
            @PathVariable String requestId,
            @RequestBody Map<String, Object> body
    ) {
        AuthenticatedUser current = SecurityUtils.requireCurrentUser();
        accessAndMediaService.requireModuleOptIn(current);

        MentorshipRequest req = requestRepository.findById(requestId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Mentorship request not found."));
        if (!current.getId().equals(req.getMentorUserId()) || !accessAndMediaService.isVerifiedMentor(current.getId())) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Only the verified mentor for this mentorship can schedule sessions.");
        }
        if (!"ACCEPTED".equalsIgnoreCase(req.getStatus())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Accept the mentorship request before scheduling a session.");
        }

        String title = str(body.get("title"));
        String scheduledAtStr = str(body.get("scheduledAt"));
        if (title == null || scheduledAtStr == null) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Session title and scheduledAt date/time are required.");
        }

        MentorshipSession session = new MentorshipSession();
        session.setRequestId(requestId);
        session.setMentorUserId(req.getMentorUserId());
        session.setMenteeId(req.getMenteeId());
        session.setTitle(title);
        session.setScheduledAt(parseInstant(scheduledAtStr));
        session.setMeetingLink(str(body.get("meetingLink")));
        session.setNotes(str(body.get("notes")));
        if (body.get("durationMinutes") instanceof Number n) {
            session.setDurationMinutes(Math.max(15, n.intValue()));
        }
        session = sessionRepository.save(session);

        String mentorName = resolveName(current.getId());
        notificationService.createNotification(
                req.getMenteeId(),
                null,
                "Mentorship",
                "Mentoring Session Scheduled",
                mentorName + " scheduled '" + title + "' on " + session.getScheduledAt().toString().substring(0, 10),
                "MENTORSHIP_SESSION",
                session.getId(),
                current.getId(),
                mentorName
        );

        return Map.of("message", "Session scheduled", "session", session);
    }

    @PatchMapping("/mentorship/sessions/{sessionId}")
    @Transactional
    public Map<String, Object> updateSession(@PathVariable String sessionId, @RequestBody Map<String, Object> body) {
        AuthenticatedUser current = SecurityUtils.requireCurrentUser();
        MentorshipSession session = sessionRepository.findById(sessionId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Mentoring session not found."));
        if (!current.getId().equals(session.getMentorUserId()) && !current.getId().equals(session.getMenteeId())) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Not authorized to update this mentoring session.");
        }
        if (str(body.get("status")) != null) {
            String next = str(body.get("status")).toUpperCase(Locale.ROOT);
            if (!Set.of("SCHEDULED", "COMPLETED", "CANCELLED").contains(next)) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "Invalid session status.");
            }
            session.setStatus(next);
        }
        if (body.containsKey("notes")) session.setNotes(str(body.get("notes")));
        if (body.containsKey("meetingLink")) session.setMeetingLink(str(body.get("meetingLink")));
        session = sessionRepository.save(session);

        String recipient = current.getId().equals(session.getMentorUserId()) ? session.getMenteeId() : session.getMentorUserId();
        String actorName = resolveName(current.getId());
        notificationService.createNotification(
                recipient,
                null,
                "Mentorship",
                "Mentoring Session Update: " + session.getTitle(),
                actorName + " marked session '" + session.getTitle() + "' as " + session.getStatus().toLowerCase(Locale.ROOT),
                "MENTORSHIP_SESSION",
                session.getId(),
                current.getId(),
                actorName
        );
        return Map.of("message", "Session updated", "session", session);
    }

    @PostMapping("/mentorship/conversations")
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    public Map<String, Object> initiatePrivateConversation(@RequestBody Map<String, Object> body) {
        AuthenticatedUser current = SecurityUtils.requireCurrentUser();
        accessAndMediaService.requireModuleOptIn(current);
        accessAndMediaService.requireActiveVerifiedMentor(current, "INITIATE_PRIVATE_MENTORSHIP_CONVERSATION");

        String menteeId = str(body.get("menteeId"));
        if (menteeId == null) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "menteeId is required to initiate a private mentorship conversation.");
        }
        if (menteeId.equals(current.getId())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "You cannot initiate a private mentorship conversation with yourself.");
        }
        userRepository.findById(menteeId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Target CareerBridge member not found."));

        List<MentorshipRequest> existing = requestRepository.findByMentorUserIdOrderByCreatedAtDesc(current.getId())
                .stream()
                .filter(r -> menteeId.equals(r.getMenteeId()) && !"DECLINED".equalsIgnoreCase(r.getStatus()))
                .toList();

        MentorshipRequest req;
        if (!existing.isEmpty()) {
            req = existing.get(0);
            if ("PENDING".equalsIgnoreCase(req.getStatus())) {
                req.setStatus("ACCEPTED");
                req = requestRepository.save(req);
            }
        } else {
            req = new MentorshipRequest();
            req.setMenteeId(menteeId);
            req.setMentorUserId(current.getId());
            req.setReason(str(body.get("topic")) != null ? str(body.get("topic")) : "Direct guidance initiated by verified mentor");
            req.setPreferredTopics(str(body.get("preferredTopics")));
            req.setStatus("ACCEPTED");
            req = requestRepository.save(req);
        }

        String initialMessage = str(body.get("content"));
        Map<String, Object> msgDto = null;
        if (initialMessage != null) {
            MentorshipMessage msg = new MentorshipMessage();
            msg.setRequestId(req.getId());
            msg.setSenderId(current.getId());
            msg.setContent(initialMessage);
            msg = messageRepository.save(msg);
            msgDto = toPrivateMessageDto(msg, current.getId());
            try {
                messagingTemplate.convertAndSend("/topic/mentorship." + req.getId(), (Object) Map.of(
                        "type", "MENTORSHIP_MESSAGE",
                        "requestId", req.getId(),
                        "payload", msgDto
                ));
            } catch (Exception ignored) {
            }
            String senderName = resolveName(current.getId());
            notificationService.createNotification(
                    menteeId,
                    null,
                    "Mentorship",
                    "New Mentorship Message from " + senderName,
                    truncate(initialMessage, 110),
                    "MENTORSHIP_MESSAGE",
                    req.getId(),
                    current.getId(),
                    senderName
            );
        }

        return Map.of(
                "request", toRequestDto(req),
                "message", msgDto != null ? msgDto : Map.of()
        );
    }

    @GetMapping("/mentorship/requests/{requestId}/messages")
    public Map<String, Object> getPrivateMentorshipMessages(@PathVariable String requestId) {
        AuthenticatedUser current = SecurityUtils.requireCurrentUser();
        accessAndMediaService.requireModuleOptIn(current);

        MentorshipRequest req = requireConversationParticipant(requestId, current);
        List<MentorshipMessage> msgs = messageRepository.findByRequestIdOrderByCreatedAtAsc(req.getId());
        List<Map<String, Object>> result = new ArrayList<>();
        for (MentorshipMessage m : msgs) {
            result.add(toPrivateMessageDto(m, current.getId()));
        }
        return Map.of(
                "messages", result,
                "canSend", current.getId().equals(req.getMentorUserId()) && accessAndMediaService.isVerifiedMentor(current.getId())
        );
    }

    @PostMapping(value = "/mentorship/requests/{requestId}/attachments", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @ResponseStatus(HttpStatus.CREATED)
    public Map<String, Object> uploadPrivateMentorshipAttachment(
            @PathVariable String requestId,
            @RequestParam("file") MultipartFile file
    ) {
        AuthenticatedUser current = SecurityUtils.requireCurrentUser();
        accessAndMediaService.requireModuleOptIn(current);
        MentorshipRequest req = requireConversationParticipant(requestId, current);
        accessAndMediaService.requireActiveVerifiedMentor(current, "UPLOAD_PRIVATE_MENTORSHIP_ATTACHMENT:" + requestId);
        if (!current.getId().equals(req.getMentorUserId())) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Only verified mentors can upload attachments in private mentorship conversations.");
        }
        var stored = accessAndMediaService.validateAndStorePrivateFile(file, "mentorship-media", "mmsg");
        auditService.log(current.getId(), "MENTORSHIP_ATTACHMENT_UPLOADED",
                "Verified mentor uploaded private mentorship attachment " + stored.originalFilename() + " in " + requestId);
        return Map.of(
                "attachmentKey", stored.storageKey(),
                "attachmentFilename", stored.originalFilename(),
                "attachmentMimeType", stored.mimeType(),
                "attachmentSize", stored.fileSize()
        );
    }

    @GetMapping("/mentorship/requests/{requestId}/attachments/{messageId}")
    public ResponseEntity<byte[]> streamPrivateMentorshipAttachment(
            @PathVariable String requestId,
            @PathVariable String messageId
    ) {
        AuthenticatedUser current = SecurityUtils.requireCurrentUser();
        accessAndMediaService.requireModuleOptIn(current);
        MentorshipRequest req = requireConversationParticipant(requestId, current);
        MentorshipMessage msg = messageRepository.findById(messageId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Mentorship message not found."));
        if (!req.getId().equals(msg.getRequestId()) || msg.getAttachmentKey() == null || msg.getAttachmentKey().isBlank()) {
            throw new ApiException(HttpStatus.NOT_FOUND, "Attachment not found in this mentorship conversation.");
        }
        byte[] bytes = accessAndMediaService.readPrivateBytes("mentorship-media", msg.getAttachmentKey());
        String mime = msg.getAttachmentMimeType() != null ? msg.getAttachmentMimeType() : "application/octet-stream";
        String filename = msg.getAttachmentFilename() != null ? msg.getAttachmentFilename() : "attachment";
        ContentDisposition disposition = mime.startsWith("image/")
                ? ContentDisposition.inline().filename(filename).build()
                : ContentDisposition.attachment().filename(filename).build();
        return ResponseEntity.ok()
                .cacheControl(CacheControl.noStore().mustRevalidate())
                .header(HttpHeaders.CONTENT_DISPOSITION, disposition.toString())
                .contentType(MediaType.parseMediaType(mime))
                .body(bytes);
    }

    @PostMapping("/mentorship/requests/{requestId}/messages")
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    public Map<String, Object> sendPrivateMentorshipMessage(
            @PathVariable String requestId,
            @RequestBody Map<String, Object> body
    ) {
        AuthenticatedUser current = SecurityUtils.requireCurrentUser();
        accessAndMediaService.requireModuleOptIn(current);

        MentorshipRequest req = requireConversationParticipant(requestId, current);
        accessAndMediaService.requireActiveVerifiedMentor(current, "SEND_PRIVATE_MENTORSHIP_MESSAGE:" + requestId);
        if (!current.getId().equals(req.getMentorUserId())) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Only the verified mentor can send messages in private mentorship conversations.");
        }
        if ("DECLINED".equalsIgnoreCase(req.getStatus())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Cannot message inside a declined mentorship request.");
        }
        String content = str(body.get("content"));
        String attachmentKey = str(body.get("attachmentKey"));
        if ((content == null || content.isEmpty()) && attachmentKey == null) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Message content or attachment is required.");
        }
        if (content != null && content.length() > 3000) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Message content (1-3000 chars) is required.");
        }

        MentorshipMessage msg = new MentorshipMessage();
        msg.setRequestId(requestId);
        msg.setSenderId(current.getId());
        msg.setContent(content != null ? content : "");
        if (attachmentKey != null) {
            msg.setAttachmentKey(attachmentKey);
            msg.setAttachmentFilename(str(body.get("attachmentFilename")));
            msg.setAttachmentMimeType(str(body.get("attachmentMimeType")));
            if (body.get("attachmentSize") instanceof Number num) {
                msg.setAttachmentSize(num.longValue());
            }
        }
        msg = messageRepository.save(msg);

        Map<String, Object> dto = toPrivateMessageDto(msg, current.getId());
        try {
            messagingTemplate.convertAndSend("/topic/mentorship." + requestId, (Object) Map.of(
                    "type", "MENTORSHIP_MESSAGE",
                    "requestId", requestId,
                    "payload", dto
            ));
        } catch (Exception ignored) {
        }

        String recipientId = current.getId().equals(req.getMenteeId()) ? req.getMentorUserId() : req.getMenteeId();
        String senderName = resolveName(current.getId());
        String notifBody = content != null && !content.isEmpty() ? truncate(content, 110) : "[Shared attachment]";
        notificationService.createNotification(
                recipientId,
                null,
                "Mentorship",
                "New Mentorship Message from " + senderName,
                notifBody,
                "MENTORSHIP_MESSAGE",
                requestId,
                current.getId(),
                senderName
        );

        auditService.log(current.getId(), "MENTORSHIP_MESSAGE_SENT",
                "Verified mentor sent private mentorship message " + msg.getId() + " in request " + requestId);
        return Map.of("message", dto);
    }

    // =========================================================================
    // HELPERS
    // =========================================================================

    private MentorshipRequest requireConversationParticipant(String requestId, AuthenticatedUser current) {
        MentorshipRequest req = requestRepository.findById(requestId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Mentorship conversation not found."));
        boolean allowed = current.getId().equals(req.getMenteeId()) || current.getId().equals(req.getMentorUserId());
        if (!allowed) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Private mentorship conversations are restricted strictly to the mentor and mentee.");
        }
        return req;
    }

    private Map<String, Object> toMentorDto(MentorProfile mp, Profile p) {
        Map<String, Object> dto = new LinkedHashMap<>();
        dto.put("id", mp.getId());
        dto.put("userId", mp.getUserId());
        dto.put("fullName", p != null ? p.getFullName() : "Mentor");
        dto.put("isPlaced", p != null && Boolean.TRUE.equals(p.getIsPlaced()));
        dto.put("placementEmployer", p != null ? p.getPlacementEmployer() : null);
        dto.put("companyName", mp.getCompanyName());
        dto.put("currentJobRole", mp.getCurrentJobRole());
        dto.put("industry", mp.getIndustry());
        dto.put("yearsExperience", mp.getYearsExperience());
        dto.put("skills", mp.getSkills());
        dto.put("mentorshipAreas", mp.getMentorshipAreas());
        dto.put("languages", mp.getLanguages());
        dto.put("bio", mp.getBio());
        dto.put("linkedinUrl", mp.getLinkedinUrl());
        dto.put("supportingInfo", mp.getSupportingInfo());
        dto.put("availabilityStatus", mp.getAvailabilityStatus());
        dto.put("availabilityNotes", mp.getAvailabilityNotes());
        dto.put("verificationStatus", mp.getVerificationStatus());
        dto.put("addedMethod", mp.getAddedMethod());
        dto.put("isActive", !Boolean.FALSE.equals(mp.getIsActive()));
        dto.put("resumeDocumentKey", mp.getResumeDocumentKey());
        dto.put("resumeFilename", mp.getResumeFilename());
        dto.put("isVerifiedMentor", "VERIFIED".equalsIgnoreCase(mp.getVerificationStatus()) && !Boolean.FALSE.equals(mp.getIsActive()));
        dto.put("rejectionReason", mp.getRejectionReason());
        dto.put("verifiedAt", mp.getVerifiedAt());
        dto.put("createdAt", mp.getCreatedAt());
        return dto;
    }

    private Map<String, Object> toRequestDto(MentorshipRequest req) {
        Profile menteeProfile = profileRepository.findByUserId(req.getMenteeId()).orElse(null);
        Profile mentorUserProfile = profileRepository.findByUserId(req.getMentorUserId()).orElse(null);
        MentorProfile mentor = mentorProfileRepository.findByUserId(req.getMentorUserId()).orElse(null);

        Map<String, Object> map = new LinkedHashMap<>();
        map.put("id", req.getId());
        map.put("menteeId", req.getMenteeId());
        map.put("menteeName", menteeProfile != null ? menteeProfile.getFullName() : "Member");
        map.put("menteeHeadline", menteeProfile != null ? menteeProfile.getHeadline() : null);
        map.put("mentorUserId", req.getMentorUserId());
        map.put("mentorName", mentorUserProfile != null ? mentorUserProfile.getFullName() : "Mentor");
        map.put("mentorJobRole", mentor != null ? mentor.getCurrentJobRole() : null);
        map.put("mentorIndustry", mentor != null ? mentor.getIndustry() : null);
        map.put("reason", req.getReason());
        map.put("preferredTopics", req.getPreferredTopics());
        map.put("status", req.getStatus());
        map.put("responseNote", req.getResponseNote());
        map.put("sessions", sessionRepository.findByRequestIdOrderByScheduledAtAsc(req.getId()));
        map.put("createdAt", req.getCreatedAt());
        map.put("updatedAt", req.getUpdatedAt());
        return map;
    }

    private Map<String, Object> toPrivateMessageDto(MentorshipMessage m, String callerId) {
        Map<String, Object> map = new LinkedHashMap<>();
        map.put("id", m.getId());
        map.put("requestId", m.getRequestId());
        map.put("senderId", m.getSenderId());
        map.put("senderName", resolveName(m.getSenderId()));
        map.put("content", m.getContent());
        map.put("hasAttachment", m.getAttachmentKey() != null && !m.getAttachmentKey().isBlank());
        map.put("attachmentFilename", m.getAttachmentFilename());
        map.put("attachmentMimeType", m.getAttachmentMimeType());
        map.put("attachmentSize", m.getAttachmentSize());
        if (m.getAttachmentKey() != null && !m.getAttachmentKey().isBlank()) {
            map.put("attachmentUrl", "/api/mentorship/requests/" + m.getRequestId() + "/attachments/" + m.getId());
        }
        map.put("isOwn", callerId.equals(m.getSenderId()));
        map.put("createdAt", m.getCreatedAt());
        return map;
    }

    private Instant parseInstant(String raw) {
        try {
            return Instant.parse(raw);
        } catch (Exception ignored) {
            try {
                if (raw.length() == 16) return Instant.parse(raw + ":00Z");
                if (raw.length() == 10) return Instant.parse(raw + "T10:00:00Z");
            } catch (Exception ignored2) {
            }
            throw new ApiException(HttpStatus.BAD_REQUEST, "Invalid session date format.");
        }
    }

    private String resolveName(String userId) {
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
