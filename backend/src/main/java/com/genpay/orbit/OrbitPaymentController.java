package com.genpay.orbit;

import com.genpay.config.GenPayPrincipal;
import com.genpay.orbit.dto.*;
import com.genpay.realtime.RealtimeMessagingService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

import java.util.Map;

@RestController
@RequestMapping("/api/orbit-payments")
@Tag(name = "Orbit Payments (Offline SMS)", description = "Offline messaging banking chatbot, real-time SSE stream, and SMS webhook")
public class OrbitPaymentController {

    private final OrbitPaymentService orbitPaymentService;
    private final RealtimeMessagingService realtimeMessagingService;

    public OrbitPaymentController(OrbitPaymentService orbitPaymentService,
                                  RealtimeMessagingService realtimeMessagingService) {
        this.orbitPaymentService = orbitPaymentService;
        this.realtimeMessagingService = realtimeMessagingService;
    }

    @GetMapping("/my-context")
    @Operation(summary = "Get optional authenticated user's phone and approved bank account numbers")
    public ResponseEntity<Map<String, Object>> getMyContext(@AuthenticationPrincipal GenPayPrincipal principal) {
        Long userId = principal != null ? principal.userId() : null;
        return ResponseEntity.ok(orbitPaymentService.getAuthenticatedContext(userId));
    }

    @PostMapping("/sessions")
    @Operation(summary = "Start or resume an Orbit Payments offline messaging session")
    public ResponseEntity<OrbitSmsSessionResponse> startSession(
            @AuthenticationPrincipal GenPayPrincipal principal,
            @RequestBody(required = false) StartOrbitSessionRequest request) {
        Long userId = principal != null ? principal.userId() : null;
        return ResponseEntity.ok(orbitPaymentService.startOrGetSession(request, userId));
    }

    @GetMapping("/sessions/{sessionKey}")
    @Operation(summary = "Get an Orbit Payments messaging session and history")
    public ResponseEntity<OrbitSmsSessionResponse> getSession(@PathVariable("sessionKey") String sessionKey) {
        return ResponseEntity.ok(orbitPaymentService.getSession(sessionKey));
    }

    @PostMapping("/sessions/{sessionKey}/messages")
    @Operation(summary = "Send an SMS message/command in an Orbit Payments session")
    public ResponseEntity<OrbitSmsSessionResponse> sendMessage(
            @AuthenticationPrincipal GenPayPrincipal principal,
            @PathVariable("sessionKey") String sessionKey,
            @Valid @RequestBody SendOrbitSmsRequest request) {
        Long userId = principal != null ? principal.userId() : null;
        return ResponseEntity.ok(
                orbitPaymentService.processMessage(sessionKey, request.phoneNumber(), request.message(), userId)
        );
    }

    @GetMapping(value = "/stream/{sessionKey}", produces = MediaType.TEXT_EVENT_STREAM_VALUE)
    @Operation(summary = "Real-time SSE stream for live Orbit Payments SMS messages")
    public SseEmitter streamSession(@PathVariable("sessionKey") String sessionKey) {
        return realtimeMessagingService.subscribeOrbitSession(sessionKey);
    }

    @PostMapping("/sms/webhook")
    @Operation(summary = "Inbound SMS gateway webhook (e.g., Twilio / phone bridge) for real offline SMS banking")
    public ResponseEntity<Map<String, Object>> incomingSmsWebhook(@Valid @RequestBody IncomingSmsWebhookRequest request) {
        return ResponseEntity.ok(orbitPaymentService.handleIncomingSmsWebhook(request));
    }
}
