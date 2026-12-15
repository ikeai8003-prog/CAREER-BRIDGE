package com.careerbridge.schemes;

import com.careerbridge.common.JsonUtils;
import com.careerbridge.config.ApiException;
import com.careerbridge.security.AuthenticatedUser;
import com.careerbridge.security.SecurityUtils;
import org.springframework.http.HttpStatus;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.net.URI;
import java.time.Instant;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.stream.Collectors;

@RestController
@RequestMapping("/api/schemes")
public class SchemeController {

    private static final Set<String> VALID_STATUSES = Set.of(
            "NOT_APPLIED", "APPLIED", "APPROVED", "REJECTED"
    );

    // Whitelist of verified and trusted official application domains
    private static final Set<String> TRUSTED_DOMAINS = Set.of(
            "gov.in",
            "nic.in",
            "pmkvyofficial.org",
            "mudra.org.in",
            "standupmitra.in",
            "onlinedst.gov.in",
            "meitystartuphub.in",
            "skillindiadigital.gov.in",
            "stemreturners.com"
    );

    private final GovernmentSchemeRepository schemeRepository;
    private final UserSchemeApplicationRepository applicationRepository;
    private final JsonUtils jsonUtils;

    @org.springframework.beans.factory.annotation.Autowired(required = false)
    private SchemeEligibilityService eligibilityService;

    private static final List<Map<String, Object>> IN_MEMORY_CATALOG = buildSchemesCatalog();
    public static final List<Map<String, Object>> DEFAULT_CATALOG_SNAPSHOT = IN_MEMORY_CATALOG;

    public SchemeController(
            GovernmentSchemeRepository schemeRepository,
            UserSchemeApplicationRepository applicationRepository,
            JsonUtils jsonUtils
    ) {
        this.schemeRepository = schemeRepository;
        this.applicationRepository = applicationRepository;
        this.jsonUtils = jsonUtils;
    }

    @GetMapping
    public Map<String, Object> listSchemes(
            @RequestParam(required = false) String category,
            @RequestParam(required = false) String level,
            @RequestParam(required = false) String search,
            @RequestParam(required = false) String q
    ) {
        String searchTerm = (search != null && !search.isBlank()) ? search : q;
        final String needle = searchTerm != null ? searchTerm.trim().toLowerCase() : "";

        AuthenticatedUser currentUser = SecurityUtils.getOptionalCurrentUser();
        Map<String, UserSchemeApplication> userAppsMap = new LinkedHashMap<>();
        if (currentUser != null) {
            for (UserSchemeApplication app : applicationRepository.findByUserIdOrderByUpdatedAtDesc(currentUser.getId())) {
                userAppsMap.put(app.getSchemeId(), app);
            }
        }

        List<Map<String, Object>> allSchemes = loadAllSchemesAsMap();

        List<Map<String, Object>> filtered = allSchemes.stream().filter(s -> {
            String schemeStatus = String.valueOf(s.getOrDefault("status", "ACTIVE")).toUpperCase();
            if (!"ACTIVE".equals(schemeStatus)) {
                return false;
            }
            if (category != null && !category.isBlank() && !"ALL".equalsIgnoreCase(category)) {
                String schemeCat = String.valueOf(s.get("category"));
                if (!category.equalsIgnoreCase(schemeCat)) {
                    return false;
                }
            }
            if (level != null && !level.isBlank() && !"ALL".equalsIgnoreCase(level)) {
                String schemeLevel = String.valueOf(s.get("level"));
                if (!level.equalsIgnoreCase(schemeLevel)) {
                    return false;
                }
            }
            if (!needle.isEmpty()) {
                String hay = (s.get("name") + " " + s.get("shortName") + " " + s.get("description")
                        + " " + s.get("ministry") + " " + s.get("tags") + " " + s.get("officialSource")).toLowerCase();
                return hay.contains(needle);
            }
            return true;
        }).map(s -> {
            Map<String, Object> copy = new LinkedHashMap<>(s);
            String id = String.valueOf(copy.get("id"));
            UserSchemeApplication userApp = userAppsMap.get(id);
            if (userApp != null) {
                copy.put("applicationStatus", userApp.getStatus());
                copy.put("appliedDate", userApp.getAppliedDate());
                copy.put("userNotes", userApp.getNotes());
            } else {
                copy.put("applicationStatus", "NOT_APPLIED");
            }
            return copy;
        }).toList();

        return Map.of("schemes", filtered, "total", filtered.size());
    }

    @GetMapping("/{id}")
    public Map<String, Object> getScheme(@PathVariable String id) {
        Map<String, Object> schemeMap = loadSchemeByIdAsMap(id);
        if (schemeMap == null) {
            throw new ApiException(HttpStatus.NOT_FOUND, "Government scheme with ID '" + id + "' not found.");
        }

        Map<String, Object> result = new LinkedHashMap<>(schemeMap);
        AuthenticatedUser currentUser = SecurityUtils.getOptionalCurrentUser();
        if (currentUser != null) {
            applicationRepository.findByUserIdAndSchemeId(currentUser.getId(), id).ifPresent(app -> {
                result.put("applicationStatus", app.getStatus());
                result.put("appliedDate", app.getAppliedDate());
                result.put("userNotes", app.getNotes());
            });
        }
        if (!result.containsKey("applicationStatus")) {
            result.put("applicationStatus", "NOT_APPLIED");
        }

        return Map.of("scheme", result);
    }

    /**
     * Records when an authenticated user clicks 'Apply Now'.
     * Validates destination URL against verified government domains,
     * creates an application tracking record (without forcing APPLIED status),
     * and returns the verified redirection destination.
     */
    @PostMapping("/{id}/apply-click")
    @Transactional
    public Map<String, Object> recordApplyClick(@PathVariable String id) {
        AuthenticatedUser user = SecurityUtils.requireCurrentUser();

        Map<String, Object> scheme = loadSchemeByIdAsMap(id);
        if (scheme == null) {
            throw new ApiException(HttpStatus.NOT_FOUND, "Government scheme not found.");
        }

        Boolean appAvailable = scheme.get("applicationAvailable") instanceof Boolean b ? b : true;
        String appUrl = str(scheme.get("applicationUrl"));

        if (!appAvailable || appUrl.isBlank()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Application link currently unavailable for this scheme.");
        }

        // Strict URL security validation
        validateOfficialDestinationUrl(appUrl);

        // Record tracking entry if not already present
        UserSchemeApplication app = applicationRepository.findByUserIdAndSchemeId(user.getId(), id)
                .orElseGet(() -> {
                    UserSchemeApplication created = new UserSchemeApplication(user.getId(), id);
                    created.setStatus("NOT_APPLIED"); // Keep as NOT_APPLIED until user confirms
                    return applicationRepository.save(created);
                });

        Map<String, Object> resp = new LinkedHashMap<>();
        resp.put("success", true);
        resp.put("schemeId", id);
        resp.put("schemeName", scheme.get("name"));
        resp.put("applicationUrl", appUrl);
        resp.put("status", app.getStatus());
        resp.put("recorded", true);
        resp.put("message", "Application redirection logged. You will be redirected to the verified official portal.");
        return resp;
    }

    /**
     * Updates the application tracking status for the user (NOT_APPLIED, APPLIED, APPROVED, REJECTED).
     */
    @PatchMapping("/{id}/status")
    @Transactional
    public Map<String, Object> updateApplicationStatus(
            @PathVariable String id,
            @RequestBody Map<String, Object> body
    ) {
        AuthenticatedUser user = SecurityUtils.requireCurrentUser();

        Map<String, Object> scheme = loadSchemeByIdAsMap(id);
        if (scheme == null) {
            throw new ApiException(HttpStatus.NOT_FOUND, "Government scheme not found.");
        }

        String rawStatus = str(body.get("status")).toUpperCase();
        if (!VALID_STATUSES.contains(rawStatus)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Invalid status. Allowed: " + VALID_STATUSES);
        }

        UserSchemeApplication app = applicationRepository.findByUserIdAndSchemeId(user.getId(), id)
                .orElseGet(() -> new UserSchemeApplication(user.getId(), id));

        app.setStatus(rawStatus);
        if (body.containsKey("appliedDate")) {
            app.setAppliedDate(str(body.get("appliedDate")));
        } else if ("APPLIED".equals(rawStatus) && app.getAppliedDate() == null) {
            app.setAppliedDate(Instant.now().toString().substring(0, 10));
        }
        if (body.containsKey("notes")) {
            app.setNotes(str(body.get("notes")));
        }

        app = applicationRepository.save(app);

        Map<String, Object> resp = new LinkedHashMap<>();
        resp.put("message", "Scheme application status updated to " + rawStatus);
        resp.put("schemeId", id);
        resp.put("application", app);
        return resp;
    }

    /**
     * Returns all tracked applications for the authenticated user.
     */
    @GetMapping("/my-applications")
    public Map<String, Object> listMyApplications() {
        AuthenticatedUser user = SecurityUtils.requireCurrentUser();
        List<UserSchemeApplication> apps = applicationRepository.findByUserIdOrderByUpdatedAtDesc(user.getId());

        List<Map<String, Object>> enriched = new ArrayList<>();
        for (UserSchemeApplication a : apps) {
            Map<String, Object> s = loadSchemeByIdAsMap(a.getSchemeId());
            Map<String, Object> item = new LinkedHashMap<>();
            item.put("applicationId", a.getId());
            item.put("schemeId", a.getSchemeId());
            item.put("status", a.getStatus());
            item.put("appliedDate", a.getAppliedDate());
            item.put("notes", a.getNotes());
            item.put("schemeName", s != null ? s.get("name") : a.getSchemeId());
            item.put("shortName", s != null ? s.get("shortName") : a.getSchemeId());
            item.put("category", s != null ? s.get("category") : "GENERAL");
            item.put("benefitAmount", s != null ? s.get("benefitAmount") : "");
            item.put("officialUrl", s != null ? s.get("officialUrl") : "");
            item.put("applicationUrl", s != null ? s.get("applicationUrl") : "");
            item.put("applicationAvailable", s != null ? s.get("applicationAvailable") : false);
            enriched.add(item);
        }

        return Map.of("applications", enriched, "total", enriched.size());
    }

    @PostMapping("/check-eligibility")
    public Map<String, Object> checkEligibility(@RequestBody(required = false) Map<String, Object> body) {
        Map<String, Object> req = body == null ? Map.of() : body;
        AuthenticatedUser currentUser = SecurityUtils.getOptionalCurrentUser();
        if (eligibilityService != null) {
            return eligibilityService.evaluateAllForUser(currentUser, req, IN_MEMORY_CATALOG);
        }
        String situation = str(req.get("situation"));
        String qualification = str(req.get("qualification"));
        int age = req.get("age") instanceof Number n ? n.intValue() : 30;
        double breakYears = req.get("breakYears") instanceof Number n ? n.doubleValue() : 2.0;

        List<Map<String, Object>> allSchemes = loadAllSchemesAsMap();
        List<Map<String, Object>> recommendations = new ArrayList<>();

        for (Map<String, Object> scheme : allSchemes) {
            int score = 70;
            String id = String.valueOf(scheme.get("id"));
            String cat = String.valueOf(scheme.get("category"));
            String matchReason = "Universal support scheme for women restarting careers or caring for children.";

            if ("PREGNANT".equalsIgnoreCase(situation) && ("MATERNITY_BENEFITS".equals(cat) || "LEGAL_RIGHTS".equals(cat))) {
                score = 98;
                matchReason = "Directly tailored for pregnant professionals seeking financial & legal protections.";
            } else if ("MATERNITY_LEAVE".equalsIgnoreCase(situation) && ("LEGAL_RIGHTS".equals(cat) || "CHILDCARE".equals(cat) || "MATERNITY_BENEFITS".equals(cat))) {
                score = 96;
                matchReason = "Essential maternity protection, wage support & workplace crèche mandate.";
            } else if ("ENTREPRENEURSHIP".equalsIgnoreCase(situation) && "ENTREPRENEURSHIP".equals(cat)) {
                score = 98;
                matchReason = "Matches your intent to restart via business ownership / consulting.";
            } else if ("CAREER_BREAK".equalsIgnoreCase(situation) && "RESKILLING".equals(cat)) {
                score = 95;
                matchReason = "High priority reskilling & returnship transition aid after a career break.";
            }

            if ("scheme-wise-kiran".equals(id)) {
                boolean hasStem = "STEM".equalsIgnoreCase(qualification) || "TECH".equalsIgnoreCase(qualification);
                if (hasStem && breakYears >= 1 && age >= 27 && age <= 57) {
                    score = 99;
                    matchReason = "You match DST age, break-duration (1+ yrs) & STEM degree criteria!";
                } else {
                    score = 45;
                }
            }
            if ("scheme-meity-tide".equals(id) && ("TECH".equalsIgnoreCase(qualification) || "STEM".equalsIgnoreCase(qualification))) {
                score = Math.max(score, 92);
            }

            Map<String, Object> enriched = new LinkedHashMap<>(scheme);
            enriched.put("matchScore", score);
            enriched.put("matchReason", matchReason);
            recommendations.add(enriched);
        }

        recommendations.sort((a, b) -> Integer.compare((int) b.get("matchScore"), (int) a.get("matchScore")));
        return Map.of(
                "matches", recommendations.subList(0, Math.min(5, recommendations.size())),
                "allScored", recommendations
        );
    }

    @PostMapping("/{id}/check-eligibility")
    public Map<String, Object> checkSingleSchemeEligibility(
            @PathVariable String id,
            @RequestBody(required = false) Map<String, Object> body
    ) {
        AuthenticatedUser currentUser = SecurityUtils.getOptionalCurrentUser();
        if (eligibilityService != null) {
            eligibilityService.ensureSeeded(IN_MEMORY_CATALOG);
            GovernmentScheme scheme = schemeRepository.findById(id)
                    .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Government scheme not found."));
            return eligibilityService.evaluateSingleScheme(scheme, currentUser, body == null ? Map.of() : body);
        }
        throw new ApiException(HttpStatus.SERVICE_UNAVAILABLE, "Eligibility service unavailable.");
    }

    private void validateOfficialDestinationUrl(String url) {
        try {
            URI uri = URI.create(url);
            String scheme = uri.getScheme();
            String host = uri.getHost();

            if (scheme == null || !scheme.equalsIgnoreCase("https")) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "Insecure URL scheme. Only verified HTTPS government portals are allowed.");
            }
            if (host == null || host.isBlank()) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "Invalid host in application URL.");
            }

            String lowerHost = host.toLowerCase();
            boolean isTrusted = TRUSTED_DOMAINS.stream().anyMatch(td -> lowerHost.equals(td) || lowerHost.endsWith("." + td));
            if (!isTrusted) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "Unverified external destination: '" + host + "'. Only authorized official portals are permitted.");
            }
        } catch (IllegalArgumentException ex) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Malformed application URL.");
        }
    }

    private List<Map<String, Object>> loadAllSchemesAsMap() {
        try {
            if (eligibilityService != null) {
                eligibilityService.ensureSeeded(IN_MEMORY_CATALOG);
                return schemeRepository.findAll().stream()
                        .map(eligibilityService::toSchemeMap)
                        .collect(Collectors.toList());
            }
            List<GovernmentScheme> dbSchemes = schemeRepository.findAll();
            if (!dbSchemes.isEmpty()) {
                return dbSchemes.stream().map(this::entityToMap).collect(Collectors.toList());
            }
        } catch (Exception ex) {
            // fallback gracefully to in-memory catalog
        }
        return IN_MEMORY_CATALOG;
    }

    private Map<String, Object> loadSchemeByIdAsMap(String id) {
        try {
            if (eligibilityService != null) {
                eligibilityService.ensureSeeded(IN_MEMORY_CATALOG);
                Optional<GovernmentScheme> opt = schemeRepository.findById(id);
                if (opt.isPresent()) {
                    return eligibilityService.toSchemeMap(opt.get());
                }
            }
            Optional<GovernmentScheme> opt = schemeRepository.findById(id);
            if (opt.isPresent()) {
                return entityToMap(opt.get());
            }
        } catch (Exception ex) {
            // fallback gracefully to in-memory catalog
        }
        return IN_MEMORY_CATALOG.stream().filter(s -> id.equals(s.get("id"))).findFirst().orElse(null);
    }

    private Map<String, Object> entityToMap(GovernmentScheme s) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", s.getId());
        m.put("name", s.getName());
        m.put("shortName", s.getShortName());
        m.put("ministry", s.getMinistry());
        m.put("category", s.getCategory());
        m.put("level", s.getLevel());
        m.put("benefitAmount", s.getBenefitAmount());
        m.put("benefitType", s.getBenefitType());
        m.put("targetAudience", s.getTargetAudience());
        m.put("breakDurationAllowed", s.getBreakDurationAllowed());
        m.put("ageCriteria", s.getAgeCriteria());
        m.put("description", s.getDescription());
        m.put("keyBenefits", jsonUtils.parseList(s.getKeyBenefitsJson()));
        m.put("eligibilityCriteria", jsonUtils.parseList(s.getEligibilityCriteriaJson()));
        m.put("requiredDocuments", jsonUtils.parseList(s.getRequiredDocumentsJson()));
        m.put("applicationSteps", jsonUtils.parseList(s.getApplicationStepsJson()));
        m.put("officialUrl", s.getOfficialUrl());
        m.put("applicationUrl", s.getApplicationUrl());
        m.put("helplinePhone", s.getHelplinePhone());
        m.put("tags", jsonUtils.parseList(s.getTagsJson()));
        m.put("officialSource", s.getOfficialSource() != null ? s.getOfficialSource() : s.getMinistry());
        m.put("lastVerifiedDate", s.getLastVerifiedDate() != null ? s.getLastVerifiedDate() : "2026-11-15");
        m.put("isVerified", s.getIsVerified());
        m.put("applicationAvailable", s.getApplicationAvailable());
        return m;
    }

    private static String str(Object o) {
        return o == null ? "" : o.toString().trim();
    }

    private static List<Map<String, Object>> buildSchemesCatalog() {
        List<Map<String, Object>> list = new ArrayList<>();
        list.add(scheme(
                "scheme-pmmvy",
                "Pradhan Mantri Matru Vandana Yojana (PMMVY)",
                "PMMVY Maternity Benefit",
                "Ministry of Women and Child Development",
                "MATERNITY_BENEFITS", "CENTRAL",
                "₹5,000 to ₹6,000 Direct Cash Benefit Transfer",
                "Direct Benefit Transfer",
                "Pregnant and lactating mothers re-entering or planning transition to work",
                "Any break duration during pregnancy and early child rearing", "19 years and above",
                "A flagship maternity cash incentive scheme providing direct bank transfer to mothers to partly compensate for wage loss during early childbirth and ensure adequate nutrition, maternal rest, and health checkups.",
                List.of(
                        "₹5,000 paid in installments directly into mother's Aadhaar-seeded bank account for the first child",
                        "Additional ₹6,000 incentive in a single installment for the birth of a second girl child",
                        "Facilitates institutional delivery, infant vaccination, and maternal wellness",
                        "Zero intermediaries via direct government DBT infrastructure"
                ),
                List.of("Pregnant women and lactating mothers for first and second live child", "Annual household income under ₹8 Lakh", "Registered at Anganwadi Centre or verified citizen portal"),
                List.of("Aadhaar Card copy of mother and husband", "Mother-Child Protection (MCP) card", "Bank passbook copy with active Aadhaar link", "Child birth certificate"),
                List.of("Access the verified official PMMVY portal (pmmvy.wcd.gov.in)", "Authenticate with mobile OTP and Aadhaar registration", "Fill Form 1A/1B and upload MCP card", "Submit and track direct DBT installment status"),
                "https://pmmvy.wcd.gov.in",
                "https://pmmvy.wcd.gov.in",
                "181 / 011-23382393",
                List.of("Maternity", "Cash Support", "DBT", "Childcare", "Health"),
                "Ministry of Women and Child Development (MWCD), Govt. of India",
                "2026-11-15",
                true,
                true
        ));
        list.add(scheme(
                "scheme-maternity-act",
                "Maternity Benefit (Amendment) Act 2017 & Crèche Mandate",
                "Maternity Leave & Crèche Law",
                "Ministry of Labour & Employment",
                "LEGAL_RIGHTS", "CENTRAL",
                "26 Weeks Full Paid Leave + Mandatory Crèche in 50+ Employee Companies",
                "Statutory Mandate",
                "Working women, mothers re-entering corporate employment, and adoptive mothers",
                "Applicable during leave and upon immediate re-entry", "All working ages",
                "Statutory legal rights protecting women from termination during career breaks for childbirth, granting 26 weeks paid leave, mandating on-site or neighborhood crèches, and permitting mutually agreed work-from-home provisions.",
                List.of("26 weeks paid leave with 100% average daily wage continuity", "Mandatory crèche facility within 500 meters for establishments with 50+ staff", "4 daily crèche visits permitted including rest intervals", "Legal option for Work-From-Home upon mutual employer-employee agreement", "Strict legal prohibition on termination or disadvantageous notice during leave"),
                List.of("Employed for at least 80 days in the 12 months immediately preceding delivery date", "Applies to all factories, shops, and corporate establishments with 10+ employees"),
                List.of("Notice of maternity leave in writing (Form B to HR)", "Medical certificate of pregnancy", "Child birth certificate upon delivery"),
                List.of("Submit formal written notice (Form B) to employer HR 7 weeks prior to delivery", "Receive regular payroll salary continuity without deductions", "Request workplace crèche access upon return"),
                "https://labour.gov.in/women-labour-cells",
                null,
                "1800-11-0031",
                List.of("Legal Rights", "Paid Leave", "Creche", "Work From Home", "Protection"),
                "Ministry of Labour & Employment, Govt. of India",
                "2026-11-20",
                true,
                false
        ));
        list.add(scheme(
                "scheme-palna-creche",
                "Mission Shakti - Palna (National Crèche Scheme)",
                "Palna Crèche Scheme",
                "Ministry of Women and Child Development",
                "CHILDCARE", "CENTRAL",
                "Safe, Subsidized Daycare + Infant Nutrition for 6mo to 6yrs",
                "Free Daycare & Childcare",
                "Working women and women seeking job interviews / skill courses after a career pause",
                "Any break duration", "Children aged 6 months to 6 years",
                "Under Mission Shakti, Palna provides community and workplace crèches for children of working and job-hunting women, offering 7.5 hours of daily safe care, nutritious meals, and health monitoring.",
                List.of("Daily 7.5 hours comprehensive daycare and infant supervision", "Hot cooked meals and supplementary morning nutrition", "Growth monitoring and immunization tie-ups", "Nominal or zero fee structure"),
                List.of("Open to employed, self-employed, or actively job-seeking women", "Child aged between 6 months and 6 years"),
                List.of("Mother Aadhaar Card & employment/course letter", "Child birth certificate & immunization card", "Residential address verification"),
                List.of("Locate nearest Palna Center via local Anganwadi or District Child Protection Unit", "Submit child admission form with immunization records", "Obtain crèche admission pass"),
                "https://wcd.nic.in/schemes/national-creche-scheme",
                null,
                "1098 / 181",
                List.of("Childcare", "Daycare", "Working Mothers", "Infant Care", "Mission Shakti"),
                "Ministry of Women and Child Development, Govt. of India",
                "2026-11-18",
                true,
                false
        ));
        list.add(scheme(
                "scheme-wise-kiran",
                "Women in Science and Engineering (WISE-KIRAN) / WOS Scheme",
                "WISE-KIRAN Fellowship",
                "Department of Science and Technology (DST)",
                "RESKILLING", "CENTRAL",
                "Up to ₹55,000 / month + ₹3 Lakh/year research grant",
                "Grant / Fellowship",
                "Women scientists, engineers, technologists & IT professionals who had a career break",
                "Minimum 1 year career break", "27 to 57 years",
                "A flagship national program specifically created for qualified women who took a career pause due to motherhood, caregiving, or family relocation to regain financial independence and re-enter research, technology development, and industrial tech innovation.",
                List.of(
                        "Monthly fellowship stipend of ₹31,000 to ₹55,000 depending on qualification (B.Tech / M.Tech / M.Sc / Ph.D)",
                        "Substantial project contingency and consumable grant up to ₹3,00,000 annually",
                        "Flexible 3-year tenure with mentorship from premier research institutes & tech incubators",
                        "Option to pivot into industry AI, Data Science, or Biotechnology translation"
                ),
                List.of("Indian women citizens aged 27 to 57 years", "Minimum break duration of 1 year from mainstream professional employment", "Degree in Engineering, Technology, Computing, Pharmacy, Medicine, or Science", "Not currently holding regular permanent salaried appointment"),
                List.of("Proof of Date of Birth & Aadhaar Card", "Highest Academic Degree certificate and marksheets", "Career break self-declaration with timeline details", "2-page project proposal in technology or engineering", "Host institution acceptance letter"),
                List.of("Register on the official DST ePMS portal (onlinedst.gov.in)", "Select WISE-KIRAN / WOS-A or WOS-B program track", "Fill online proposal form and upload verified academic credentials", "Submit application and track peer-review committee decision"),
                "https://dst.gov.in/scientific-programmes/scientific-engineering-research/women-scientists-programs",
                "https://onlinedst.gov.in",
                "011-26590308",
                List.of("Tech Return", "Fellowship", "STEM", "Career Break", "Engineering"),
                "Department of Science & Technology (DST), Govt. of India",
                "2026-11-10",
                true,
                true
        ));
        list.add(scheme(
                "scheme-stand-up-india",
                "Stand-Up India Scheme for Women Entrepreneurs",
                "Stand-Up India",
                "Ministry of Finance & SIDBI",
                "ENTREPRENEURSHIP", "CENTRAL",
                "₹10 Lakh to ₹1 Crore Collateral-Free Composite Bank Loan",
                "Subsidized Loan",
                "Women launching greenfield businesses, tech consultancies, manufacturing, or service firms",
                "No restriction — ideal for women pivoting from corporate break to business", "18 years and above",
                "Enables women seeking career comeback through enterprise ownership to secure bank credit between ₹10 Lakhs and ₹1 Crore to set up new greenfield projects in services, digital tech, trading, or manufacturing.",
                List.of("Composite loan covering term loan and working capital expenditure", "Lowest applicable category interest rate across scheduled commercial banks", "Repayable in up to 7 years with an 18-month moratorium period", "SIDBI Stand-Up Connect Center pre-loan handholding"),
                List.of("Exclusively for women enterprise founders holding >=51% shareholding", "Greenfield enterprise in manufacturing, services, tech, or trading sector", "No active borrower default with any bank"),
                List.of("Identity proof, PAN, and Aadhaar", "Detailed Project Report (DPR) with cash-flow projection", "Udyam MSME registration certificate", "Last 6 months personal and enterprise bank account statements"),
                List.of("Sign up on the official Stand-Up Mitra portal (standupmitra.in)", "Prepare and upload Detailed Project Report (DPR)", "Select preferred scheduled commercial bank branch", "Submit application and attend bank credit appraisal meeting"),
                "https://www.standupmitra.in",
                "https://www.standupmitra.in/Login/Register",
                "1800-180-1111",
                List.of("Entrepreneurship", "Funding", "Business Loan", "Startup", "Comeback"),
                "Small Industries Development Bank of India (SIDBI) & Ministry of Finance",
                "2026-11-16",
                true,
                true
        ));
        list.add(scheme(
                "scheme-pmkvy-women",
                "Pradhan Mantri Kaushal Vikas Yojana (PMKVY 4.0 - Women Special Batches)",
                "PMKVY Upskilling for Returners",
                "Ministry of Skill Development and Entrepreneurship (MSDE)",
                "RESKILLING", "CENTRAL",
                "100% Free Industry Training + Assessment Fee Paid + ₹1,000 to ₹1,500 Stipend",
                "Free Training & Certification",
                "Women looking to upskill in modern IT, Cloud, AI, and digital administration after a career gap",
                "Any career gap", "18 to 45 years",
                "Offers completely free, industry-certified vocational and high-tech skilling batches across Cloud computing, Web Development, Data Entry, Digital Marketing, and Healthcare management.",
                List.of("NSQF government certification recognized across Indian and global tech employers", "Dedicated women cohorts with flexible schedules", "Post-placement interview linkages and Rozgar Mela access", "Training fees 100% covered by government"),
                List.of("Indian women seeking reskilling or digital certification", "Valid Aadhaar Card and active bank account"),
                List.of("Aadhaar Card copy", "Highest educational qualification marksheet", "Bank passbook copy"),
                List.of("Register on the Skill India Digital portal (skillindiadigital.gov.in)", "Filter for women returnee cohorts and choose course", "Complete guided module, pass NSQF exam, and receive credential"),
                "https://www.pmkvyofficial.org",
                "https://www.skillindiadigital.gov.in",
                "088000-55555",
                List.of("Free Courses", "Upskilling", "Certification", "Tech Jobs", "Skill India"),
                "National Skill Development Corporation (NSDC) & MSDE",
                "2026-11-12",
                true,
                true
        ));
        list.add(scheme(
                "scheme-meity-tide",
                "TIDE 2.0 / MeitY Women Technologist Grant-in-Aid",
                "MeitY Women in Deep Tech",
                "Ministry of Electronics and Information Technology (MeitY)",
                "ENTREPRENEURSHIP", "CENTRAL",
                "Up to ₹7 Lakh Prototype Grant + ₹30,000 / month EiR Stipend",
                "Grant / Fellowship",
                "Female techies and software engineers returning to build AI, IoT, Cloud, and Software IP",
                "No break duration cap", "21 years and above",
                "Provides technical handholding, infrastructure access, lab facilities, and non-dilutive equity-free funding to women technologists returning from a pause to build innovative digital solutions.",
                List.of("Entrepreneur-in-Residence (EiR) monthly stipend of ₹30,000 for up to 12 months", "Grant-in-Aid funding of up to ₹7,00,000 for prototype & MVP engineering", "Free cloud credits and GPU access", "Dedicated technical mentoring from female CTOs"),
                List.of("Female citizen with computing, engineering, or scientific background", "Working prototype or technical concept in AI, HealthTech, EdTech, or IoT"),
                List.of("Technical proposal and 5-slide pitch deck", "Detailed resume / Career Gap Passport", "Identity verification and PAN card"),
                List.of("Visit MeitY Startup Hub portal (meitystartuphub.in)", "Select TIDE 2.0 Incubation Partner Center", "Submit online proposal with system architecture", "Present to screening panel"),
                "https://meitystartuphub.in",
                "https://meitystartuphub.in/startups/schemes/tide-2-0",
                "011-24301756",
                List.of("Deep Tech", "AI Grant", "Startup", "Software", "Incubation"),
                "MeitY Startup Hub (MSH), Govt. of India",
                "2026-11-08",
                true,
                true
        ));
        list.add(scheme(
                "scheme-mudra-mahila",
                "Pradhan Mantri Mudra Yojana (Mahila Udyami / Tarun & Kishor)",
                "Mudra Mahila Loan",
                "Ministry of Finance & PMMY",
                "ENTREPRENEURSHIP", "CENTRAL",
                "Up to ₹10 Lakh Collateral-Free Business Loan with 0.25% Interest Concession",
                "Subsidized Loan",
                "Women launching boutique IT services, digital agencies, tuition centers, or retail ventures",
                "Any break duration", "18 years and above",
                "Enables women restarting their independent financial journeys to secure collateral-free loans across Shishu, Kishor, and Tarun tiers for service and commercial ventures.",
                List.of("Zero collateral or third-party guarantee required", "Special 0.25% interest rate discount exclusively for women", "Mudra Debit Card provided for working capital", "Zero processing fees for Shishu & Kishor"),
                List.of("Any female citizen running or establishing a non-farm micro enterprise", "Clear credit track record"),
                List.of("Identity and Address Proof", "Quotation of equipment/machinery/office infrastructure", "Past 6 months bank statement"),
                List.of("Open Udyami Mitra portal (udyamimitra.in) or visit nearest bank branch", "Select PMMY Mudra loan category", "Upload quotations and identity proof", "Receive sanction and card in 7-14 days"),
                "https://www.mudra.org.in",
                "https://www.udyamimitra.in",
                "1800-180-1111",
                List.of("Micro Loan", "Collateral Free", "Self Employment", "Mudra", "Finance"),
                "Micro Units Development & Refinance Agency (MUDRA), Govt. of India",
                "2026-11-14",
                true,
                true
        ));
        list.add(scheme(
                "scheme-step-women",
                "Support to Training and Employment Programme for Women (STEP)",
                "STEP Livelihood Scheme",
                "Ministry of Women and Child Development",
                "RESKILLING", "CENTRAL",
                "100% Free Skill Training + Linkages to Self-Help Groups & Cooperative Employment",
                "Free Training & Certification",
                "Marginalized and returnee women seeking practical sustainable skills",
                "Any break duration", "16 years and above",
                "Provides competency-based training in technical services, IT literacy, and sustainable trades to help women achieve dignified income generation.",
                List.of("Government grants cover up to 90% training cost", "Direct linkage with cooperatives and MSMEs", "Childcare arranged at training centers", "Financial literacy & digital banking workshops"),
                List.of("Women seeking income restart and livelihood independence", "State income guideline eligibility"),
                List.of("Aadhaar card copy", "Income declaration certificate", "Photographs"),
                List.of("Apply via partner NGOs or District Welfare Office", "Attend program orientation", "Receive government certificate & market onboarding"),
                "https://wcd.nic.in/schemes/support-training-and-employment-programme-women-step",
                null,
                "011-23381611",
                List.of("Livelihood", "Vocational", "MSME", "Empowerment", "STEP"),
                "Ministry of Women and Child Development, Govt. of India",
                "2026-11-04",
                true,
                false
        ));
        list.add(scheme(
                "scheme-global-stem",
                "STEM Returners & Re-entry International Vouchers",
                "Global STEM Returner Program",
                "Global Career Comeback Alliance & Tech Returners Network",
                "RESKILLING", "GLOBAL",
                "Paid 12-to-16 Week Transition Fellowships + Mentorship Allowance",
                "Grant / Fellowship",
                "Software engineers, data scientists, and QA analysts returning after 1+ year break",
                "1 to 10+ years career break", "All ages",
                "International benchmark program facilitating paid transitional returnships with remote/hybrid flexibility across multinational tech enterprises.",
                List.of("Market-rate paid stipend during 12-16 week ramp-up", "High permanent conversion rate without junior re-entry penalties", "Hands-on upskilling in modern engineering stacks (Git, CI/CD, React, TypeScript, Cloud)", "Zero career-gap stigma"),
                List.of("Prior professional experience in Software Engineering, IT, Data, or Product", "Minimum career pause of 12 months for motherhood or caregiving", "Ready to commit 25 to 40 hours per week"),
                List.of("Updated Resume or Career Gap Passport", "LinkedIn profile or portfolio link", "Statement of career re-entry intent"),
                List.of("Register on the official STEM Returners candidate portal", "Submit profile and Career Gap Passport milestones", "Participate in technical conversation with cohort lead", "Begin paid placement with partner enterprise"),
                "https://www.stemreturners.com",
                "https://www.stemreturners.com/returner-registration",
                "+44 2382 026210",
                List.of("Remote", "Returnship", "Tech Jobs", "Global", "Coaching"),
                "STEM Returners UK & Global Industry Alliance",
                "2026-11-17",
                true,
                true
        ));
        return list;
    }

    private static Map<String, Object> scheme(
            String id, String name, String shortName, String ministry,
            String category, String level, String benefitAmount, String benefitType,
            String targetAudience, String breakDurationAllowed, String ageCriteria,
            String description, List<String> keyBenefits, List<String> eligibilityCriteria,
            List<String> requiredDocuments, List<String> applicationSteps,
            String officialUrl, String applicationUrl, String helplinePhone, List<String> tags,
            String officialSource, String lastVerifiedDate, boolean isVerified, boolean applicationAvailable
    ) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", id);
        m.put("name", name);
        m.put("shortName", shortName);
        m.put("ministry", ministry);
        m.put("category", category);
        m.put("level", level);
        m.put("benefitAmount", benefitAmount);
        m.put("benefitType", benefitType);
        m.put("targetAudience", targetAudience);
        m.put("breakDurationAllowed", breakDurationAllowed);
        m.put("ageCriteria", ageCriteria);
        m.put("description", description);
        m.put("keyBenefits", keyBenefits);
        m.put("eligibilityCriteria", eligibilityCriteria);
        m.put("requiredDocuments", requiredDocuments);
        m.put("applicationSteps", applicationSteps);
        m.put("officialUrl", officialUrl);
        m.put("applicationUrl", applicationUrl);
        m.put("helplinePhone", helplinePhone);
        m.put("tags", tags);
        m.put("officialSource", officialSource);
        m.put("lastVerifiedDate", lastVerifiedDate);
        m.put("isVerified", isVerified);
        m.put("applicationAvailable", applicationAvailable);
        return m;
    }
}
