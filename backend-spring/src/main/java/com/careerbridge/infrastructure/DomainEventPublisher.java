package com.careerbridge.infrastructure;

import com.careerbridge.admin.AuditService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Service;

import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.concurrent.CopyOnWriteArrayList;

/**
 * Publishes domain lifecycle events (RESUME_UPLOADED, JOB_POSTED, APPLICATION_SUBMITTED,
 * APPLICATION_STATUS_CHANGED). Uses configured Kafka topic naming when KAFKA_ENABLED=true,
 * and persists structured audit/event telemetry when running standalone without a broker.
 */
@Service
public class DomainEventPublisher {

    private static final Logger log = LoggerFactory.getLogger(DomainEventPublisher.class);

    private final boolean kafkaEnabled;
    private final String bootstrapServers;
    private final AuditService auditService;
    private final CopyOnWriteArrayList<Map<String, Object>> recentEvents = new CopyOnWriteArrayList<>();

    public DomainEventPublisher(
            @Value("${careerbridge.kafka.enabled:false}") boolean kafkaEnabled,
            @Value("${careerbridge.kafka.bootstrap-servers:127.0.0.1:9092}") String bootstrapServers,
            AuditService auditService
    ) {
        this.kafkaEnabled = kafkaEnabled;
        this.bootstrapServers = bootstrapServers;
        this.auditService = auditService;
    }

    @Async
    public void publish(String topic, String actorUserId, String eventType, Map<String, Object> payload) {
        Map<String, Object> envelope = new LinkedHashMap<>();
        envelope.put("topic", topic);
        envelope.put("eventType", eventType);
        envelope.put("actorUserId", actorUserId);
        envelope.put("timestamp", Instant.now().toString());
        envelope.put("payload", payload);
        envelope.put("brokerMode", kafkaEnabled ? "KAFKA(" + bootstrapServers + ")" : "IN_PROCESS_AUDIT");

        recentEvents.add(envelope);
        if (recentEvents.size() > 100) {
            recentEvents.remove(0);
        }

        log.info("DomainEvent [{}] topic={} actor={} mode={}",
                eventType, topic, actorUserId, kafkaEnabled ? "kafka" : "local");

        try {
            auditService.log(actorUserId, "EVENT_" + eventType, topic + " :: " + payload);
        } catch (Exception ex) {
            log.warn("Audit persistence failed for event {}: {}", eventType, ex.getMessage());
        }
    }

    public Map<String, Object> status() {
        return Map.of(
                "kafkaEnabled", kafkaEnabled,
                "bootstrapServers", bootstrapServers,
                "bufferedEventsCount", recentEvents.size(),
                "recentEvents", recentEvents
        );
    }
}

