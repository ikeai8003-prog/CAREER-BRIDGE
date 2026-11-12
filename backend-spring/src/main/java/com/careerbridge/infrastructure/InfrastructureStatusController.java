package com.careerbridge.infrastructure;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;

@RestController
@RequestMapping("/api/admin/infrastructure")
public class InfrastructureStatusController {

    private final CacheService cacheService;
    private final DomainEventPublisher eventPublisher;

    public InfrastructureStatusController(CacheService cacheService, DomainEventPublisher eventPublisher) {
        this.cacheService = cacheService;
        this.eventPublisher = eventPublisher;
    }

    @GetMapping
    public Map<String, Object> status() {
        return Map.of(
                "cache", cacheService.status(),
                "messaging", eventPublisher.status()
        );
    }
}

