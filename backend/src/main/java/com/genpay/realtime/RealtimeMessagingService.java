package com.genpay.realtime;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

import java.io.IOException;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.CopyOnWriteArrayList;

/**
 * Real-time Server-Sent Events (SSE) broker for live Orbit Payments SMS sessions,
 * UPI chat conversations, instant transfer updates, and portal notifications.
 */
@Service
public class RealtimeMessagingService {

    private static final Logger log = LoggerFactory.getLogger(RealtimeMessagingService.class);
    private static final long EMITTER_TIMEOUT_MS = 30 * 60 * 1000L; // 30 minutes

    private final Map<Long, CopyOnWriteArrayList<SseEmitter>> userEmitters = new ConcurrentHashMap<>();
    private final Map<String, CopyOnWriteArrayList<SseEmitter>> orbitSessionEmitters = new ConcurrentHashMap<>();

    public SseEmitter subscribeUser(Long userId) {
        SseEmitter emitter = new SseEmitter(EMITTER_TIMEOUT_MS);
        userEmitters.computeIfAbsent(userId, k -> new CopyOnWriteArrayList<>()).add(emitter);

        emitter.onCompletion(() -> removeUserEmitter(userId, emitter));
        emitter.onTimeout(() -> removeUserEmitter(userId, emitter));
        emitter.onError(ex -> removeUserEmitter(userId, emitter));

        sendInitialAck(emitter, Map.of("connected", true, "channel", "user", "timestamp", Instant.now().toString()));
        return emitter;
    }

    public SseEmitter subscribeOrbitSession(String sessionKey) {
        SseEmitter emitter = new SseEmitter(EMITTER_TIMEOUT_MS);
        orbitSessionEmitters.computeIfAbsent(sessionKey, k -> new CopyOnWriteArrayList<>()).add(emitter);

        emitter.onCompletion(() -> removeOrbitEmitter(sessionKey, emitter));
        emitter.onTimeout(() -> removeOrbitEmitter(sessionKey, emitter));
        emitter.onError(ex -> removeOrbitEmitter(sessionKey, emitter));

        sendInitialAck(emitter, Map.of("connected", true, "channel", "orbit-sms", "sessionKey", sessionKey, "timestamp", Instant.now().toString()));
        return emitter;
    }

    public void publishToUser(Long userId, String eventName, Object payload) {
        if (userId == null) return;
        List<SseEmitter> list = userEmitters.get(userId);
        if (list == null || list.isEmpty()) return;

        for (SseEmitter emitter : list) {
            try {
                emitter.send(SseEmitter.event().name(eventName).data(payload));
            } catch (IOException | IllegalStateException ex) {
                removeUserEmitter(userId, emitter);
            }
        }
    }

    public void publishToOrbitSession(String sessionKey, String eventName, Object payload) {
        if (sessionKey == null || sessionKey.isBlank()) return;
        List<SseEmitter> list = orbitSessionEmitters.get(sessionKey);
        if (list == null || list.isEmpty()) return;

        for (SseEmitter emitter : list) {
            try {
                emitter.send(SseEmitter.event().name(eventName).data(payload));
            } catch (IOException | IllegalStateException ex) {
                removeOrbitEmitter(sessionKey, emitter);
            }
        }
    }

    @Scheduled(fixedRate = 25000)
    public void sendHeartbeats() {
        Map<String, String> ping = Map.of("type", "heartbeat", "timestamp", Instant.now().toString());
        userEmitters.forEach((userId, list) -> {
            for (SseEmitter emitter : list) {
                try {
                    emitter.send(SseEmitter.event().name("ping").data(ping));
                } catch (IOException | IllegalStateException ex) {
                    removeUserEmitter(userId, emitter);
                }
            }
        });
        orbitSessionEmitters.forEach((sessionKey, list) -> {
            for (SseEmitter emitter : list) {
                try {
                    emitter.send(SseEmitter.event().name("ping").data(ping));
                } catch (IOException | IllegalStateException ex) {
                    removeOrbitEmitter(sessionKey, emitter);
                }
            }
        });
    }

    private void sendInitialAck(SseEmitter emitter, Object payload) {
        try {
            emitter.send(SseEmitter.event().name("connected").data(payload));
        } catch (IOException | IllegalStateException ex) {
            log.debug("SSE initial ack failed: {}", ex.getMessage());
        }
    }

    private void removeUserEmitter(Long userId, SseEmitter emitter) {
        List<SseEmitter> list = userEmitters.get(userId);
        if (list != null) {
            list.remove(emitter);
            if (list.isEmpty()) {
                userEmitters.remove(userId);
            }
        }
    }

    private void removeOrbitEmitter(String sessionKey, SseEmitter emitter) {
        List<SseEmitter> list = orbitSessionEmitters.get(sessionKey);
        if (list != null) {
            list.remove(emitter);
            if (list.isEmpty()) {
                orbitSessionEmitters.remove(sessionKey);
            }
        }
    }
}
