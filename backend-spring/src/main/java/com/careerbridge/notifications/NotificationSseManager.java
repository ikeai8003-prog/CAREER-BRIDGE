package com.careerbridge.notifications;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

import java.io.IOException;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.CopyOnWriteArrayList;

/**
 * Manages Server-Sent Events (SSE) connections for live, real-time notification delivery
 * across all CareerBridge user roles and platforms without requiring polling.
 */
@Component
public class NotificationSseManager {

    private static final Logger log = LoggerFactory.getLogger(NotificationSseManager.class);

    // Timeout: 30 minutes per connection (auto-reconnected by browser EventSource)
    private static final long SSE_TIMEOUT = 30 * 60 * 1000L;

    // Map: userId -> List of active SseEmitters (supports multiple browser tabs/devices)
    private final ConcurrentHashMap<String, CopyOnWriteArrayList<SseEmitter>> userEmitters = new ConcurrentHashMap<>();

    /**
     * Registers a new SSE emitter for a user.
     */
    public SseEmitter subscribe(String userId) {
        SseEmitter emitter = new SseEmitter(SSE_TIMEOUT);

        userEmitters.computeIfAbsent(userId, k -> new CopyOnWriteArrayList<>()).add(emitter);

        emitter.onCompletion(() -> removeEmitter(userId, emitter));
        emitter.onTimeout(() -> {
            emitter.complete();
            removeEmitter(userId, emitter);
        });
        emitter.onError(e -> removeEmitter(userId, emitter));

        // Send initial connection establishment ping
        try {
            emitter.send(SseEmitter.event()
                    .name("INIT")
                    .data(Map.of("message", "Connected to CareerBridge real-time notification stream", "timestamp", System.currentTimeMillis()))
            );
        } catch (IOException e) {
            removeEmitter(userId, emitter);
        }

        log.debug("User {} subscribed to notification SSE. Active connections: {}", userId, userEmitters.getOrDefault(userId, new CopyOnWriteArrayList<>()).size());
        return emitter;
    }

    /**
     * Emits a real-time notification event to all active connections for a specific user.
     */
    public void sendToUser(String userId, Map<String, Object> payload) {
        List<SseEmitter> emitters = userEmitters.get(userId);
        if (emitters == null || emitters.isEmpty()) {
            return;
        }

        List<SseEmitter> deadEmitters = new CopyOnWriteArrayList<>();
        for (SseEmitter emitter : emitters) {
            try {
                emitter.send(SseEmitter.event()
                        .name("NOTIFICATION")
                        .data(payload)
                );
            } catch (Exception e) {
                deadEmitters.add(emitter);
            }
        }

        if (!deadEmitters.isEmpty()) {
            emitters.removeAll(deadEmitters);
            if (emitters.isEmpty()) {
                userEmitters.remove(userId);
            }
        }
    }

    /**
     * Broadcasts a notification event to multiple users.
     */
    public void sendToUsers(Iterable<String> userIds, Map<String, Object> payload) {
        for (String uid : userIds) {
            sendToUser(uid, payload);
        }
    }

    private void removeEmitter(String userId, SseEmitter emitter) {
        List<SseEmitter> emitters = userEmitters.get(userId);
        if (emitters != null) {
            emitters.remove(emitter);
            if (emitters.isEmpty()) {
                userEmitters.remove(userId);
            }
        }
    }
}
