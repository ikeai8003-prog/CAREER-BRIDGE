package com.careerbridge.schemes;

import com.careerbridge.config.ApiException;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/schemes")
public class SchemeController {

    private static final List<Map<String, Object>> SCHEMES = buildSchemesCatalog();

    @GetMapping
    public Map<String, Object> listSchemes(
            @RequestParam(required = false) String category,
            @RequestParam(required = false) String level,
            @RequestParam(required = false) String search
    ) {
        String q = search != null ? search.trim().toLowerCase() : "";
        List<Map<String, Object>> filtered = SCHEMES.stream().filter(s -> {
            if (category != null && !category.isBlank() && !"ALL".equalsIgnoreCase(category)
                    && !category.equalsIgnoreCase(String.valueOf(s.get("category")))) {
                return false;
            }
            if (level != null && !level.isBlank() && !"ALL".equalsIgnoreCase(level)
                    && !level.equalsIgnoreCase(String.valueOf(s.get("level")))) {
                return false;
            }
            if (!q.isEmpty()) {
                String hay = (s.get("name") + " " + s.get("shortName") + " " + s.get("description")
                        + " " + s.get("ministry") + " " + s.get("tags")).toLowerCase();
                return hay.contains(q);
            }
            return true;
        }).toList();

        return Map.of("schemes", filtered, "total", filtered.size());
    }

    @GetMapping("/{id}")
    public Map<String, Object> getScheme(@PathVariable String id) {
        Map<String, Object> found = SCHEMES.stream()
                .filter(s -> id.equals(s.get("id")))
                .findFirst()
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Government scheme not found."));
        return Map.of("scheme", found);
    }

    @PostMapping("/check-eligibility")
    public Map<String, Object> checkEligibility(@RequestBody(required = false) Map<String, Object> body) {
        Map<String, Object> req = body == null ? Map.of() : body;
        String situation = str(req.get("situation"));
        String qualification = str(req.get("qualification"));
        int age = req.get("age") instanceof Number n ? n.intValue() : 30;
        double breakYears = req.get("breakYears") instanceof Number n ? n.doubleValue() : 2.0;

        List<Map<String, Object>> recommendations = new ArrayList<>();
        for (Map<String, Object> scheme : SCHEMES) {
            int score = 70;
            String id = String.valueOf(scheme.get("id"));
            String cat = String.valueOf(scheme.get("category"));
            String matchReason = "Universal support scheme for women restarting careers or caring for children.";

            if ("PREGNANT".equalsIgnoreCase(situation) && ("MATERNITY_BENEFITS".equals(cat) || "LEGAL_RIGHTS".equals(cat))) {
                score = 98;
                matchReason = "Directly tailored for pregnant professionals seeking financial & legal protections.";
            } else if ("MATERNITY_LEAVE".equalsIgnoreCase(situation) && ("LEGAL_RIGHTS".equals(cat) || "CHILDCARE".equals(cat))) {
                score = 96;
                matchReason = "Essential maternity protection & workplace crèche mandate.";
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

    private static String str(Object o) {
        return o == null ? "" : o.toString().trim();
    }

    private static List<Map<String, Object>> buildSchemesCatalog() {
        List<Map<String, Object>> list = new ArrayList<>();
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
                List.of(
                        "Indian women citizens aged 27 to 57 years",
                        "Minimum break duration of 1 year from mainstream professional employment",
                        "Degree in Engineering, Technology, Computing, Pharmacy, Medicine, or Science",
                        "Not currently holding regular permanent salaried appointment"
                ),
                List.of("Proof of Date of Birth", "Highest Academic Degree & Marksheets", "Career break self-declaration", "2-page proposal", "Host institution consent"),
                List.of("Register on ePMS portal (onlinedst.gov.in)", "Select WISE-KIRAN / WOS-A or WOS-B", "Upload credentials & proposal", "Track peer-review decision"),
                "https://dst.gov.in/scientific-programmes/scientific-engineering-research/women-scientists-programs",
                "011-26590308",
                List.of("Tech Return", "Fellowship", "STEM", "Career Break", "Engineering")
        ));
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
                "A maternity cash incentive scheme providing direct bank transfer to mothers to partly compensate for wage loss during early childbirth and ensure adequate nutrition, maternal rest, and health checkups.",
                List.of(
                        "₹5,000 paid in installments directly into mother's Aadhaar-seeded bank account for the first child",
                        "Additional ₹6,000 incentive in a single installment for the birth of a second girl child",
                        "Facilitates institutional delivery, infant vaccination, and maternal wellness",
                        "Zero intermediaries via direct government DBT infrastructure"
                ),
                List.of("Pregnant women and lactating mothers for first and second live child", "Annual household income under ₹8 Lakh", "Registered at Anganwadi Centre or citizen portal"),
                List.of("Aadhaar Card copy", "Mother-Child Protection (MCP) card", "Bank passbook copy", "Child birth certificate"),
                List.of("Access pmmvy.wcd.gov.in", "Authenticate with mobile OTP and Aadhaar", "Fill Form 1A/1B and upload MCP card", "Track DBT release"),
                "https://pmmvy.wcd.gov.in",
                "181 / 011-23382393",
                List.of("Maternity", "Cash Support", "DBT", "Childcare", "Health")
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
                List.of("Composite loan covering term loan and working capital", "Lowest applicable category interest rate", "Repayable in 7 years with 18-month moratorium", "SIDBI Connect Center handholding"),
                List.of("Exclusively for women founders holding >=51% stake", "Greenfield venture", "No active bank default"),
                List.of("Identity & Address Proof", "Detailed Project Report (DPR)", "Udyam MSME certificate", "Last 6 months bank statement"),
                List.of("Sign up at standupmitra.in", "Prepare DPR", "Select scheduled commercial bank", "Submit application & attend assessment"),
                "https://www.standupmitra.in",
                "1800-180-1111",
                List.of("Entrepreneurship", "Funding", "Business Loan", "Startup", "Comeback")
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
                List.of("26 weeks paid leave with 100% average daily wage", "Mandatory crèche within 500m for 50+ staff companies", "4 daily crèche visits permitted", "Legal option for Work-From-Home upon mutual agreement", "Prohibition on termination during leave"),
                List.of("Employed for >=80 days in 12 months preceding delivery date", "Applies to establishments with 10+ employees"),
                List.of("Notice of maternity leave in writing", "Medical certificate", "Child birth certificate"),
                List.of("Submit Form B to HR 7 weeks prior", "Receive regular payroll wages", "Request flexible ramp-up or crèche access"),
                "https://labour.gov.in/women-labour-cells",
                "1800-11-0031",
                List.of("Legal Rights", "Paid Leave", "Creche", "Work From Home", "Protection")
        ));
        list.add(scheme(
                "scheme-palna-creche",
                "Mission Shakti - Palna (National Crèche Scheme)",
                "Palna Crèche Scheme",
                "Ministry of Women and Child Development",
                "CHILDCARE", "CENTRAL",
                "Safe, Subsidized Daycare + Infant Nutrition for 6mo to 6yrs",
                "Free Training & Certification",
                "Working women and women seeking job interviews / skill courses after a career pause",
                "Any break duration", "Children aged 6 months to 6 years",
                "Under Mission Shakti, Palna provides community and workplace crèches for children of working and job-hunting women, offering 7.5 hours of daily safe care, nutritious meals, and health monitoring.",
                List.of("Daily 7.5 hours comprehensive daycare", "Hot cooked meals & morning snacks", "Growth monitoring & immunization tie-ups", "Nominal or zero fee structure"),
                List.of("Open to employed, self-employed, or job-seeking women", "Child aged 6 months to 6 years"),
                List.of("Mother Aadhaar & employment/course letter", "Child birth certificate & immunization record", "Address proof"),
                List.of("Locate nearest Palna Center via Anganwadi/DCPU", "Submit child registration form", "Obtain crèche admission pass"),
                "https://wcd.nic.in/schemes/national-creche-scheme",
                "1098 / 181",
                List.of("Childcare", "Daycare", "Working Mothers", "Infant Care", "Mission Shakti")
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
                List.of("NSQF government certification valid pan-India", "Dedicated women batches with flexible hours", "Post-placement support & Rozgar Melas", "Assessment fees covered 100%"),
                List.of("Indian women matching course module requirements", "Valid Aadhaar & active bank account"),
                List.of("Aadhaar Card", "Highest educational marksheet", "Bank passbook scan"),
                List.of("Register on skillindia.gov.in", "Filter for Women Returnee batches", "Enroll in target track", "Complete course & NSQF exam"),
                "https://www.pmkvyofficial.org",
                "088000-55555",
                List.of("Free Courses", "Upskilling", "Certification", "Tech Jobs", "Skill India")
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
                "Provides technical handholding, infrastructure access, lab facilities, and non-dilutive equity-free funding to women technologists returning from a pause.",
                List.of("EiR monthly stipend of ₹30,000 up to 12 months", "Grant-in-Aid up to ₹7,00,000 for MVP", "Free cloud credits via incubators", "Mentorship from female CTOs"),
                List.of("Female citizen with technology background", "Innovative product idea in AI, EdTech, MedTech, IoT, or Security"),
                List.of("Pitch deck and MVP architecture", "Resume", "Identity proof and PAN"),
                List.of("Apply through partner TIDE 2.0 incubator", "Submit 5-slide presentation", "Pitch to screening panel"),
                "https://meitystartuphub.in",
                "011-24301756",
                List.of("Deep Tech", "AI Grant", "Startup", "Software", "Incubation")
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
                "Enables women restarting their independent financial journeys to secure collateral-free loans across Shishu, Kishor, and Tarun tiers.",
                List.of("Zero collateral required", "0.25% interest rate discount for women", "Mudra Debit Card for working capital", "Zero processing fees for Shishu & Kishor"),
                List.of("Any female individual or enterprise owner in services/trading/manufacturing", "Clear CIBIL track record"),
                List.of("Identity and Address Proof", "Equipment/software quotation", "6-month bank statement"),
                List.of("Visit udyamimitra.in or bank branch", "Select PMMY category", "Submit quotation & registration", "Receive sanction in 7-14 days"),
                "https://www.mudra.org.in",
                "1800-180-1111",
                List.of("Micro Loan", "Collateral Free", "Self Employment", "Mudra", "Finance")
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
                List.of("Women seeking income restart", "State income guideline eligibility"),
                List.of("Aadhaar card", "Income declaration certificate", "Photos"),
                List.of("Apply via partner NGOs or district welfare office", "Attend orientation", "Receive certificate & market onboarding"),
                "https://wcd.nic.in/schemes/support-training-and-employment-programme-women-step",
                "011-23381611",
                List.of("Livelihood", "Vocational", "MSME", "Empowerment", "STEP")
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
                List.of("Market-rate paid stipend during 12-16 week ramp-up", "High permanent conversion rate", "Upskilling in Git, CI/CD, React, TypeScript, Cloud", "Zero career-gap stigma"),
                List.of("Prior experience in IT/Software/Engineering/Data", "Minimum career pause of 12 months", "Ready for 25-40 hrs/week"),
                List.of("Updated Resume / Career Gap Passport", "LinkedIn or portfolio", "Statement of intent"),
                List.of("Browse matching returnships on Career Bridge", "Submit Career Gap Passport", "Participate in supportive technical chat", "Start paid cohort"),
                "https://www.stemreturners.com",
                "+44 2382 026210",
                List.of("Remote", "Returnship", "Tech Jobs", "Global", "Coaching")
        ));
        return list;
    }

    private static Map<String, Object> scheme(
            String id, String name, String shortName, String ministry,
            String category, String level, String benefitAmount, String benefitType,
            String targetAudience, String breakDurationAllowed, String ageCriteria,
            String description, List<String> keyBenefits, List<String> eligibilityCriteria,
            List<String> requiredDocuments, List<String> applicationSteps,
            String officialUrl, String helplinePhone, List<String> tags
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
        m.put("helplinePhone", helplinePhone);
        m.put("tags", tags);
        return m;
    }
}

