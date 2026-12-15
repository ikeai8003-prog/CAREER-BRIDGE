package com.careerbridge.auth;

import com.careerbridge.security.AuthenticatedUser;
import com.careerbridge.security.SecurityUtils;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;

@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private final AuthService authService;
    private final OtpAuthService otpAuthService;

    public AuthController(AuthService authService, OtpAuthService otpAuthService) {
        this.authService = authService;
        this.otpAuthService = otpAuthService;
    }

    @PostMapping("/register")
    @ResponseStatus(HttpStatus.CREATED)
    public Map<String, Object> register(@Valid @RequestBody AuthDtos.RegisterRequest req) {
        return authService.register(req);
    }

    @PostMapping("/otp/send")
    public Map<String, Object> sendOtp(@RequestBody Map<String, Object> body) {
        String phone = body.get("phone") != null ? body.get("phone").toString() : "";
        String purpose = body.get("purpose") != null ? body.get("purpose").toString() : "SIGNUP";
        String countryIso = body.get("countryIso") != null ? body.get("countryIso").toString() : null;
        String callingCode = body.get("phoneCountryCode") != null ? body.get("phoneCountryCode").toString() : null;
        String nationalNumber = body.get("phoneNationalNumber") != null ? body.get("phoneNationalNumber").toString() : null;
        return otpAuthService.sendOtp(phone, purpose, countryIso, callingCode, nationalNumber);
    }

    @PostMapping("/otp/verify")
    public Map<String, Object> verifyOtp(@RequestBody Map<String, Object> body) {
        String phone = body.get("phone") != null ? body.get("phone").toString() : "";
        String otp = body.get("otp") != null ? body.get("otp").toString() : "";
        String purpose = body.get("purpose") != null ? body.get("purpose").toString() : "SIGNUP";
        String countryIso = body.get("countryIso") != null ? body.get("countryIso").toString() : null;
        String callingCode = body.get("phoneCountryCode") != null ? body.get("phoneCountryCode").toString() : null;
        String nationalNumber = body.get("phoneNationalNumber") != null ? body.get("phoneNationalNumber").toString() : null;
        return otpAuthService.verifyOtp(phone, otp, purpose, countryIso, callingCode, nationalNumber);
    }

    @PostMapping("/register-mobile")
    @ResponseStatus(HttpStatus.CREATED)
    public Map<String, Object> registerWithMobile(@RequestBody Map<String, Object> body) {
        return otpAuthService.registerWithVerifiedMobile(body);
    }

    @PostMapping("/login")
    public Map<String, Object> login(@Valid @RequestBody AuthDtos.LoginRequest req) {
        return authService.login(req);
    }

    @PostMapping("/admin-login")
    public Map<String, Object> adminLogin(@Valid @RequestBody AuthDtos.LoginRequest req) {
        return authService.adminLogin(req);
    }

    @PostMapping("/demo-login")
    public Map<String, Object> demoLogin(@RequestBody(required = false) AuthDtos.DemoLoginRequest req) {
        return authService.demoLogin(req != null ? req : new AuthDtos.DemoLoginRequest());
    }

    @PostMapping({"/refresh-token", "/refresh"})
    public Map<String, Object> refreshToken(@RequestBody(required = false) Map<String, Object> body) {
        String token = null;
        if (body != null) {
            token = body.get("refreshToken") != null ? String.valueOf(body.get("refreshToken"))
                    : (body.get("token") != null ? String.valueOf(body.get("token")) : null);
        }
        return authService.refreshToken(token);
    }

    @GetMapping("/me")
    public Map<String, Object> me() {
        AuthenticatedUser user = SecurityUtils.requireCurrentUser();
        return authService.me(user.getId());
    }

    @PostMapping("/forgot-password")
    public Map<String, Object> forgotPassword(@Valid @RequestBody AuthDtos.ForgotPasswordRequest req) {
        return authService.forgotPassword(req);
    }

    @PostMapping("/reset-password")
    public Map<String, Object> resetPassword(@Valid @RequestBody AuthDtos.ResetPasswordRequest req) {
        return authService.resetPassword(req);
    }

    @PostMapping("/change-password")
    public Map<String, Object> changePassword(@RequestBody Map<String, String> body) {
        return authService.changePassword(body);
    }
}

