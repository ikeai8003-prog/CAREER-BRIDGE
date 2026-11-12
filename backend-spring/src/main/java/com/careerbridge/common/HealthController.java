package com.careerbridge.common;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

import java.time.Instant;
import java.util.Map;

@RestController
public class HealthController {

    @GetMapping("/api/health")
    public Map<String, Object> health() {
        return Map.of(
                "status", "ok",
                "service", "CareerBridge Spring Boot Core API",
                "version", "2.0.0",
                "timestamp", Instant.now().toString()
        );
    }
}

