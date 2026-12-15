package com.careerbridge.auth;

import com.careerbridge.admin.AuditService;
import com.careerbridge.common.ResponseMapper;
import com.careerbridge.config.ApiException;
import com.careerbridge.config.AppProperties;
import com.careerbridge.notifications.NotificationService;
import com.careerbridge.profiles.Profile;
import com.careerbridge.profiles.ProfileRepository;
import com.careerbridge.security.JwtService;
import com.careerbridge.users.User;
import com.careerbridge.users.UserRepository;
import org.springframework.core.env.Environment;
import org.springframework.core.env.Profiles;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.security.SecureRandom;
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

@Service
public class OtpAuthService {

    private static final SecureRandom RANDOM = new SecureRandom();

    private final MobileOtpVerificationRepository otpRepository;
    private final UserRepository userRepository;
    private final ProfileRepository profileRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;
    private final SmsService smsService;
    private final AppProperties appProperties;
    private final NotificationService notificationService;
    private final AuditService auditService;
    private final Environment environment;

    public OtpAuthService(
            MobileOtpVerificationRepository otpRepository,
            UserRepository userRepository,
            ProfileRepository profileRepository,
            PasswordEncoder passwordEncoder,
            JwtService jwtService,
            SmsService smsService,
            AppProperties appProperties,
            NotificationService notificationService,
            AuditService auditService,
            Environment environment
    ) {
        this.otpRepository = otpRepository;
        this.userRepository = userRepository;
        this.profileRepository = profileRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
        this.smsService = smsService;
        this.appProperties = appProperties;
        this.notificationService = notificationService;
        this.auditService = auditService;
        this.environment = environment;
    }

    public static String normalizePhone(String rawPhone) {
        if (rawPhone == null) return "";
        String cleaned = rawPhone.replaceAll("[\\s\\-()]", "").trim();
        if (cleaned.startsWith("+")) {
            return "+" + cleaned.substring(1).replaceAll("[^0-9]", "");
        }
        String digits = cleaned.replaceAll("[^0-9]", "");
        if (digits.length() == 10) {
            return "+91" + digits;
        }
        if (digits.length() >= 11 && digits.length() <= 15) {
            return "+" + digits;
        }
        return "";
    }

    public static boolean isValidPhone(String normalizedPhone) {
        if (normalizedPhone == null || normalizedPhone.isBlank()) {
            return false;
        }
        try {
            ValidationUtils.parseAndValidatePhone(normalizedPhone, null, null, null);
            return true;
        } catch (ApiException ex) {
            return false;
        }
    }

    @Transactional
    public Map<String, Object> sendOtp(String rawPhone, String rawPurpose) {
        return sendOtp(rawPhone, rawPurpose, null, null, null);
    }

    @Transactional
    public Map<String, Object> sendOtp(
            String rawPhone,
            String rawPurpose,
            String countryIso,
            String callingCode,
            String nationalNumber
    ) {
        ValidationUtils.ValidatedPhone validated = ValidationUtils.parseAndValidatePhone(
                rawPhone, countryIso, callingCode, nationalNumber
        );
        String normalizedPhone = validated.e164();

        String purpose = rawPurpose == null ? "SIGNUP" : rawPurpose.trim().toUpperCase();
        if (!"SIGNUP".equals(purpose) && !"LOGIN".equals(purpose)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "OTP purpose must be SIGNUP or LOGIN.");
        }

        var existingUserOpt = findUserByPhone(normalizedPhone);
        if ("SIGNUP".equals(purpose) && existingUserOpt.isPresent()) {
            throw new ApiException(HttpStatus.CONFLICT, "An account with this mobile number already exists. Please sign in instead.");
        }
        if ("LOGIN".equals(purpose) && existingUserOpt.isEmpty()) {
            throw new ApiException(HttpStatus.NOT_FOUND, "No account found for this mobile number. Please create an account first.");
        }

        int cooldownSeconds = Math.max(0, appProperties.getOtp().getResendCooldownSeconds());
        if (cooldownSeconds > 0) {
            var latestOpt = otpRepository.findTopByPhoneAndPurposeOrderByCreatedAtDesc(normalizedPhone, purpose);
            if (latestOpt.isPresent()) {
                MobileOtpVerification latest = latestOpt.get();
                if (!Boolean.TRUE.equals(latest.getVerified()) && latest.getCreatedAt() != null) {
                    Instant retryAt = latest.getCreatedAt().plusSeconds(cooldownSeconds);
                    Instant now = Instant.now();
                    if (now.isBefore(retryAt)) {
                        long waitSeconds = Math.max(1L, (retryAt.toEpochMilli() - now.toEpochMilli() + 999L) / 1000L);
                        throw new ApiException(HttpStatus.TOO_MANY_REQUESTS,
                                "Please wait " + waitSeconds + " seconds before requesting a new OTP.");
                    }
                }
            }
        }

        // Invalidate prior OTP records for this phone & purpose before issuing a new OTP
        if ("LOGIN".equals(purpose)) {
            otpRepository.deleteByPhoneAndPurpose(normalizedPhone, purpose);
        } else {
            otpRepository.deleteByPhoneAndPurposeAndVerifiedFalse(normalizedPhone, purpose);
        }
        otpRepository.flush();

        String otpCode = generateSecureOtp(normalizedPhone);
        int ttlSeconds = Math.max(60, appProperties.getSms().getOtpExpirationSeconds());

        MobileOtpVerification record = new MobileOtpVerification();
        record.setPhone(normalizedPhone);
        record.setPurpose(purpose);
        record.setOtpHash(passwordEncoder.encode(otpCode));
        record.setExpiresAt(Instant.now().plusSeconds(ttlSeconds));
        record.setAttempts(0);
        record.setVerified(false);
        otpRepository.save(record);

        boolean isProd = environment.acceptsProfiles(Profiles.of("prod", "production"));
        String configuredMode = appProperties.getOtp().getMode() == null ? "SMS" : appProperties.getOtp().getMode().trim().toUpperCase();
        String effectiveMode = (!isProd && "DEMO".equals(configuredMode)) ? "DEMO" : "SMS";

        String provider = smsService.sendOtp(normalizedPhone, otpCode, purpose, effectiveMode);

        Map<String, Object> res = new LinkedHashMap<>();
        res.put("message", "DEMO".equals(effectiveMode)
                ? "Demo Mode: Use the OTP displayed below to verify your mobile number."
                : "OTP dispatched successfully to " + maskPhone(normalizedPhone) + ".");
        res.put("phone", normalizedPhone);
        res.put("maskedPhone", maskPhone(normalizedPhone));
        res.put("purpose", purpose);
        res.put("expiresInSeconds", ttlSeconds);
        res.put("resendCooldownSeconds", cooldownSeconds);
        res.put("provider", provider);
        res.put("otpMode", effectiveMode);
        if (!isProd && "DEMO".equals(effectiveMode)) {
            res.put("demoOtp", otpCode);
        }
        return res;
    }

    private String generateSecureOtp(String normalizedPhone) {
        String tail = normalizedPhone.length() >= 6
                ? normalizedPhone.substring(normalizedPhone.length() - 6)
                : "";
        for (int i = 0; i < 20; i++) {
            String candidate = String.format("%06d", RANDOM.nextInt(1_000_000));
            if (!"123456".equals(candidate) && !"000000".equals(candidate) && !candidate.equals(tail)) {
                return candidate;
            }
        }
        return String.format("%06d", RANDOM.nextInt(900_000) + 100_000);
    }

    @Transactional(noRollbackFor = ApiException.class)
    public Map<String, Object> verifyOtp(String rawPhone, String otpCode, String rawPurpose) {
        return verifyOtp(rawPhone, otpCode, rawPurpose, null, null, null);
    }

    @Transactional(noRollbackFor = ApiException.class)
    public Map<String, Object> verifyOtp(
            String rawPhone,
            String otpCode,
            String rawPurpose,
            String countryIso,
            String callingCode,
            String nationalNumber
    ) {
        ValidationUtils.ValidatedPhone validated = ValidationUtils.parseAndValidatePhone(
                rawPhone, countryIso, callingCode, nationalNumber
        );
        String normalizedPhone = validated.e164();
        if (otpCode == null || !otpCode.trim().matches("^[0-9]{6}$")) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Please enter the 6-digit OTP code.");
        }

        String purpose = rawPurpose == null ? "SIGNUP" : rawPurpose.trim().toUpperCase();
        MobileOtpVerification record = otpRepository
                .findTopByPhoneAndPurposeOrderByCreatedAtDesc(normalizedPhone, purpose)
                .orElseThrow(() -> new ApiException(HttpStatus.BAD_REQUEST, "No active OTP found for this mobile number. Please request a new OTP."));

        if (Boolean.TRUE.equals(record.getVerified())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "This OTP has already been verified. Please request a new OTP.");
        }

        if (record.getExpiresAt().isBefore(Instant.now())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "This OTP has expired. Please request a new code.");
        }

        int maxAttempts = Math.max(3, appProperties.getSms().getMaxAttempts());
        if (record.getAttempts() >= maxAttempts) {
            throw new ApiException(HttpStatus.TOO_MANY_REQUESTS, "Maximum OTP verification attempts exceeded. Please request a new OTP.");
        }

        if (!passwordEncoder.matches(otpCode.trim(), record.getOtpHash())) {
            record.setAttempts(record.getAttempts() + 1);
            otpRepository.save(record);
            int remaining = Math.max(0, maxAttempts - record.getAttempts());
            throw new ApiException(HttpStatus.BAD_REQUEST,
                    "Incorrect OTP code. " + (remaining > 0 ? remaining + " attempts remaining." : "Please request a new OTP."));
        }

        String verificationToken = UUID.randomUUID().toString();
        record.setVerified(true);
        record.setVerificationToken(verificationToken);
        otpRepository.save(record);

        if ("LOGIN".equals(purpose)) {
            User user = findUserByPhone(normalizedPhone)
                    .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Account not found for this mobile number."));
            if ("DELETED".equalsIgnoreCase(user.getStatus()) || "SUSPENDED".equalsIgnoreCase(user.getStatus()) || "DEACTIVATED".equalsIgnoreCase(user.getStatus())) {
                throw new ApiException(HttpStatus.FORBIDDEN, "Your account is currently " + user.getStatus().toLowerCase() + ". Contact support.");
            }
            Profile profile = profileRepository.findByUserId(user.getId()).orElse(null);
            String token = jwtService.generateToken(user.getId(), user.getEmail(), user.getRole(), user.getStatus());
            auditService.log(user.getId(), "USER_OTP_LOGIN", "User authenticated via mobile OTP.");

            Map<String, Object> loginRes = new LinkedHashMap<>();
            loginRes.put("message", "OTP verified. Sign in successful.");
            loginRes.put("verified", true);
            loginRes.put("token", token);
            loginRes.put("user", ResponseMapper.userWithProfile(user, profile));
            return loginRes;
        }

        Map<String, Object> signupRes = new LinkedHashMap<>();
        signupRes.put("message", "Mobile number verified successfully.");
        signupRes.put("verified", true);
        signupRes.put("phone", normalizedPhone);
        signupRes.put("otpVerificationToken", verificationToken);
        return signupRes;
    }

    @Transactional
    public Map<String, Object> registerWithVerifiedMobile(Map<String, Object> body) {
        String fullName = body.get("fullName") == null ? "" : body.get("fullName").toString().trim();
        if (fullName.length() < 2) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Full name must be at least 2 characters.");
        }

        String rawPhone = body.get("phone") == null ? "" : body.get("phone").toString().trim();
        String countryIso = body.get("countryIso") == null ? null : body.get("countryIso").toString().trim();
        String callingCode = body.get("phoneCountryCode") == null ? null : body.get("phoneCountryCode").toString().trim();
        String nationalNum = body.get("phoneNationalNumber") == null ? null : body.get("phoneNationalNumber").toString().trim();
        ValidationUtils.ValidatedPhone validatedPhone = ValidationUtils.parseAndValidatePhone(
                rawPhone, countryIso, callingCode, nationalNum
        );
        String normalizedPhone = validatedPhone.e164();

        String verificationToken = body.get("otpVerificationToken") == null ? "" : body.get("otpVerificationToken").toString().trim();
        if (verificationToken.isEmpty()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Mobile OTP verification is required before creating an account.");
        }

        MobileOtpVerification otpRecord = otpRepository
                .findByVerificationTokenAndPhoneAndPurpose(verificationToken, normalizedPhone, "SIGNUP")
                .orElseThrow(() -> new ApiException(HttpStatus.BAD_REQUEST, "Invalid or unverified mobile OTP session."));

        if (!Boolean.TRUE.equals(otpRecord.getVerified()) || otpRecord.getExpiresAt().isBefore(Instant.now())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Mobile OTP verification expired. Please verify your mobile number again.");
        }

        if (findUserByPhone(normalizedPhone).isPresent()) {
            throw new ApiException(HttpStatus.CONFLICT, "An account with this mobile number already exists.");
        }

        String email = body.get("email") == null ? null : body.get("email").toString().trim().toLowerCase();
        if (email != null && email.isBlank()) {
            email = null;
        }
        if (email != null) {
            if (!email.matches("^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$")) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "Please provide a valid email address.");
            }
            if (userRepository.findByEmailIgnoreCase(email).isPresent()) {
                throw new ApiException(HttpStatus.CONFLICT, "An account with this email address already exists.");
            }
        }

        String rawPassword = body.get("password") == null ? null : body.get("password").toString();
        String confirmPassword = body.get("confirmPassword") == null ? null : body.get("confirmPassword").toString();
        String encodedPassword;
        if (rawPassword != null && !rawPassword.isBlank()) {
            ValidationUtils.validateStrongPassword(rawPassword);
            if (confirmPassword != null && !confirmPassword.isBlank() && !rawPassword.equals(confirmPassword)) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "Password and confirm password do not match.");
            }
            encodedPassword = passwordEncoder.encode(rawPassword);
        } else {
            // Passwordless OTP signup (backward compatibility for OTP-only API callers)
            encodedPassword = passwordEncoder.encode(UUID.randomUUID().toString() + UUID.randomUUID());
        }

        User user = new User();
        user.setEmail(email);
        user.setPhone(normalizedPhone);
        user.setPhoneCountryCode(validatedPhone.countryCallingCode());
        user.setPhoneNationalNumber(validatedPhone.nationalNumber());
        user.setPhoneVerified(true);
        user.setPassword(encodedPassword);
        user.setRole("RETURNER");
        user.setStatus("ACTIVE");
        userRepository.save(user);

        Profile profile = new Profile();
        profile.setUserId(user.getId());
        profile.setFullName(fullName);
        profile.setPhone(normalizedPhone);
        profile.setPhoneCountryCode(validatedPhone.countryCallingCode());
        profile.setPhoneNationalNumber(validatedPhone.nationalNumber());
        profile.setLifeSituation("CAREER_BREAK_RETURN");
        profile.setOnboardingStatus("INCOMPLETE");
        profile.setOnboardingCompleted(false);
        profile.setPrivacyAccepted(false);
        profile.setTermsAccepted(false);
        profile.setConsentAccepted(false);
        profile.setReadinessScore(40);
        profileRepository.save(profile);

        // Consume OTP token so it cannot be reused
        otpRepository.delete(otpRecord);

        notificationService.notifyUser(
                user.getId(),
                "Welcome to CareerBridge",
                "Your account has been created. Complete your onboarding preferences to unlock your personalized dashboard.",
                "SYSTEM"
        );
        auditService.log(user.getId(), "USER_REGISTERED_OTP", "Account created after mobile OTP verification.");

        String token = jwtService.generateToken(user.getId(), user.getEmail(), user.getRole(), user.getStatus());

        Map<String, Object> res = new LinkedHashMap<>();
        res.put("message", "Account verified and created. Proceed to onboarding Step 2.");
        res.put("token", token);
        res.put("user", ResponseMapper.userWithProfile(user, profile));
        return res;
    }

    public Optional<User> findUserByPhone(String normalizedPhone) {
        if (!isValidPhone(normalizedPhone)) {
            return Optional.empty();
        }
        Optional<User> direct = userRepository.findByPhone(normalizedPhone);
        if (direct.isPresent()) {
            return direct;
        }
        // Fallback for accounts created before user.phone backfill (stored on profile.phone)
        for (Profile p : profileRepository.findByPhoneIsNotNull()) {
            if (normalizedPhone.equals(normalizePhone(p.getPhone()))) {
                Optional<User> matched = userRepository.findById(p.getUserId());
                if (matched.isPresent()) {
                    User u = matched.get();
                    if (u.getPhone() == null || u.getPhone().isBlank()) {
                        u.setPhone(normalizedPhone);
                        userRepository.save(u);
                    }
                    return Optional.of(u);
                }
            }
        }
        return Optional.empty();
    }

    private String maskPhone(String phone) {
        if (phone == null || phone.length() < 4) return "****";
        return phone.substring(0, Math.min(3, phone.length())) + "****" + phone.substring(phone.length() - 4);
    }
}
