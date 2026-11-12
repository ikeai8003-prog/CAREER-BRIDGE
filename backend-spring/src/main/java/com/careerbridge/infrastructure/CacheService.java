package com.careerbridge.infrastructure;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.io.OutputStream;
import java.net.InetSocketAddress;
import java.net.Socket;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Dual-mode cache & sliding-window rate-limiter:
 * connects to Redis over RESP2 when REDIS_ENABLED=true,
 * with zero-dependency bounded ConcurrentHashMap TTL fallback for single-host runs.
 */
@Service
public class CacheService {

    private static final Logger log = LoggerFactory.getLogger(CacheService.class);

    private record Entry(String value, Instant expiresAt) {}

    private final ConcurrentHashMap<String, Entry> localCache = new ConcurrentHashMap<>();
    private final boolean redisEnabled;
    private final String redisHost;
    private final int redisPort;

    public CacheService(
            @Value("${careerbridge.redis.enabled:false}") boolean redisEnabled,
            @Value("${careerbridge.redis.host:127.0.0.1}") String redisHost,
            @Value("${careerbridge.redis.port:6379}") int redisPort
    ) {
        this.redisEnabled = redisEnabled;
        this.redisHost = redisHost;
        this.redisPort = redisPort;
    }

    public void set(String key, String value, long ttlSeconds) {
        if (redisEnabled) {
            try {
                executeRespCommand("SETEX", key, String.valueOf(ttlSeconds), value);
                return;
            } catch (Exception ex) {
                log.debug("Redis SETEX fallback to local TTL cache for key {}: {}", key, ex.getMessage());
            }
        }
        localCache.put(key, new Entry(value, Instant.now().plusSeconds(Math.max(1, ttlSeconds))));
    }

    public String get(String key) {
        if (redisEnabled) {
            try {
                String res = executeRespCommand("GET", key);
                if (res != null) return res;
            } catch (Exception ex) {
                log.debug("Redis GET fallback to local cache for key {}: {}", key, ex.getMessage());
            }
        }
        Entry entry = localCache.get(key);
        if (entry == null) return null;
        if (Instant.now().isAfter(entry.expiresAt())) {
            localCache.remove(key);
            return null;
        }
        return entry.value();
    }

    public void evict(String key) {
        localCache.remove(key);
        if (redisEnabled) {
            try {
                executeRespCommand("DEL", key);
            } catch (Exception ignored) {
            }
        }
    }

    public boolean allowRateLimit(String bucketKey, int maxRequests, long windowSeconds) {
        String existing = get(bucketKey);
        int count = existing == null ? 0 : Integer.parseInt(existing);
        if (count >= maxRequests) {
            return false;
        }
        set(bucketKey, String.valueOf(count + 1), windowSeconds);
        return true;
    }

    public Map<String, Object> status() {
        return Map.of(
                "redisEnabled", redisEnabled,
                "host", redisHost,
                "port", redisPort,
                "localFallbackKeys", localCache.size()
        );
    }

    private String executeRespCommand(String... args) throws Exception {
        StringBuilder cmd = new StringBuilder("*").append(args.length).append("\r\n");
        for (String arg : args) {
            byte[] bytes = arg.getBytes(StandardCharsets.UTF_8);
            cmd.append("$").append(bytes.length).append("\r\n").append(arg).append("\r\n");
        }
        try (Socket socket = new Socket()) {
            socket.connect(new InetSocketAddress(redisHost, redisPort), 1000);
            socket.setSoTimeout(1000);
            OutputStream out = socket.getOutputStream();
            out.write(cmd.toString().getBytes(StandardCharsets.UTF_8));
            out.flush();
            BufferedReader reader = new BufferedReader(new InputStreamReader(socket.getInputStream(), StandardCharsets.UTF_8));
            String header = reader.readLine();
            if (header == null || header.startsWith("$-1") || header.startsWith("-")) {
                return null;
            }
            if (header.startsWith("+") || header.startsWith(":")) {
                return header.substring(1);
            }
            if (header.startsWith("$")) {
                return reader.readLine();
            }
            return header;
        }
    }
}

