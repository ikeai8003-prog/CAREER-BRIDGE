package com.careerbridge.ai;

import com.careerbridge.security.AuthenticatedUser;
import com.careerbridge.security.SecurityUtils;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/ai")
public class CareerAiController {

    private final CareerAiService careerAiService;

    public CareerAiController(CareerAiService careerAiService) {
        this.careerAiService = careerAiService;
    }

    @PostMapping("/career-analysis")
    public Map<String, Object> analyzeUploadedResume(
            @RequestParam("file") MultipartFile file,
            @RequestParam(value = "targetRole", required = false) String targetRole,
            @RequestParam(value = "lifeSituation", required = false) String lifeSituation,
            @RequestParam(value = "breakReason", required = false) String breakReason
    ) {
        AuthenticatedUser current = SecurityUtils.requireCurrentUser();
        return careerAiService.analyzeUploadedResume(current, file, targetRole, lifeSituation, breakReason);
    }

    @PostMapping("/career-analysis/from-resume/{resumeDocumentId}")
    public Map<String, Object> analyzeExistingResume(
            @PathVariable String resumeDocumentId,
            @RequestBody(required = false) Map<String, Object> body
    ) {
        AuthenticatedUser current = SecurityUtils.requireCurrentUser();
        return careerAiService.analyzeExistingResume(current, resumeDocumentId, body);
    }

    @GetMapping("/career-analysis/latest")
    public Map<String, Object> getLatestReport() {
        AuthenticatedUser current = SecurityUtils.requireCurrentUser();
        return careerAiService.getLatestReport(current);
    }

    @GetMapping("/career-analysis/{reportId}")
    public Map<String, Object> getReportById(@PathVariable String reportId) {
        AuthenticatedUser current = SecurityUtils.requireCurrentUser();
        return careerAiService.getReportById(current, reportId);
    }

    @DeleteMapping("/career-analysis/{reportId}")
    public Map<String, Object> deleteReport(@PathVariable String reportId) {
        AuthenticatedUser current = SecurityUtils.requireCurrentUser();
        return careerAiService.deleteReport(current, reportId);
    }

    @PostMapping("/career-analysis/{reportId}/apply-skills")
    public Map<String, Object> applySelectedSkills(
            @PathVariable String reportId,
            @RequestBody(required = false) Map<String, Object> body
    ) {
        AuthenticatedUser current = SecurityUtils.requireCurrentUser();
        List<String> selected = new ArrayList<>();
        if (body != null && body.get("skills") instanceof List<?> rawList) {
            for (Object item : rawList) {
                if (item != null) {
                    selected.add(item.toString());
                }
            }
        }
        return careerAiService.applySelectedSkills(current, reportId, selected);
    }

    @PostMapping("/coach/advice")
    public Map<String, Object> coachAdvice(@RequestBody(required = false) Map<String, Object> body) {
        AuthenticatedUser current = SecurityUtils.requireCurrentUser();
        return careerAiService.coachAdvice(current, body);
    }

    @PostMapping("/coach/interview-prep")
    public Map<String, Object> coachInterviewPrep(@RequestBody(required = false) Map<String, Object> body) {
        AuthenticatedUser current = SecurityUtils.requireCurrentUser();
        return careerAiService.coachInterviewPrep(current, body);
    }

    @PostMapping("/skill-gap/dynamic")
    public Map<String, Object> dynamicSkillGap(@RequestBody(required = false) Map<String, Object> body) {
        AuthenticatedUser current = SecurityUtils.requireCurrentUser();
        return careerAiService.dynamicSkillGap(current, body);
    }

    @GetMapping("/interview/sessions")
    public Map<String, Object> listInterviewSessions() {
        AuthenticatedUser current = SecurityUtils.requireCurrentUser();
        return careerAiService.getMyInterviewSessions(current);
    }

    @PostMapping("/interview/sessions/start")
    public Map<String, Object> startInterviewSession(@RequestBody(required = false) Map<String, Object> body) {
        AuthenticatedUser current = SecurityUtils.requireCurrentUser();
        return careerAiService.startInterviewSession(current, body);
    }

    @PostMapping("/interview/sessions/{sessionId}/answer")
    public Map<String, Object> submitInterviewAnswer(
            @PathVariable String sessionId,
            @RequestBody(required = false) Map<String, Object> body
    ) {
        AuthenticatedUser current = SecurityUtils.requireCurrentUser();
        return careerAiService.submitInterviewAnswer(current, sessionId, body);
    }

    @PutMapping("/interview/sessions/{sessionId}/consent")
    public Map<String, Object> updateInterviewConsent(
            @PathVariable String sessionId,
            @RequestBody(required = false) Map<String, Object> body
    ) {
        AuthenticatedUser current = SecurityUtils.requireCurrentUser();
        boolean consent = body != null && Boolean.TRUE.equals(body.get("shareWithHrConsent"));
        return careerAiService.updateInterviewConsent(current, sessionId, consent);
    }
}
