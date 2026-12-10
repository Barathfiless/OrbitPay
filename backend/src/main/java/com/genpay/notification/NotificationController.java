package com.genpay.notification;

import com.genpay.common.PageResponse;
import com.genpay.config.GenPayPrincipal;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.data.domain.Pageable;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api/notifications")
@Tag(name = "Notifications", description = "In-app alerts for transfers, requests, and balance credits")
public class NotificationController {

    private final NotificationService notificationService;

    public NotificationController(NotificationService notificationService) {
        this.notificationService = notificationService;
    }

    @GetMapping
    @Operation(summary = "Get user notifications")
    public ResponseEntity<PageResponse<NotificationResponse>> getNotifications(
            @AuthenticationPrincipal GenPayPrincipal principal,
            @PageableDefault(size = 20) Pageable pageable) {
        var page = notificationService.getNotifications(principal.userId(), pageable);
        return ResponseEntity.ok(PageResponse.from(page));
    }

    @GetMapping("/unread-count")
    @Operation(summary = "Get unread notification count")
    public ResponseEntity<Map<String, Long>> getUnreadCount(@AuthenticationPrincipal GenPayPrincipal principal) {
        long count = notificationService.getUnreadCount(principal.userId());
        return ResponseEntity.ok(Map.of("unreadCount", count));
    }

    @PostMapping("/{id}/read")
    @Operation(summary = "Mark single notification as read")
    public ResponseEntity<Map<String, String>> markRead(
            @AuthenticationPrincipal GenPayPrincipal principal,
            @PathVariable("id") Long id) {
        notificationService.markAsRead(principal.userId(), id);
        return ResponseEntity.ok(Map.of("message", "Marked as read"));
    }

    @PostMapping("/read-all")
    @Operation(summary = "Mark all notifications as read")
    public ResponseEntity<Map<String, String>> markAllRead(@AuthenticationPrincipal GenPayPrincipal principal) {
        notificationService.markAllAsRead(principal.userId());
        return ResponseEntity.ok(Map.of("message", "All notifications marked as read"));
    }
}

