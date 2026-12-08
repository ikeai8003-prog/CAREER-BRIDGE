package com.careerbridge.learning;

import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.net.URI;
import java.net.URISyntaxException;
import java.util.Locale;
import java.util.Set;

public final class LearningUrlValidator {

    private static final Set<String> ALLOWED_SCHEMES = Set.of("http", "https");
    private static final Set<String> ALLOWED_RESOURCE_TYPES = Set.of(
            "VIDEO",
            "DOCUMENTATION",
            "INTERACTIVE_EXERCISE",
            "EXTERNAL_TUTORIAL"
    );

    private LearningUrlValidator() {}

    public static String validateRequiredHttpUrl(String rawUrl, String fieldLabel) {
        String normalized = validateOptionalHttpUrl(rawUrl, fieldLabel);
        if (normalized == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, fieldLabel + " is required.");
        }
        return normalized;
    }

    public static String validateOptionalHttpUrl(String rawUrl, String fieldLabel) {
        if (rawUrl == null) {
            return null;
        }
        String trimmed = rawUrl.trim();
        if (trimmed.isEmpty()) {
            return null;
        }

        String lower = trimmed.toLowerCase(Locale.ROOT);
        if (lower.startsWith("javascript:") || lower.startsWith("data:") || lower.startsWith("vbscript:") || lower.startsWith("file:")) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    fieldLabel + " uses an unsafe protocol. Only http:// and https:// URLs are allowed."
            );
        }

        URI uri;
        try {
            uri = new URI(trimmed);
        } catch (URISyntaxException ex) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    fieldLabel + " must be a valid HTTP or HTTPS URL."
            );
        }

        String scheme = uri.getScheme();
        if (scheme == null || !ALLOWED_SCHEMES.contains(scheme.toLowerCase(Locale.ROOT))) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    fieldLabel + " must use http:// or https://."
            );
        }

        String host = uri.getHost();
        if (host == null || host.isBlank()) {
            String authority = uri.getRawAuthority();
            if (authority == null || authority.isBlank()) {
                throw new ResponseStatusException(
                        HttpStatus.BAD_REQUEST,
                        fieldLabel + " must include a valid domain host."
                );
            }
        }

        if (trimmed.length() > 1024) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    fieldLabel + " exceeds maximum allowed length of 1024 characters."
            );
        }

        // Return trimmed input verbatim so query params and fragments are never truncated or re-encoded
        return trimmed;
    }

    public static String normalizeLessonResourceType(String rawType) {
        if (rawType == null || rawType.isBlank()) {
            return "EXTERNAL_TUTORIAL";
        }
        String normalized = rawType.trim()
                .toUpperCase(Locale.ROOT)
                .replace('-', '_')
                .replaceAll("\\s+", "_");
        if (ALLOWED_RESOURCE_TYPES.contains(normalized)) {
            return normalized;
        }
        if (normalized.contains("DOC")) return "DOCUMENTATION";
        if (normalized.contains("EXERCISE") || normalized.contains("INTERACTIVE") || normalized.contains("SQLBOLT")) {
            return "INTERACTIVE_EXERCISE";
        }
        if (normalized.contains("VIDEO") || normalized.contains("YOUTUBE")) return "VIDEO";
        return "EXTERNAL_TUTORIAL";
    }
}
