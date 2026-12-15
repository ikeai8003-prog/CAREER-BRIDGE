package com.careerbridge.security;

import com.careerbridge.config.AppProperties;
import io.jsonwebtoken.Claims;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import org.springframework.stereotype.Service;

import javax.crypto.SecretKey;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.Date;
import java.util.LinkedHashMap;
import java.util.Map;

@Service
public class JwtService {

    private final SecretKey signingKey;
    private final long expirationMs;

    public JwtService(AppProperties appProperties) {
        String configured = appProperties.getJwt().getSecret();
        if (configured == null || configured.isBlank()) {
            throw new IllegalStateException("JWT_SECRET environment variable must be set before starting Spring Boot.");
        }
        byte[] raw = configured.getBytes(StandardCharsets.UTF_8);
        if (raw.length < 32) {
            try {
                raw = MessageDigest.getInstance("SHA-256").digest(raw);
            } catch (Exception e) {
                throw new IllegalStateException("Unable to derive JWT signing key", e);
            }
        }
        this.signingKey = Keys.hmacShaKeyFor(raw);
        this.expirationMs = appProperties.getJwt().getExpirationMs();
    }

    public String generateToken(String userId, String email, String role, String status) {
        Date now = new Date();
        Date expiry = new Date(now.getTime() + expirationMs);
        Map<String, Object> claims = new LinkedHashMap<>();
        claims.put("id", userId);
        claims.put("email", email == null ? "" : email);
        claims.put("role", role);
        claims.put("status", status == null ? "ACTIVE" : status);
        return Jwts.builder()
                .claims(claims)
                .subject(userId)
                .issuedAt(now)
                .expiration(expiry)
                .signWith(signingKey)
                .compact();
    }

    public String generateResetToken(String userId, String email) {
        Date now = new Date();
        Date expiry = new Date(now.getTime() + 3600_000L);
        return Jwts.builder()
                .claims(Map.of("id", userId, "email", email, "purpose", "password_reset"))
                .subject(userId)
                .issuedAt(now)
                .expiration(expiry)
                .signWith(signingKey)
                .compact();
    }

    public Claims parseClaims(String token) {
        return Jwts.parser()
                .verifyWith(signingKey)
                .build()
                .parseSignedClaims(token)
                .getPayload();
    }

    public String generateMediaPlaybackToken(String userId, String videoId, long ttlSeconds) {
        Date now = new Date();
        Date expiry = new Date(now.getTime() + Math.max(60L, ttlSeconds) * 1000L);
        return Jwts.builder()
                .claims(Map.of("uid", userId, "vid", videoId, "purpose", "video_playback"))
                .subject(userId)
                .issuedAt(now)
                .expiration(expiry)
                .signWith(signingKey)
                .compact();
    }

    public Claims parseMediaPlaybackToken(String token) {
        Claims claims = parseClaims(token);
        if (!"video_playback".equals(claims.get("purpose", String.class))) {
            throw new IllegalArgumentException("Invalid playback token purpose.");
        }
        return claims;
    }
}

