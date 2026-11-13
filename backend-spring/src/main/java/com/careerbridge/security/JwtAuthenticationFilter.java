package com.careerbridge.security;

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

    public JwtAuthenticationFilter(JwtService jwtService, UserRepository userRepository) {
        this.jwtService = jwtService;
        this.userRepository = userRepository;
    }

    @Override
    protected boolean shouldNotFilter(HttpServletRequest request) {
        String path = request.getRequestURI();
        return "/api/auth/login".equals(path)
                || "/api/auth/admin-login".equals(path)
                || "/api/auth/demo-login".equals(path)
                || "/api/auth/register".equals(path)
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
                        "This account has been deleted. Access denied.");
                return;
            }
            if ("SUSPENDED".equals(status)) {
                writeJsonError(response, HttpServletResponse.SC_FORBIDDEN,
                        "This account has been suspended by administration. Access denied.");
                return;
            }
            if ("DEACTIVATED".equals(status)) {
                writeJsonError(response, HttpServletResponse.SC_FORBIDDEN,
                        "This account has been deactivated. Access denied.");
                return;
            }
            if (!"ACTIVE".equals(status)) {
                writeJsonError(response, HttpServletResponse.SC_FORBIDDEN,
                        "Account is not active. Access denied.");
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
                    "Invalid or expired authentication token. Please sign in again.");
        }
    }

    private void writeJsonError(HttpServletResponse response, int status, String message) throws IOException {
        response.setStatus(status);
        response.setContentType(MediaType.APPLICATION_JSON_VALUE);
        String escaped = message.replace("\"", "\\\"");
        response.getWriter().write("{\"error\":\"" + escaped + "\"}");
    }
}

