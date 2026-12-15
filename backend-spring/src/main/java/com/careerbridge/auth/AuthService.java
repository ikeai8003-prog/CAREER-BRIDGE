package com.careerbridge.auth;

import com.careerbridge.admin.AuditService;
import com.careerbridge.common.ResponseMapper;
import com.careerbridge.companies.Company;
import com.careerbridge.companies.CompanyRepository;
import com.careerbridge.config.ApiException;
import com.careerbridge.healthcare.HealthcareFacility;
import com.careerbridge.healthcare.HealthcareFacilityRepository;
import com.careerbridge.healthcare.HospitalStaff;
import com.careerbridge.healthcare.HospitalStaffRepository;
import com.careerbridge.notifications.NotificationService;
import com.careerbridge.profiles.Profile;
import com.careerbridge.profiles.ProfileRepository;
import com.careerbridge.security.AuthenticatedUser;
import com.careerbridge.security.JwtService;
import com.careerbridge.security.SecurityUtils;
import com.careerbridge.users.User;
import com.careerbridge.users.UserRepository;
import io.jsonwebtoken.Claims;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.Map;
import java.util.Set;

@Service
public class AuthService {

    private static final Set<String> VALID_ROLES = Set.of("RETURNER", "EMPLOYER");
    private static final Set<String> VALID_SITUATIONS = Set.of(
            "PREGNANT",
            "CURRENTLY_PREGNANT",
            "MATERNITY_LEAVE",
            "NEW_MOTHER",
            "RECENTLY_BECAME_A_MOTHER",
            "CAREGIVER_FAMILY",
            "CAREGIVER_BREAK",
            "CAREER_BREAK_RETURN",
            "CAREER_BREAK",
            "PLANNING_RETURN",
            "RETURN_TO_WORK",
            "CURRENTLY_WORKING",
            "OTHER",
            "EMPLOYER"
    );

    private static final Map<String, String> DEMO_EMAILS = Map.ofEntries(
            Map.entry("pregnant", "ananya.rao@example.com"),
            Map.entry("currently_pregnant", "ananya.rao@example.com"),
            Map.entry("maternity_leave", "meera.patel@example.com"),
            Map.entry("maternity_return", "ritu.return@example.com"),
            Map.entry("new_mother", "ritu.return@example.com"),
            Map.entry("recently_became_a_mother", "ritu.return@example.com"),
            Map.entry("childcare_family", "sunita.varma@example.com"),
            Map.entry("caregiver_family", "sunita.varma@example.com"),
            Map.entry("taking_care_of_children_family", "sunita.varma@example.com"),
            Map.entry("career_break", "priya.sharma@example.com"),
            Map.entry("career_break_return", "priya.sharma@example.com"),
            Map.entry("placed_returner", "priya.sharma@example.com"),
            Map.entry("returner", "priya.sharma@example.com"),
            Map.entry("planning_return", "kavita.nair@example.com"),
            Map.entry("return_to_work", "kavita.nair@example.com"),
            Map.entry("planning_to_return_to_work", "kavita.nair@example.com"),
            Map.entry("currently_working", "deepa.menon@example.com"),
            Map.entry("other", "tara.joseph@example.com"),
            Map.entry("employer", "recruiter.sarah@innovatetech.com"),
            Map.entry("recruiter", "recruiter.sarah@innovatetech.com"),
            Map.entry("admin", "admin.elena@careerbridge.org"),
            Map.entry("hospital", "hospital.care@careerbridge.org")
    );

    private final UserRepository userRepository;
    private final ProfileRepository profileRepository;
    private final CompanyRepository companyRepository;
    private final HealthcareFacilityRepository facilityRepository;
    private final HospitalStaffRepository hospitalStaffRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;
    private final NotificationService notificationService;
    private final AuditService auditService;

    public AuthService(
            UserRepository userRepository,
            ProfileRepository profileRepository,
            CompanyRepository companyRepository,
            HealthcareFacilityRepository facilityRepository,
            HospitalStaffRepository hospitalStaffRepository,
            PasswordEncoder passwordEncoder,
            JwtService jwtService,
            NotificationService notificationService,
            AuditService auditService
    ) {
        this.userRepository = userRepository;
        this.profileRepository = profileRepository;
        this.companyRepository = companyRepository;
        this.facilityRepository = facilityRepository;
        this.hospitalStaffRepository = hospitalStaffRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
        this.notificationService = notificationService;
        this.auditService = auditService;
    }

    @Transactional
    public Map<String, Object> register(AuthDtos.RegisterRequest req) {
        String email = req.getEmail().trim().toLowerCase();
        String role = req.getRole() == null ? "RETURNER" : req.getRole().trim().toUpperCase();
        if (!VALID_ROLES.contains(role)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Role must be RETURNER or EMPLOYER.");
        }

        String lifeSituation = req.getLifeSituation() == null || req.getLifeSituation().isBlank()
                ? ("EMPLOYER".equals(role) ? "EMPLOYER" : "CAREER_BREAK_RETURN")
                : req.getLifeSituation().trim().toUpperCase();
        if (!VALID_SITUATIONS.contains(lifeSituation)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Invalid life situation category.");
        }

        validateRegistrationRequirements(req, role, lifeSituation);
        ValidationUtils.validateStrongPassword(req.getPassword());
        if (req.getConfirmPassword() != null && !req.getConfirmPassword().isBlank()
                && !req.getPassword().equals(req.getConfirmPassword())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Password and confirm password do not match.");
        }

        if (userRepository.findByEmailIgnoreCase(email).isPresent()) {
            throw new ApiException(HttpStatus.CONFLICT, "An account with this email already exists.");
        }

        boolean hasPhoneInput = (req.getPhone() != null && !req.getPhone().isBlank())
                || (req.getPhoneNationalNumber() != null && !req.getPhoneNationalNumber().isBlank());
        ValidationUtils.ValidatedPhone validatedPhone = null;
        if (hasPhoneInput) {
            validatedPhone = ValidationUtils.parseAndValidatePhone(
                    req.getPhone(),
                    req.getCountryIso(),
                    req.getPhoneCountryCode(),
                    req.getPhoneNationalNumber()
            );
            if (userRepository.findByPhone(validatedPhone.e164()).isPresent()) {
                throw new ApiException(HttpStatus.CONFLICT, "An account with this mobile number already exists.");
            }
        }

        User user = new User();
        user.setEmail(email);
        if (validatedPhone != null) {
            user.setPhone(validatedPhone.e164());
            user.setPhoneCountryCode(validatedPhone.countryCallingCode());
            user.setPhoneNationalNumber(validatedPhone.nationalNumber());
        }
        user.setPassword(passwordEncoder.encode(req.getPassword()));
        user.setRole(role);
        user.setStatus("ACTIVE");
        userRepository.save(user);

        Profile profile = new Profile();
        profile.setUserId(user.getId());
        profile.setFullName(req.getFullName().trim());
        if (validatedPhone != null) {
            profile.setPhone(validatedPhone.e164());
            profile.setPhoneCountryCode(validatedPhone.countryCallingCode());
            profile.setPhoneNationalNumber(validatedPhone.nationalNumber());
        }
        profile.setPreferredLocation(ResponseMapper.nonBlankOrNull(req.getPreferredLocation()));
        profile.setLocationCountry(ResponseMapper.nonBlankOrNull(req.getLocationCountry()));
        profile.setLocationState(ResponseMapper.nonBlankOrNull(req.getLocationState()));
        profile.setLocationCity(ResponseMapper.nonBlankOrNull(req.getLocationCity()));
        if (ResponseMapper.nonBlankOrNull(req.getEducation()) != null) {
            profile.setEducation(req.getEducation().trim());
        }
        profile.setLifeSituation(lifeSituation);
        profile.setHeadline(buildInitialHeadline(req, role, lifeSituation));
        profile.setTargetRole(ResponseMapper.nonBlankOrNull(req.getTargetRole()));
        profile.setPreviousRole(ResponseMapper.nonBlankOrNull(req.getPreviousRole()));
        profile.setPreviousCompany(ResponseMapper.nonBlankOrNull(req.getPreviousCompany()));
        profile.setPreviousCTC(ResponseMapper.nonBlankOrNull(req.getPreviousCTC()));
        profile.setPreviousIndustry(ResponseMapper.nonBlankOrNull(req.getPreviousIndustry()));
        profile.setPreviousEmploymentDetails(ResponseMapper.nonBlankOrNull(req.getPreviousEmploymentDetails()));
        profile.setYearsExperience(req.getYearsExperience() == null ? 0 : Math.max(0, req.getYearsExperience()));
        profile.setBreakDuration(ResponseMapper.nonBlankOrNull(req.getBreakDuration()));
        profile.setBreakReason(ResponseMapper.nonBlankOrNull(req.getBreakReason()));
        profile.setBreakReasonOther(ResponseMapper.nonBlankOrNull(req.getBreakReasonOther()));
        profile.setPregnancyStage(ResponseMapper.nonBlankOrNull(req.getPregnancyStage()));
        profile.setExpectedDeliveryDate(ResponseMapper.nonBlankOrNull(req.getExpectedDeliveryDate()));
        profile.setHealthcareSupportPreferences(ResponseMapper.nonBlankOrNull(req.getHealthcareSupportPreferences()));
        profile.setPostpartumSupportPreferences(ResponseMapper.nonBlankOrNull(req.getPostpartumSupportPreferences()));
        profile.setAdditionalSupportRequirements(ResponseMapper.nonBlankOrNull(req.getAdditionalSupportRequirements()));
        profile.setLeaveStartDate(ResponseMapper.nonBlankOrNull(req.getLeaveStartDate()));
        profile.setExpectedReturnDate(ResponseMapper.nonBlankOrNull(req.getExpectedReturnDate()));
        profile.setChildcarePreference(ResponseMapper.nonBlankOrNull(req.getChildcarePreference()));
        profile.setPreferredHospitalId(ResponseMapper.nonBlankOrNull(req.getPreferredHospitalId()));
        profile.setPreferredHospitalName(ResponseMapper.nonBlankOrNull(req.getPreferredHospitalName()));
        if (req.getEmergencyContactName() != null || req.getEmergencyContactPhone() != null) {
            String ecInfo = "EMERGENCY_CONTACT: " + (req.getEmergencyContactName() != null ? req.getEmergencyContactName() : "Primary Contact")
                    + " (" + (req.getEmergencyContactRelation() != null ? req.getEmergencyContactRelation() : "Contact") + ") "
                    + (req.getEmergencyContactPhone() != null ? req.getEmergencyContactPhone() : "");
            String existingReqs = profile.getAdditionalSupportRequirements();
            profile.setAdditionalSupportRequirements(existingReqs != null ? existingReqs + " | " + ecInfo : ecInfo);
        }
        profile.setSkills(req.getSkills() == null || req.getSkills().isBlank() ? "Communication, Problem Solving" : req.getSkills().trim());
        profile.setConsentAccepted(req.getConsentAccepted() == null || req.getConsentAccepted());
        profile.setConsentDate(Instant.now());
        profile.setReadinessScore("EMPLOYER".equals(role) ? 100 : 60);
        profileRepository.save(profile);

        if ("EMPLOYER".equals(role)) {
            Company company = new Company();
            company.setOwnerUserId(user.getId());
            company.setName(req.getCompanyName() != null && !req.getCompanyName().isBlank()
                    ? req.getCompanyName().trim()
                    : req.getFullName().trim() + " Organization");
            company.setIndustry(ResponseMapper.nonBlankOrNull(req.getPreviousIndustry()));
            company.setVerificationStatus("PENDING");
            companyRepository.save(company);
        }

        notificationService.notifyUser(
                user.getId(),
                "Welcome to CareerBridge",
                "EMPLOYER".equals(role)
                        ? "Your employer portal is ready. Submit jobs for returners and explore anonymized Career Gap Passports."
                        : "Your Career Gap Passport is ready. Explore curated returnships, healthcare tools, and learning tracks tailored to your journey.",
                "SYSTEM"
        );
        auditService.log(user.getId(), "USER_REGISTERED", "User registered with role " + role + " and category " + lifeSituation);

        String token = jwtService.generateToken(user.getId(), user.getEmail(), user.getRole(), user.getStatus());
        return Map.of(
                "message", "Registration successful",
                "token", token,
                "user", ResponseMapper.userWithProfile(user, profile)
        );
    }

    public Map<String, Object> login(AuthDtos.LoginRequest req) {
        String rawInput = req.getEmail().trim();
        String email = rawInput.toLowerCase();
        User user = userRepository.findByEmailIgnoreCase(email).orElse(null);
        if (user == null) {
            String normalizedPhone = OtpAuthService.normalizePhone(rawInput);
            if (OtpAuthService.isValidPhone(normalizedPhone)) {
                user = userRepository.findByPhone(normalizedPhone).orElse(null);
                if (user == null) {
                    for (Profile p : profileRepository.findByPhoneIsNotNull()) {
                        if (normalizedPhone.equals(OtpAuthService.normalizePhone(p.getPhone()))) {
                            user = userRepository.findById(p.getUserId()).orElse(null);
                            break;
                        }
                    }
                }
            }
        }
        if (user == null) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "Invalid credentials or account not found.");
        }

        // Verify password credentials first
        if (!passwordEncoder.matches(req.getPassword(), user.getPassword())) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "Invalid email or password.");
        }

        ensureAccountActive(user);

        // Check Recruiter / Employer Verification Status
        if ("EMPLOYER".equalsIgnoreCase(user.getRole())) {
            Company company = companyRepository.findByOwnerUserId(user.getId()).orElse(null);
            String compStatus = company != null && company.getVerificationStatus() != null
                    ? company.getVerificationStatus().trim().toUpperCase()
                    : null;
            String userStatus = user.getStatus() != null ? user.getStatus().trim().toUpperCase() : null;

            if ("REJECTED".equals(userStatus) || "REJECTED".equals(compStatus)) {
                String remarks = company != null ? company.getVerificationRemarks() : null;
                String reasonMsg = (remarks != null && !remarks.isBlank()) ? " Reason: " + remarks.trim() : "";
                auditService.log(user.getId(), "RECRUITER_LOGIN_BLOCKED", "Blocked login attempt for rejected recruiter " + user.getEmail());
                throw new ApiException(
                        HttpStatus.FORBIDDEN,
                        "Your recruiter registration has been rejected by the CareerBridge administration team. You cannot access your recruiter account. Please contact the administrator for further clarification." + reasonMsg,
                        Map.of(
                                "code", "RECRUITER_REJECTED",
                                "verificationStatus", "REJECTED",
                                "rejectionReason", remarks != null ? remarks : "",
                                "rejectionTimestamp", (company != null && company.getVerifiedAt() != null) ? company.getVerifiedAt().toString() : ""
                        )
                );
            }

            if ("SUSPENDED".equals(userStatus) || "SUSPENDED".equals(compStatus)) {
                String remarks = company != null ? company.getVerificationRemarks() : null;
                auditService.log(user.getId(), "RECRUITER_LOGIN_BLOCKED", "Blocked login attempt for suspended recruiter " + user.getEmail());
                throw new ApiException(
                        HttpStatus.FORBIDDEN,
                        "Your recruiter account has been suspended by administration. Access denied.",
                        Map.of(
                                "code", "RECRUITER_SUSPENDED",
                                "verificationStatus", "SUSPENDED",
                                "remarks", remarks != null ? remarks : ""
                        )
                );
            }

            if ("PENDING".equals(userStatus) || "PENDING".equals(compStatus)) {
                auditService.log(user.getId(), "RECRUITER_LOGIN_PENDING", "Pending recruiter " + user.getEmail() + " attempted login.");
                throw new ApiException(
                        HttpStatus.FORBIDDEN,
                        "Your recruiter registration is currently pending verification by the administration team. You cannot access recruiter features until your account is approved.",
                        Map.of(
                                "code", "RECRUITER_PENDING",
                                "verificationStatus", "PENDING"
                        )
                );
            }
        }

        Profile profile = profileRepository.findByUserId(user.getId()).orElse(null);
        String token = jwtService.generateToken(user.getId(), user.getEmail(), user.getRole(), user.getStatus());
        return Map.of(
                "token", token,
                "user", ResponseMapper.userWithProfile(user, profile)
        );
    }

    public Map<String, Object> refreshToken(String token) {
        if (token == null || token.isBlank()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Refresh token is required.");
        }
        Claims claims;
        try {
            claims = jwtService.parseClaims(token);
        } catch (Exception ex) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "Invalid or expired token.");
        }
        String userId = claims.get("id", String.class);
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED, "User account not found."));

        ensureAccountActive(user);

        if ("EMPLOYER".equalsIgnoreCase(user.getRole())) {
            Company company = companyRepository.findByOwnerUserId(user.getId()).orElse(null);
            String compStatus = company != null ? company.getVerificationStatus() : null;
            if ("REJECTED".equalsIgnoreCase(user.getStatus()) || "REJECTED".equalsIgnoreCase(compStatus)) {
                String remarks = company != null ? company.getVerificationRemarks() : null;
                throw new ApiException(
                        HttpStatus.FORBIDDEN,
                        "Your recruiter registration has been rejected by the CareerBridge administration team. You cannot access your recruiter account. Please contact the administrator for further clarification.",
                        Map.of(
                                "code", "RECRUITER_REJECTED",
                                "verificationStatus", "REJECTED",
                                "rejectionReason", remarks != null ? remarks : ""
                        )
                );
            }
            if ("SUSPENDED".equalsIgnoreCase(user.getStatus()) || "SUSPENDED".equalsIgnoreCase(compStatus)) {
                throw new ApiException(HttpStatus.FORBIDDEN, "Your recruiter account has been suspended by administration. Access denied.");
            }
        }

        Profile profile = profileRepository.findByUserId(user.getId()).orElse(null);
        String newToken = jwtService.generateToken(user.getId(), user.getEmail(), user.getRole(), user.getStatus());
        return Map.of(
                "token", newToken,
                "user", ResponseMapper.userWithProfile(user, profile)
        );
    }

    public Map<String, Object> adminLogin(AuthDtos.LoginRequest req) {
        String input = req.getEmail().trim().toLowerCase();
        User admin;
        if ("admin".equals(input) || "administrator".equals(input) || "elena".equals(input)) {
            admin = userRepository.findFirstByRoleOrderByCreatedAtAsc("ADMIN")
                    .orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED, "Invalid administrator credentials."));
        } else {
            admin = userRepository.findByEmailIgnoreCase(input)
                    .orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED, "Invalid administrator credentials."));
        }

        if (!"ADMIN".equalsIgnoreCase(admin.getRole())) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Access Denied: This portal is strictly restricted to Platform Administrators.");
        }
        if ("SUSPENDED".equalsIgnoreCase(admin.getStatus()) || "DEACTIVATED".equalsIgnoreCase(admin.getStatus())) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Administrator account is suspended or deactivated.");
        }
        if (!passwordEncoder.matches(req.getPassword(), admin.getPassword())) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "Invalid administrator credentials.");
        }

        Profile profile = profileRepository.findByUserId(admin.getId()).orElse(null);
        auditService.log(admin.getId(), "ADMIN_LOGIN", "Platform administrator logged into Command Center.");

        String token = jwtService.generateToken(admin.getId(), admin.getEmail(), admin.getRole(), admin.getStatus());
        return Map.of(
                "message", "Platform Administrator authenticated.",
                "token", token,
                "user", ResponseMapper.userWithProfile(admin, profile)
        );
    }

    @Transactional
    public Map<String, Object> demoLogin(AuthDtos.DemoLoginRequest req) {
        String rawRole = req.getRole() != null && !req.getRole().isBlank() ? req.getRole().trim().toUpperCase() : null;
        String rawJourney = req.getJourney() != null && !req.getJourney().isBlank() ? req.getJourney().trim().toUpperCase() : null;

        String key = null;
        if (req.getEmail() != null && !req.getEmail().isBlank()) {
            key = DEMO_EMAILS.entrySet().stream()
                    .filter(e -> e.getValue().equalsIgnoreCase(req.getEmail().trim()))
                    .map(Map.Entry::getKey)
                    .findFirst()
                    .orElse(null);
        }
        if (key == null && rawRole != null) {
            if ("RETURNER".equalsIgnoreCase(rawRole) && rawJourney != null && DEMO_EMAILS.containsKey(rawJourney.toLowerCase())) {
                key = rawJourney.toLowerCase();
            } else if ("HOSPITAL_ADMIN".equalsIgnoreCase(rawRole) || "HOSPITAL".equalsIgnoreCase(rawRole)) {
                key = "hospital";
            } else if ("ADMIN".equalsIgnoreCase(rawRole)) {
                key = "admin";
            } else if ("EMPLOYER".equalsIgnoreCase(rawRole)) {
                key = "employer";
            } else if (DEMO_EMAILS.containsKey(rawRole.toLowerCase())) {
                key = rawRole.toLowerCase();
            } else {
                key = "returner";
            }
        }
        if (key == null) {
            key = req.getRoleKey() != null ? req.getRoleKey() : req.getPersona();
        }
        if (key == null || key.isBlank()) {
            key = "returner";
        }
        String normalizedKey = key.trim().toLowerCase();
        if (!DEMO_EMAILS.containsKey(normalizedKey)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Invalid demo role requested.");
        }

        String email = DEMO_EMAILS.get(normalizedKey);
        User user = userRepository.findByEmailIgnoreCase(email).orElse(null);
        if (user == null) {
            user = createFallbackDemoUser(normalizedKey, email);
        }
        ensureAccountActive(user);
        if ("hospital".equals(normalizedKey)) {
            ensureIsolatedDemoHospitalEnvironment(user);
        } else if ("employer".equals(normalizedKey)) {
            companyRepository.findByOwnerUserId(user.getId()).ifPresent(c -> {
                if (!"VERIFIED".equalsIgnoreCase(c.getVerificationStatus()) && !"APPROVED".equalsIgnoreCase(c.getVerificationStatus())) {
                    c.setVerificationStatus("VERIFIED");
                    companyRepository.save(c);
                }
            });
            if (!"ACTIVE".equalsIgnoreCase(user.getStatus())) {
                user.setStatus("ACTIVE");
                userRepository.save(user);
            }
        }

        Profile profile = profileRepository.findByUserId(user.getId()).orElse(null);
        String token = jwtService.generateToken(user.getId(), user.getEmail(), user.getRole(), user.getStatus());
        return Map.of(
                "message", "Demo authentication successful",
                "token", token,
                "user", ResponseMapper.userWithProfile(user, profile)
        );
    }

    private User createFallbackDemoUser(String normalizedKey, String email) {
        String role = "employer".equals(normalizedKey) ? "EMPLOYER"
                : ("admin".equals(normalizedKey) ? "ADMIN"
                : ("hospital".equals(normalizedKey) ? "HOSPITAL_ADMIN" : "RETURNER"));
        User user = new User();
        user.setEmail(email);
        user.setPassword(passwordEncoder.encode("Password123!"));
        user.setRole(role);
        user.setStatus("ACTIVE");
        user = userRepository.save(user);

        Profile profile = new Profile();
        profile.setUserId(user.getId());
        profile.setFullName(switch (normalizedKey) {
            case "pregnant", "currently_pregnant" -> "Ananya Rao";
            case "maternity_leave" -> "Meera Patel";
            case "maternity_return", "new_mother", "recently_became_a_mother" -> "Ritu Sen";
            case "childcare_family", "caregiver_family", "taking_care_of_children_family" -> "Sunita Varma";
            case "planning_return", "return_to_work", "planning_to_return_to_work" -> "Kavita Nair";
            case "currently_working" -> "Deepa Menon";
            case "other" -> "Tara Joseph";
            case "employer", "recruiter" -> "Sarah Jenkins";
            case "admin" -> "Elena Rostova";
            case "hospital" -> "Dr. Kavya Nair";
            default -> "Priya Sharma";
        });
        profile.setLifeSituation(switch (normalizedKey) {
            case "pregnant", "currently_pregnant" -> "PREGNANT";
            case "maternity_leave" -> "MATERNITY_LEAVE";
            case "maternity_return", "new_mother", "recently_became_a_mother" -> "NEW_MOTHER";
            case "childcare_family", "caregiver_family", "taking_care_of_children_family" -> "CAREGIVER_FAMILY";
            case "planning_return", "return_to_work", "planning_to_return_to_work" -> "PLANNING_RETURN";
            case "currently_working" -> "CURRENTLY_WORKING";
            case "other" -> "OTHER";
            case "employer", "recruiter" -> "EMPLOYER";
            case "hospital" -> "HOSPITAL";
            default -> "CAREER_BREAK_RETURN";
        });
        profile.setAdditionalSupportRequirements(switch (normalizedKey) {
            case "pregnant", "currently_pregnant" -> "[\"HEALTHCARE_WELLNESS\",\"PREGNANCY_MATERNITY\",\"GOV_SCHEMES_BENEFITS\"]";
            case "maternity_leave" -> "[\"PREGNANCY_MATERNITY\",\"CHILDCARE_SUPPORT\",\"GOV_SCHEMES_BENEFITS\"]";
            case "maternity_return", "new_mother", "recently_became_a_mother" -> "[\"CHILDCARE_SUPPORT\",\"MENTAL_HEALTH\",\"HEALTHCARE_WELLNESS\"]";
            case "childcare_family", "caregiver_family", "taking_care_of_children_family" -> "[\"CHILDCARE_SUPPORT\",\"CAREER_GUIDANCE\",\"MENTORSHIP_COMMUNITY\"]";
            case "planning_return", "return_to_work", "planning_to_return_to_work" -> "[\"INTERVIEW_PREP\",\"JOBS_RETURNSHIPS\",\"SKILL_DEVELOPMENT\"]";
            case "currently_working" -> "[\"CAREER_GUIDANCE\",\"SKILL_DEVELOPMENT\",\"MENTORSHIP_COMMUNITY\"]";
            case "other" -> "[\"GOV_SCHEMES_BENEFITS\",\"HEALTHCARE_WELLNESS\",\"MENTORSHIP_COMMUNITY\"]";
            default -> "[\"CAREER_GUIDANCE\",\"SKILL_DEVELOPMENT\",\"INTERVIEW_PREP\",\"JOBS_RETURNSHIPS\",\"MENTORSHIP_COMMUNITY\"]";
        });
        profile.setTargetRole("RETURNER".equals(role) ? "Full Stack Developer" : ("HOSPITAL_ADMIN".equals(role) ? "Hospital Administrator" : "Technical Recruiter"));
        profile.setSkills("EMPLOYER".equals(role) ? "Talent Acquisition" : ("HOSPITAL_ADMIN".equals(role) ? "Maternal Healthcare, Clinical Operations" : "React, TypeScript, Spring Boot, SQL"));
        profile.setConsentAccepted(true);
        profile.setReadinessScore("RETURNER".equals(role) ? 75 : 100);
        profileRepository.save(profile);

        if ("HOSPITAL_ADMIN".equals(role)) {
            HealthcareFacility facility = new HealthcareFacility();
            facility.setOwnerUserId(user.getId());
            facility.setName("Cloudnine Care Maternity Center");
            facility.setFacilityType("HOSPITAL");
            facility.setCity("Bengaluru");
            facility.setLocation("Jayanagar, Bengaluru");
            facility.setSpecialties("Obstetrics, Gynecology, High-Risk Pregnancy, NICU, Lactation");
            facility.setPhone("+91 80 4020 2222");
            facility.setEmergencyPhone("108");
            facility.setEmail(email);
            facility.setRegistrationNumber("KA-BLR-MAT-2026-01");
            facility.setVerificationStatus("VERIFIED");
            facility.setIsVerified(true);
            facility.setIsActive(true);
            facility = facilityRepository.save(facility);

            HospitalStaff staff = new HospitalStaff();
            staff.setHospitalId(facility.getId());
            staff.setUserId(user.getId());
            staff.setStaffRole("HOSPITAL_ADMIN");
            staff.setFullName("Dr. Kavya Nair");
            staff.setDepartment("Maternal Care Administration");
            staff.setLicenseNumber("KA-BLR-MAT-2026-01");
            staff.setIsActive(true);
            hospitalStaffRepository.save(staff);
        }
        return user;
    }

    private void ensureIsolatedDemoHospitalEnvironment(User user) {
        HospitalStaff staff = hospitalStaffRepository.findFirstByUserIdAndIsActiveTrue(user.getId()).orElse(null);
        HealthcareFacility facility = null;
        if (staff != null) {
            facility = facilityRepository.findById(staff.getHospitalId()).orElse(null);
        }
        if (facility == null) {
            facility = facilityRepository.findByOwnerUserId(user.getId()).orElse(null);
        }

        if (facility == null) {
            facility = new HealthcareFacility();
            facility.setOwnerUserId(user.getId());
            facility.setName("CareerBridge Demo Maternity Simulation Facility");
            facility.setFacilityType("HOSPITAL");
            facility.setCity("Bengaluru");
            facility.setLocation("Simulation Medical Block, Cyber Park, Bengaluru");
            facility.setSpecialties("Simulation Obstetrics, Synthetic Antenatal Care, Training NICU");
            facility.setPhone("+91 80 5555 0199");
            facility.setEmergencyPhone("108");
            facility.setEmail(user.getEmail());
            facility.setRegistrationNumber("DEMO-SIM-BLR-2026-99");
            facility.setVerificationStatus("VERIFIED");
            facility.setIsVerified(true);
            facility.setIsActive(true);
            facility = facilityRepository.save(facility);
        }

        if (staff == null) {
            staff = new HospitalStaff();
            staff.setHospitalId(facility.getId());
            staff.setUserId(user.getId());
            staff.setStaffRole("HOSPITAL_ADMIN");
            staff.setFullName("Dr. Kavya Nair (Demo Simulation Lead)");
            staff.setDepartment("Synthetic Clinical Training & Testing");
            staff.setLicenseNumber("DEMO-MED-2026-SIM");
            staff.setIsActive(true);
            hospitalStaffRepository.save(staff);
        }
    }

    public Map<String, Object> me(String userId) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "User not found."));
        Profile profile = profileRepository.findByUserId(userId).orElse(null);
        return Map.of("user", ResponseMapper.userWithProfile(user, profile));
    }

    public Map<String, Object> forgotPassword(AuthDtos.ForgotPasswordRequest req) {
        String email = req.getEmail().trim().toLowerCase();
        var userOpt = userRepository.findByEmailIgnoreCase(email);
        if (userOpt.isEmpty()) {
            return Map.of("message", "If an account exists with this email, a password reset link has been prepared.");
        }
        User user = userOpt.get();
        String resetToken = jwtService.generateResetToken(user.getId(), user.getEmail());
        auditService.log(user.getId(), "PASSWORD_RESET_REQUESTED", "Password reset token issued.");
        return Map.of(
                "message", "If an account exists with this email, a password reset link has been prepared.",
                "resetToken", resetToken
        );
    }

    @Transactional
    public Map<String, Object> resetPassword(AuthDtos.ResetPasswordRequest req) {
        Claims claims;
        try {
            claims = jwtService.parseClaims(req.getToken());
        } catch (Exception e) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Invalid or expired reset token.");
        }
        if (!"password_reset".equals(claims.get("purpose", String.class))) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Invalid reset token.");
        }
        User user = userRepository.findById(claims.getSubject())
                .orElseThrow(() -> new ApiException(HttpStatus.BAD_REQUEST, "User account not found."));
        ValidationUtils.validateStrongPassword(req.getNewPassword());
        user.setPassword(passwordEncoder.encode(req.getNewPassword()));
        userRepository.save(user);
        auditService.log(user.getId(), "PASSWORD_RESET_COMPLETED", "Password updated via recovery token.");
        return Map.of("message", "Password updated successfully. You can now sign in.");
    }

    public Map<String, Object> changePassword(Map<String, String> body) {
        AuthenticatedUser current = SecurityUtils.requireCurrentUser();
        User user = userRepository.findById(current.getId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "User not found."));

        String currentPassword = body.get("currentPassword");
        String newPassword = body.get("newPassword");
        String confirmPassword = body.get("confirmPassword");

        ValidationUtils.validateStrongPassword(newPassword);

        if (confirmPassword != null && !confirmPassword.isBlank() && !newPassword.trim().equals(confirmPassword.trim())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "New password and confirmation do not match.");
        }

        if (currentPassword != null && !currentPassword.isBlank()) {
            if (!passwordEncoder.matches(currentPassword, user.getPassword())) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "Current temporary password is incorrect.");
            }
        }

        user.setPassword(passwordEncoder.encode(newPassword.trim()));
        user.setMustChangePassword(false);
        userRepository.save(user);

        auditService.log(user.getId(), "PASSWORD_CHANGED", "User updated password.");
        Profile profile = profileRepository.findByUserId(user.getId()).orElse(null);
        return Map.of(
                "message", "Password changed successfully.",
                "user", ResponseMapper.userWithProfile(user, profile)
        );
    }

    private void validateRegistrationRequirements(AuthDtos.RegisterRequest req, String role, String lifeSituation) {
        if (!"RETURNER".equals(role)) return;

        if ("PREGNANT".equals(lifeSituation)) {
            if (isBlank(req.getPregnancyStage()) || isBlank(req.getExpectedDeliveryDate())) {
                throw new ApiException(HttpStatus.BAD_REQUEST,
                        "Pregnancy stage/trimester and expected delivery date are required for Pregnancy & Maternity Care registrations.");
            }
        } else if ("MATERNITY_LEAVE".equals(lifeSituation)) {
            if (isBlank(req.getLeaveStartDate())) {
                throw new ApiException(HttpStatus.BAD_REQUEST,
                        "Maternity leave start date is required for Maternity Leave registrations.");
            }
        } else if ("CAREER_BREAK_RETURN".equals(lifeSituation)) {
            if (isBlank(req.getPreviousRole()) || isBlank(req.getBreakDuration()) || isBlank(req.getBreakReason())) {
                throw new ApiException(HttpStatus.BAD_REQUEST,
                        "Previous role, career break duration, and break reason are required for Career Break Returners.");
            }
            if ("OTHER".equals(req.getBreakReason()) && isBlank(req.getBreakReasonOther())) {
                throw new ApiException(HttpStatus.BAD_REQUEST,
                        "Please describe your specific break reason when selecting Other.");
            }
        }
    }

    private String buildInitialHeadline(AuthDtos.RegisterRequest req, String role, String lifeSituation) {
        if ("EMPLOYER".equals(role)) {
            return !isBlank(req.getCompanyName()) ? "Hiring Partner @ " + req.getCompanyName().trim() : "Employer Partner";
        }
        if ("PREGNANT".equals(lifeSituation)) {
            return "Maternal Wellness & Flexible Career Planner";
        }
        if ("MATERNITY_LEAVE".equals(lifeSituation)) {
            return !isBlank(req.getPreviousRole())
                    ? req.getPreviousRole().trim() + " on Maternity Leave"
                    : "Mother Preparing for Workplace Return";
        }
        return !isBlank(req.getTargetRole())
                ? "Aspiring " + req.getTargetRole().trim()
                : (!isBlank(req.getPreviousRole()) ? "Returning " + req.getPreviousRole().trim() : "Returning Professional");
    }

    private void ensureAccountActive(User user) {
        if ("DELETED".equalsIgnoreCase(user.getStatus())) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "Invalid email or password.");
        }
        if ("SUSPENDED".equalsIgnoreCase(user.getStatus()) || "DEACTIVATED".equalsIgnoreCase(user.getStatus())) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Your account is currently " + user.getStatus().toLowerCase() + ". Contact support.");
        }
    }

    private boolean isBlank(String val) {
        return val == null || val.trim().isEmpty();
    }
}
