package com.careerbridge.referrals;

import com.careerbridge.admin.AuditService;
import com.careerbridge.config.ApiException;
import com.careerbridge.notifications.NotificationService;
import com.careerbridge.security.AuthenticatedUser;
import com.careerbridge.security.SecurityUtils;
import com.careerbridge.users.UserRepository;
import org.springframework.http.HttpStatus;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/referrals")
public class ReferralsController {

    private final JobReferralRepository jobReferralRepository;
    private final UserRepository userRepository;
    private final AuditService auditService;
    private final NotificationService notificationService;

    public ReferralsController(
            JobReferralRepository jobReferralRepository,
            UserRepository userRepository,
            AuditService auditService,
            NotificationService notificationService
    ) {
        this.jobReferralRepository = jobReferralRepository;
        this.userRepository = userRepository;
        this.auditService = auditService;
        this.notificationService = notificationService;
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    public Map<String, Object> createReferral(@RequestBody Map<String, Object> body) {
        AuthenticatedUser current = SecurityUtils.requireCurrentUser();
        String candidateName = str(body.get("candidateName"));
        String candidateEmail = str(body.get("candidateEmail"));
        String companyName = str(body.get("companyName"));
        String jobTitle = str(body.get("jobTitle"));
        String jobDescription = str(body.get("jobDescription"));

        if (candidateName == null || candidateEmail == null || companyName == null || jobTitle == null || jobDescription == null) {
            throw new ApiException(HttpStatus.BAD_REQUEST,
                    "Candidate name, candidate email, company name, job title, and description are required.");
        }

        JobReferral referral = new JobReferral();
        referral.setReferrerId(current.getId());
        referral.setCandidateName(candidateName);
        referral.setCandidateEmail(candidateEmail);
        referral.setCandidatePhone(str(body.get("candidatePhone")));
        referral.setCompanyName(companyName);
        referral.setJobTitle(jobTitle);
        referral.setJobLocation(str(body.get("jobLocation")));
        referral.setJobDescription(jobDescription);
        referral.setReferralLink(str(body.get("referralLink")));
        referral.setAdditionalNotes(str(body.get("additionalNotes")));
        referral.setStatus("PENDING");
        jobReferralRepository.save(referral);

        auditService.log(current.getId(), "JOB_REFERRAL_SUBMITTED",
                "Submitted referral for " + candidateName + " (" + jobTitle + " at " + companyName + ")");

        userRepository.findByRoleOrderByCreatedAtDesc("ADMIN").forEach(admin ->
                notificationService.notifyUser(
                        admin.getId(),
                        "New Job Referral Submission",
                        candidateName + " referred for " + jobTitle + " at " + companyName + ".",
                        "REFERRAL"
                )
        );

        return Map.of("message", "Job referral submitted for admin verification.", "referral", referral);
    }

    @GetMapping({"/my", "/my-referrals"})
    public Map<String, Object> myReferrals() {
        AuthenticatedUser current = SecurityUtils.requireCurrentUser();
        List<JobReferral> referrals = jobReferralRepository.findByReferrerIdOrderByCreatedAtDesc(current.getId());
        return Map.of("referrals", referrals);
    }

    private String str(Object o) {
        if (o == null) return null;
        String s = o.toString().trim();
        return s.isEmpty() ? null : s;
    }
}
