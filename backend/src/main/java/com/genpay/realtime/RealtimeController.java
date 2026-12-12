package com.genpay.realtime;

import com.genpay.config.GenPayPrincipal;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.http.MediaType;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

@RestController
@RequestMapping("/api/realtime")
@Tag(name = "Real-Time Messaging", description = "SSE stream for instant chat, transfer, and notification events")
public class RealtimeController {

    private final RealtimeMessagingService realtimeMessagingService;

    public RealtimeController(RealtimeMessagingService realtimeMessagingService) {
        this.realtimeMessagingService = realtimeMessagingService;
    }

    @GetMapping(value = "/stream", produces = MediaType.TEXT_EVENT_STREAM_VALUE)
    @Operation(summary = "Subscribe to real-time user events (UPI chats, transfers, notifications)")
    public SseEmitter streamUserEvents(@AuthenticationPrincipal GenPayPrincipal principal) {
        return realtimeMessagingService.subscribeUser(principal.userId());
    }
}
