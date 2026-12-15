package com.careerbridge.auth;

import com.careerbridge.config.ApiException;
import com.google.i18n.phonenumbers.NumberParseException;
import com.google.i18n.phonenumbers.PhoneNumberUtil;
import com.google.i18n.phonenumbers.Phonenumber;
import org.springframework.http.HttpStatus;

import java.util.Locale;
import java.util.regex.Pattern;

/**
 * Centralized backend validator for international phone numbers (libphonenumber + strict +91 rules)
 * and strong password enforcement across all registration and password-update flows.
 */
public final class ValidationUtils {

    private static final PhoneNumberUtil PHONE_UTIL = PhoneNumberUtil.getInstance();
    private static final Pattern INDIA_MOBILE_PATTERN = Pattern.compile("^[6-9][0-9]{9}$");
    private static final Pattern UPPERCASE_PATTERN = Pattern.compile(".*[A-Z].*");
    private static final Pattern LOWERCASE_PATTERN = Pattern.compile(".*[a-z].*");
    private static final Pattern DIGIT_PATTERN = Pattern.compile(".*[0-9].*");
    private static final Pattern SPECIAL_CHAR_PATTERN = Pattern.compile(".*[^A-Za-z0-9\\s].*");

    private ValidationUtils() {
    }

    public record ValidatedPhone(
            String e164,
            String countryCallingCode,
            String nationalNumber,
            String regionCode
    ) {}

    public static ValidatedPhone parseAndValidatePhone(
            String rawPhone,
            String rawRegionIso,
            String rawCallingCode,
            String rawNationalNumber
    ) {
        String regionIso = rawRegionIso != null && !rawRegionIso.isBlank()
                ? rawRegionIso.trim().toUpperCase(Locale.ROOT)
                : null;
        String callingCodeClean = rawCallingCode == null ? "" : rawCallingCode.replaceAll("[^0-9]", "");
        String nationalClean = rawNationalNumber == null ? "" : rawNationalNumber.replaceAll("[^0-9]", "");
        String trimmedRaw = rawPhone == null ? "" : rawPhone.trim();

        String candidateInput;
        if (!callingCodeClean.isEmpty() && !nationalClean.isEmpty()) {
            candidateInput = "+" + callingCodeClean + nationalClean;
        } else if (!trimmedRaw.isEmpty()) {
            if (trimmedRaw.startsWith("+")) {
                candidateInput = "+" + trimmedRaw.substring(1).replaceAll("[^0-9]", "");
            } else {
                String digitsOnly = trimmedRaw.replaceAll("[^0-9]", "");
                if (!callingCodeClean.isEmpty()) {
                    candidateInput = "+" + callingCodeClean + digitsOnly;
                } else if (regionIso != null && !regionIso.isBlank()) {
                    candidateInput = digitsOnly;
                } else {
                    // Default legacy 10-digit input to India (+91)
                    candidateInput = digitsOnly.length() == 10 ? "+91" + digitsOnly : "+" + digitsOnly;
                }
            }
        } else {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Mobile number is required.");
        }

        if (candidateInput.isBlank() || "+".equals(candidateInput)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "A valid mobile number is required.");
        }

        String effectiveRegion = (regionIso != null && !regionIso.isBlank()) ? regionIso : "IN";
        Phonenumber.PhoneNumber parsed;
        try {
            parsed = PHONE_UTIL.parse(candidateInput, effectiveRegion);
        } catch (NumberParseException ex) {
            throw new ApiException(HttpStatus.BAD_REQUEST, buildPhoneErrorMessage(callingCodeClean, regionIso));
        }

        int cc = parsed.getCountryCode();
        String national = String.valueOf(parsed.getNationalNumber());
        String detectedRegion = PHONE_UTIL.getRegionCodeForNumber(parsed);

        if (cc == 91 || "IN".equalsIgnoreCase(regionIso)) {
            if (!INDIA_MOBILE_PATTERN.matcher(national).matches()) {
                throw new ApiException(
                        HttpStatus.BAD_REQUEST,
                        "Please enter a valid Indian mobile number. The number must contain 10 digits and start with 6, 7, 8 or 9."
                );
            }
            if (!PHONE_UTIL.isValidNumberForRegion(parsed, "IN")) {
                throw new ApiException(
                        HttpStatus.BAD_REQUEST,
                        "Please enter a valid Indian mobile number. The number must contain 10 digits and start with 6, 7, 8 or 9."
                );
            }
            return new ValidatedPhone("+91" + national, "+91", national, "IN");
        }

        boolean valid = (regionIso != null && !regionIso.isBlank())
                ? PHONE_UTIL.isValidNumberForRegion(parsed, regionIso)
                : PHONE_UTIL.isValidNumber(parsed);

        // Fallback if territory shares calling code (e.g. US/CA or UK regions)
        if (!valid && PHONE_UTIL.isValidNumber(parsed)) {
            if (regionIso == null || regionIso.isBlank()
                    || Integer.valueOf(cc).equals(PHONE_UTIL.getCountryCodeForRegion(regionIso))) {
                valid = true;
            }
        }

        if (!valid) {
            throw new ApiException(HttpStatus.BAD_REQUEST, buildPhoneErrorMessage("+" + cc, regionIso));
        }

        String e164 = PHONE_UTIL.format(parsed, PhoneNumberUtil.PhoneNumberFormat.E164);
        String resolvedRegion = (detectedRegion != null && !detectedRegion.isBlank() && !"ZZ".equals(detectedRegion))
                ? detectedRegion
                : (regionIso != null ? regionIso : "");
        return new ValidatedPhone(e164, "+" + cc, national, resolvedRegion);
    }

    private static String buildPhoneErrorMessage(String callingCode, String regionIso) {
        if ("+91".equals(callingCode) || "91".equals(callingCode) || "IN".equalsIgnoreCase(regionIso)) {
            return "Please enter a valid Indian mobile number. The number must contain 10 digits and start with 6, 7, 8 or 9.";
        }
        String label = (regionIso != null && !regionIso.isBlank())
                ? regionIso
                : (callingCode != null && !callingCode.isBlank() ? callingCode : "selected country");
        return "Please enter a valid mobile number for " + label + ".";
    }

    public static void validateStrongPassword(String password) {
        if (password == null || password.isBlank()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Password is required.");
        }
        if (password.length() < 8) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Password must contain at least 8 characters.");
        }
        if (!UPPERCASE_PATTERN.matcher(password).matches()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Password must contain at least one uppercase letter.");
        }
        if (!LOWERCASE_PATTERN.matcher(password).matches()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Password must contain at least one lowercase letter.");
        }
        if (!DIGIT_PATTERN.matcher(password).matches()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Password must contain at least one numeric digit.");
        }
        if (!SPECIAL_CHAR_PATTERN.matcher(password).matches()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Password must contain at least one special character.");
        }
    }
}
