package com.careerbridge.devtools;

import com.careerbridge.companies.Company;
import com.careerbridge.companies.CompanyRepository;
import com.careerbridge.dashboard.PersonalizedDashboardController;
import com.careerbridge.healthcare.HealthcareFacility;
import com.careerbridge.healthcare.HealthcareFacilityRepository;
import com.careerbridge.profiles.Profile;
import com.careerbridge.profiles.ProfileRepository;
import com.careerbridge.users.User;
import com.careerbridge.users.UserRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.List;

/**
 * DEVELOPMENT / TESTING ONLY: creates one real, fully onboarded login per dashboard so every screen can be tested
 * with normal email + password sign-in. Off unless careerbridge.dev-accounts.enabled=true (set only in a local .env).
 * Never overwrites or changes an existing account.
 */
@Component
@ConditionalOnProperty(name = "careerbridge.dev-accounts.enabled", havingValue = "true")
public class DevAccountsInitializer implements ApplicationRunner {
    private static final Logger log = LoggerFactory.getLogger(DevAccountsInitializer.class);
    private final UserRepository users;
    private final ProfileRepository profiles;
    private final CompanyRepository companies;
    private final HealthcareFacilityRepository facilities;
    private final PasswordEncoder encoder;
    private final PersonalizedDashboardController dashboard;
    private final String password;

    public DevAccountsInitializer(UserRepository users, ProfileRepository profiles, CompanyRepository companies,
                                  HealthcareFacilityRepository facilities, PasswordEncoder encoder,
                                  PersonalizedDashboardController dashboard,
                                  @Value("${careerbridge.dev-accounts.password:}") String password) {
        this.users = users;
        this.profiles = profiles;
        this.companies = companies;
        this.facilities = facilities;
        this.encoder = encoder;
        this.dashboard = dashboard;
        this.password = password;
    }

    private record Woman(String email, String name, String situation, List<String> needs) {}

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        if (password == null || password.length() < 10) {
            log.warn("Dev accounts not created: set careerbridge.dev-accounts.password (10+ characters).");
            return;
        }
        for (Woman w : List.of(
                new Woman("pregnant@careerbridge.test", "Asha Pregnant", "PREGNANT", List.of("PREGNANCY_MATERNITY", "HEALTHCARE_WELLNESS", "GOV_SCHEMES_BENEFITS")),
                new Woman("maternity@careerbridge.test", "Bhavna Maternity", "MATERNITY_LEAVE", List.of("CHILDCARE_SUPPORT", "GOV_SCHEMES_BENEFITS")),
                new Woman("newmother@careerbridge.test", "Charu NewMother", "NEW_MOTHER", List.of("HEALTHCARE_WELLNESS", "MENTAL_HEALTH")),
                new Woman("careerbreak@careerbridge.test", "Divya CareerBreak", "CAREER_BREAK_RETURN", List.of("CAREER_GUIDANCE", "SKILL_DEVELOPMENT")),
                new Woman("returning@careerbridge.test", "Esha Returning", "PLANNING_RETURN", List.of("JOBS_RETURNSHIPS", "INTERVIEW_PREP")),
                new Woman("working@careerbridge.test", "Farah Working", "CURRENTLY_WORKING", List.of("SKILL_DEVELOPMENT", "CHILDCARE_SUPPORT")),
                new Woman("shailaja@careerbridge.test", "Shailaja", "CAREER_BREAK_RETURN", List.of("CAREER_GUIDANCE", "SKILL_DEVELOPMENT", "JOBS_RETURNSHIPS", "INTERVIEW_PREP")),
                new Woman("varsha@careerbridge.test", "Varsha", "PREGNANT", List.of("PREGNANCY_MATERNITY", "HEALTHCARE_WELLNESS", "GOV_SCHEMES_BENEFITS")))) {
            User u = user(w.email(), "RETURNER");
            if (u == null) continue;
            Profile p = new Profile();
            p.setUserId(u.getId());
            p.setFullName(w.name());
            p.setLifeSituation(w.situation());
            p.setConsentAccepted(true);
            p.setConsentDate(Instant.now());
            p.setPrivacyAccepted(true);
            p.setTermsAccepted(true);
            p.setOnboardingStatus("COMPLETED");
            p.setOnboardingCompleted(true);
            if ("varsha@careerbridge.test".equals(w.email())) {
                p.setExpectedDeliveryDate(java.time.LocalDate.now().plusWeeks(16).toString());   // about week 24 today
            }
            profiles.save(p);
            dashboard.saveNormalizedSupportRequirements(u.getId(), w.needs());
            p.setAdditionalSupportRequirements("[\"" + String.join("\",\"", w.needs()) + "\"]");
            profiles.save(p);
        }
        User emp = user("employer@careerbridge.test", "EMPLOYER");
        if (emp != null) {
            profile(emp, "Gita Recruiter");
            Company c = new Company();
            c.setOwnerUserId(emp.getId());
            c.setName("Test Employer Pvt Ltd");
            c.setVerificationStatus("VERIFIED");
            companies.save(c);
        }
        User admin = user("admin@careerbridge.test", "ADMIN");
        if (admin != null) profile(admin, "Platform Admin");
        hospital("hospital@careerbridge.test", "Hospital Admin", "Test Maternity Hospital", "Pune", "Test Road, Pune", "+91 20 0000 0000", "TEST-HOSP-0001");
        hospital("reshma@careerbridge.test", "Reshma", "Sunrise Mother & Child Hospital", "Bengaluru", "Indiranagar, Bengaluru", "+91 80 0000 0001", "TEST-HOSP-0002");
    }

    private void hospital(String email, String adminName, String name, String city, String location, String phone, String regNo) {
        User hosp = user(email, "HOSPITAL_ADMIN");
        if (hosp == null) return;
        profile(hosp, adminName);
        HealthcareFacility f = new HealthcareFacility();
        f.setOwnerUserId(hosp.getId());
        f.setName(name);
        f.setFacilityType("HOSPITAL");
        f.setCity(city);
        f.setLocation(location);
        f.setEmail(email);
        f.setPhone(phone);
        f.setSpecialties("Obstetrics, Gynaecology");
        f.setRegistrationNumber(regNo);
        f.setVerificationStatus("VERIFIED");
        f.setIsVerified(true);
        f.setIsActive(true);
        facilities.save(f);
    }

    /** Creates the user, or returns null if it already exists (never touched). */
    private User user(String email, String role) {
        if (users.findByEmailIgnoreCase(email).isPresent()) return null;
        User u = new User();
        u.setEmail(email);
        u.setPassword(encoder.encode(password));
        u.setRole(role);
        u.setStatus("ACTIVE");
        log.info("Created dev account {} ({})", email, role);
        return users.save(u);
    }

    private void profile(User u, String name) {
        Profile p = new Profile();
        p.setUserId(u.getId());
        p.setFullName(name);
        p.setConsentAccepted(true);
        p.setOnboardingStatus("COMPLETED");
        p.setOnboardingCompleted(true);
        profiles.save(p);
    }
}
