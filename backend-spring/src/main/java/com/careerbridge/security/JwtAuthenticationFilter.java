package com.careerbridge.security;

import com.careerbridge.companies.Company;
import com.careerbridge.companies.CompanyRepository;
import com.careerbridge.users.User;
import com.careerbridge.users.UserRepository;
import io.jsonwebtoken.Claims;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.util.List;
import java.util.Optional;

@Component
public class JwtAuthenticationFilter extends OncePerRequestFilter {

    private final JwtService jwtService;
    private final UserRepository userRepository;
    private final CompanyRepository companyRepository;

    public JwtAuthenticationFilter(
            JwtService jwtService,
            UserRepository userRepository,
            CompanyRepository companyRepository
    ) {
        this.jwtService = jwtService;
        this.userRepository = userRepository;
        this.companyRepository = companyRepository;
    }

    @Override
    protected boolean shouldNotFilter(HttpServletRequest request) {
        String path = request.getRequestURI();
        return "/api/auth/login".equals(path)
                || "/api/auth/admin-login".equals(path)
                || "/api/auth/demo-login".equals(path)
                || "/api/auth/register".equals(path)
                || "/api/auth/refresh-token".equals(path)
                || "/api/auth/refresh".equals(path)
                || "/api/auth/forgot-password".equals(path)
                || "/api/auth/reset-password".equals(path)
                || "/api/hospital/register".equals(path);
    }

    @Override
    protected void doFilterInternal(
            HttpServletRequest request,
            HttpServletResponse response,
            FilterChain filterChain
    ) throws ServletException, IOException {
        String header = request.getHeader(HttpHeaders.AUTHORIZATION);
        if (header == null || !header.startsWith("Bearer ")) {
            filterChain.doFilter(request, response);
            return;
        }

        String token = header.substring(7).trim();
        if (token.isEmpty()) {
            filterChain.doFilter(request, response);
            return;
        }

        try {
            Claims claims = jwtService.parseClaims(token);
            String userId = claims.get("id", String.class);
            String email = claims.get("email", String.class);

            Optional<User> userOpt = Optional.empty();
            if (userId != null && !userId.isBlank()) {
                userOpt = userRepository.findById(userId);
            }
            if (userOpt.isEmpty() && email != null && !email.isBlank()) {
                userOpt = userRepository.findByEmailIgnoreCase(email.trim());
            }

            if (userOpt.isEmpty()) {
                writeJsonError(response, HttpServletResponse.SC_UNAUTHORIZED,
                        "Invalid or expired authentication token. Please sign in again.");
                return;
            }

            User user = userOpt.get();
            String status = user.getStatus() == null ? "ACTIVE" : user.getStatus().toUpperCase();
            if ("DELETED".equals(status)) {
                writeJsonError(response, HttpServletResponse.SC_UNAUTHORIZED,
                        "This account has been deleted. Access denied.", "ACCOUNT_DELETED", null);
                return;
            }
            if ("SUSPENDED".equals(status)) {
                writeJsonError(response, HttpServletResponse.SC_FORBIDDEN,
                        "This account has been suspended by administration. Access denied.", "ACCOUNT_SUSPENDED", null);
                return;
            }
            if ("DEACTIVATED".equals(status)) {
                writeJsonError(response, HttpServletResponse.SC_FORBIDDEN,
                        "This account has been deactivated. Access denied.", "ACCOUNT_DEACTIVATED", null);
                return;
            }

            // Enforce Recruiter/Employer Account Verification Status Check
            if ("EMPLOYER".equalsIgnoreCase(user.getRole())) {
                Company company = companyRepository.findByOwnerUserId(user.getId()).orElse(null);
                String compStatus = company != null && company.getVerificationStatus() != null
                        ? company.getVerificationStatus().trim().toUpperCase()
                        : null;

                if ("REJECTED".equals(status) || "REJECTED".equals(compStatus)) {
                    String reason = company != null ? company.getVerificationRemarks() : null;
                    String msg = "Your recruiter registration has been rejected by the CareerBridge administration team. You cannot access your recruiter account. Please contact the administrator for further clarification.";
                    writeJsonError(response, HttpServletResponse.SC_FORBIDDEN, msg, "RECRUITER_REJECTED", reason);
                    return;
                }

                if ("SUSPENDED".equals(status) || "SUSPENDED".equals(compStatus)) {
                    String reason = company != null ? company.getVerificationRemarks() : null;
                    writeJsonError(response, HttpServletResponse.SC_FORBIDDEN,
                            "Your recruiter account has been suspended by administration. Access denied.", "RECRUITER_SUSPENDED", reason);
                    return;
                }

                // If recruiter is still PENDING verification, block access to protected employer operations
                if ("PENDING".equals(status) || "PENDING".equals(compStatus)) {
                    String uri = request.getRequestURI();
                    if (uri.startsWith("/api/employer")) {
                        writeJsonError(response, HttpServletResponse.SC_FORBIDDEN,
                                "Your recruiter registration is currently pending verification by the administration team.", "RECRUITER_PENDING", null);
                        return;
                    }
                }
            }

            if ("REJECTED".equals(status)) {
                writeJsonError(response, HttpServletResponse.SC_FORBIDDEN,
                        "This account has been rejected by administration. Access denied.", "ACCOUNT_REJECTED", null);
                return;
            }

            if (!"ACTIVE".equals(status) && !"PENDING".equals(status)) {
                writeJsonError(response, HttpServletResponse.SC_FORBIDDEN,
                        "Account is not active. Access denied.", "ACCOUNT_INACTIVE", null);
                return;
            }

            AuthenticatedUser principal = new AuthenticatedUser(
                    user.getId(),
                    user.getEmail(),
                    user.getRole(),
                    user.getStatus()
            );

            List<SimpleGrantedAuthority> authorities = List.of(
                    new SimpleGrantedAuthority("ROLE_" + user.getRole().toUpperCase())
            );
            UsernamePasswordAuthenticationToken authToken =
                    new UsernamePasswordAuthenticationToken(principal, null, authorities);
            SecurityContextHolder.getContext().setAuthentication(authToken);
            filterChain.doFilter(request, response);
        } catch (Exception ex) {
            SecurityContextHolder.clearContext();
            writeJsonError(response, HttpServletResponse.SC_UNAUTHORIZED,
                    "Invalid or expired authentication token. Please sign in again.", "INVALID_TOKEN", null);
        }
    }

    private void writeJsonError(HttpServletResponse response, int status, String message) throws IOException {
        writeJsonError(response, status, message, null, null);
    }

    private void writeJsonError(HttpServletResponse response, int status, String message, String code, String rejectionReason) throws IOException {
        response.setStatus(status);
        response.setContentType(MediaType.APPLICATION_JSON_VALUE);
        String escapedMsg = message.replace("\"", "\\\"");
        StringBuilder json = new StringBuilder("{");
        json.append("\"error\":\"").append(escapedMsg).append("\"");
        json.append(",\"message\":\"").append(escapedMsg).append("\"");
        if (code != null) {
            json.append(",\"code\":\"").append(code).append("\"");
        }
        if (rejectionReason != null && !rejectionReason.isBlank()) {
            json.append(",\"rejectionReason\":\"").append(rejectionReason.replace("\"", "\\\"")).append("\"");
        }
        json.append("}");
        response.getWriter().write(json.toString());
    }
}

