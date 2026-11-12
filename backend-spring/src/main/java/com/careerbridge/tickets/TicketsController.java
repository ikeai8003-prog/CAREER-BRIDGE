package com.careerbridge.tickets;

import com.careerbridge.admin.AuditService;
import com.careerbridge.common.ResponseMapper;
import com.careerbridge.config.ApiException;
import com.careerbridge.notifications.NotificationService;
import com.careerbridge.profiles.Profile;
import com.careerbridge.profiles.ProfileRepository;
import com.careerbridge.security.AuthenticatedUser;
import com.careerbridge.security.SecurityUtils;
import com.careerbridge.users.User;
import com.careerbridge.users.UserRepository;
import org.springframework.http.HttpStatus;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ThreadLocalRandom;

@RestController
@RequestMapping("/api/tickets")
public class TicketsController {

    private static final Set<String> VALID_CATEGORIES = Set.of(
            "CHANGE_JOURNEY_STAGE",
            "CHANGE_BREAK_REASON",
            "CHANGE_PREGNANCY_STAGE",
            "CHANGE_LEAVE_DATES",
            "JOB_JOINED",
            "EMPLOYMENT_DETAILS",
            "CONFIRM_PLACEMENT",
            "PROFILE_CORRECTION",
            "ACCOUNT_ISSUE",
            "OTHER_REQUEST"
    );

    private final SupportTicketRepository supportTicketRepository;
    private final ProfileRepository profileRepository;
    private final UserRepository userRepository;
    private final AuditService auditService;
    private final NotificationService notificationService;

    public TicketsController(
            SupportTicketRepository supportTicketRepository,
            ProfileRepository profileRepository,
            UserRepository userRepository,
            AuditService auditService,
            NotificationService notificationService
    ) {
        this.supportTicketRepository = supportTicketRepository;
        this.profileRepository = profileRepository;
        this.userRepository = userRepository;
        this.auditService = auditService;
        this.notificationService = notificationService;
    }

    @GetMapping({"/my", "/my-tickets"})
    public Map<String, Object> myTickets() {
        AuthenticatedUser current = SecurityUtils.requireCurrentUser();
        List<SupportTicket> tickets = supportTicketRepository.findByUserIdOrderByCreatedAtDesc(current.getId());
        return Map.of("tickets", tickets);
    }

    @GetMapping("/{id}")
    public Map<String, Object> getTicket(@PathVariable String id) {
        AuthenticatedUser current = SecurityUtils.requireCurrentUser();
        SupportTicket ticket = supportTicketRepository.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Ticket not found."));
        if (!current.getId().equals(ticket.getUserId()) && !"ADMIN".equalsIgnoreCase(current.getRole())) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Not authorized to view this ticket.");
        }
        return Map.of("ticket", ticket);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    public Map<String, Object> createTicket(@RequestBody Map<String, Object> body) {
        AuthenticatedUser current = SecurityUtils.requireCurrentUser();
        String category = str(body.get("category"));
        String requestedValue = str(body.get("requestedValue"));
        String reason = str(body.get("reason"));
        if (category == null || !VALID_CATEGORIES.contains(category)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Valid ticket category is required.");
        }
        if (requestedValue == null || requestedValue.length() < 2) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Requested value is required.");
        }
        if (reason == null || reason.length() < 5) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Reason must be at least 5 characters.");
        }

        Profile profile = profileRepository.findByUserId(current.getId()).orElse(null);
        String currentValue = str(body.get("currentValue"));
        if (currentValue == null && profile != null) {
            if ("CHANGE_JOURNEY_STAGE".equals(category)) currentValue = profile.getLifeSituation();
            else if ("CHANGE_BREAK_REASON".equals(category)) currentValue = profile.getBreakReason();
            else if ("CHANGE_PREGNANCY_STAGE".equals(category)) currentValue = profile.getPregnancyStage();
            else if ("JOB_JOINED".equals(category) || "CONFIRM_PLACEMENT".equals(category)) {
                currentValue = Boolean.TRUE.equals(profile.getIsPlaced())
                        ? "Placed at " + profile.getPlacementEmployer()
                        : "Unplaced / Seeking";
            }
        }

        String ticketNumber = "CB-TK-" + Integer.toString(ThreadLocalRandom.current().nextInt(100000, 999999));
        SupportTicket ticket = new SupportTicket();
        ticket.setTicketNumber(ticketNumber);
        ticket.setUserId(current.getId());
        ticket.setCategory(category);
        ticket.setCurrentValue(currentValue);
        ticket.setRequestedValue(requestedValue);
        ticket.setReason(reason);
        ticket.setAttachmentUrl(str(body.get("attachmentUrl")));
        ticket.setAttachmentName(str(body.get("attachmentName")));
        ticket.setStatus("PENDING");
        supportTicketRepository.save(ticket);

        auditService.log(current.getId(), "SUPPORT_TICKET_CREATED",
                "Ticket " + ticketNumber + " (" + category + ") created: " + requestedValue);

        userRepository.findByRoleOrderByCreatedAtDesc("ADMIN").forEach(admin ->
                notificationService.notifyUser(
                        admin.getId(),
                        "New Support Ticket " + ticketNumber,
                        "Category: " + category + " — Requested: " + requestedValue,
                        "TICKET"
                )
        );

        return Map.of("message", "Support ticket submitted successfully.", "ticket", ticket);
    }

    @PatchMapping("/{id}/cancel")
    @Transactional
    public Map<String, Object> cancelTicket(@PathVariable String id) {
        AuthenticatedUser current = SecurityUtils.requireCurrentUser();
        SupportTicket ticket = supportTicketRepository.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Ticket not found."));
        if (!current.getId().equals(ticket.getUserId()) && !"ADMIN".equalsIgnoreCase(current.getRole())) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Not authorized to cancel this ticket.");
        }
        if (!"PENDING".equals(ticket.getStatus()) && !"IN_REVIEW".equals(ticket.getStatus())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Only pending or in-review tickets can be cancelled.");
        }
        ticket.setStatus("CANCELLED");
        supportTicketRepository.save(ticket);
        return Map.of("message", "Ticket cancelled", "ticket", ticket);
    }

    private String str(Object o) {
        if (o == null) return null;
        String s = o.toString().trim();
        return s.isEmpty() ? null : s;
    }
}
