package com.careerbridge.auth;

import com.careerbridge.config.ApiException;
import com.careerbridge.config.AppProperties;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.core.env.Environment;
import org.springframework.core.env.Profiles;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;

import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.Base64;

@Service
public class SmsService {

    private static final Logger log = LoggerFactory.getLogger(SmsService.class);
    private final AppProperties appProperties;
    private final Environment environment;
    private final HttpClient httpClient = HttpClient.newBuilder()
            .connectTimeout(Duration.ofSeconds(10))
            .build();

    public SmsService(AppProperties appProperties, Environment environment) {
        this.appProperties = appProperties;
        this.environment = environment;
    }

    public String sendOtp(String normalizedPhone, String otpCode, String purpose) {
        return sendOtp(normalizedPhone, otpCode, purpose, resolveEffectiveMode());
    }

    public String sendOtp(String normalizedPhone, String otpCode, String purpose, String effectiveMode) {
        boolean isProd = environment.acceptsProfiles(Profiles.of("prod", "production"));
        if (!isProd && "DEMO".equalsIgnoreCase(effectiveMode)) {
            return "demo";
        }

        AppProperties.Sms sms = appProperties.getSms();
        String provider = sms.getProvider() == null ? "dev" : sms.getProvider().trim().toLowerCase();
        String message = "Your CareerBridge verification code is " + otpCode + ". Valid for "
                + Math.max(1, sms.getOtpExpirationSeconds() / 60) + " minutes. Do not share this code.";

        if ("twilio".equals(provider)) {
            if (isBlank(sms.getTwilioAccountSid()) || isBlank(sms.getTwilioAuthToken()) || isBlank(sms.getTwilioFromNumber())) {
                throw new ApiException(HttpStatus.SERVICE_UNAVAILABLE, "Twilio SMS provider credentials are not configured.");
            }
            sendViaTwilio(sms, normalizedPhone, message);
            return "twilio";
        }

        if ("webhook".equals(provider)) {
            if (isBlank(sms.getWebhookUrl())) {
                throw new ApiException(HttpStatus.SERVICE_UNAVAILABLE, "SMS webhook URL is not configured.");
            }
            sendViaWebhook(sms.getWebhookUrl(), normalizedPhone, message, purpose);
            return "webhook";
        }

        if (isProd) {
            throw new ApiException(HttpStatus.SERVICE_UNAVAILABLE,
                    "No production SMS provider configured. Configure Twilio or SMS webhook credentials.");
        }

        // Local development / evaluation SMS gateway fallback: log generated random OTP server-side
        log.info("[SMS-DEV-GATEWAY] Dispatching OTP via dev SMS logger -> phone={}, purpose={}, code={}",
                normalizedPhone, purpose, otpCode);
        return "dev-gateway";
    }

    public String resolveEffectiveMode() {
        boolean isProd = environment.acceptsProfiles(Profiles.of("prod", "production"));
        if (isProd) {
            return "SMS";
        }
        String configured = appProperties.getOtp() != null ? appProperties.getOtp().getMode() : null;
        return "DEMO".equalsIgnoreCase(configured != null ? configured.trim() : "") ? "DEMO" : "SMS";
    }

    private void sendViaTwilio(AppProperties.Sms sms, String toPhone, String message) {
        try {
            String url = "https://api.twilio.com/2010-04-01/Accounts/"
                    + URLEncoder.encode(sms.getTwilioAccountSid().trim(), StandardCharsets.UTF_8)
                    + "/Messages.json";
            String form = "To=" + URLEncoder.encode(toPhone, StandardCharsets.UTF_8)
                    + "&From=" + URLEncoder.encode(sms.getTwilioFromNumber().trim(), StandardCharsets.UTF_8)
                    + "&Body=" + URLEncoder.encode(message, StandardCharsets.UTF_8);
            String auth = Base64.getEncoder().encodeToString(
                    (sms.getTwilioAccountSid().trim() + ":" + sms.getTwilioAuthToken().trim()).getBytes(StandardCharsets.UTF_8));
            HttpRequest request = HttpRequest.newBuilder()
                    .uri(URI.create(url))
                    .header("Authorization", "Basic " + auth)
                    .header("Content-Type", "application/x-www-form-urlencoded")
                    .POST(HttpRequest.BodyPublishers.ofString(form))
                    .build();
            HttpResponse<String> response = httpClient.send(request, HttpResponse.BodyHandlers.ofString());
            if (response.statusCode() < 200 || response.statusCode() >= 300) {
                log.error("Twilio SMS dispatch failed ({}): {}", response.statusCode(), response.body());
                throw new ApiException(HttpStatus.BAD_GATEWAY, "Failed to deliver SMS OTP via configured provider.");
            }
        } catch (ApiException e) {
            throw e;
        } catch (Exception e) {
            log.error("Twilio SMS dispatch error", e);
            throw new ApiException(HttpStatus.BAD_GATEWAY, "Unable to reach SMS provider to send OTP.");
        }
    }

    private void sendViaWebhook(String webhookUrl, String toPhone, String message, String purpose) {
        try {
            String body = "{\"phone\":\"" + escapeJson(toPhone) + "\",\"purpose\":\"" + escapeJson(purpose)
                    + "\",\"message\":\"" + escapeJson(message) + "\"}";
            HttpRequest request = HttpRequest.newBuilder()
                    .uri(URI.create(webhookUrl.trim()))
                    .header("Content-Type", "application/json")
                    .POST(HttpRequest.BodyPublishers.ofString(body))
                    .build();
            HttpResponse<String> response = httpClient.send(request, HttpResponse.BodyHandlers.ofString());
            if (response.statusCode() < 200 || response.statusCode() >= 300) {
                throw new ApiException(HttpStatus.BAD_GATEWAY, "Configured SMS webhook rejected OTP dispatch.");
            }
        } catch (ApiException e) {
            throw e;
        } catch (Exception e) {
            throw new ApiException(HttpStatus.BAD_GATEWAY, "Unable to reach SMS webhook gateway.");
        }
    }

    private boolean isBlank(String s) {
        return s == null || s.trim().isEmpty();
    }

    private String escapeJson(String s) {
        return s == null ? "" : s.replace("\\", "\\\\").replace("\"", "\\\"");
    }
}
