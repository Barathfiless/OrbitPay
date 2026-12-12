package com.genpay.notification;

import com.genpay.common.exception.ResourceNotFoundException;
import com.genpay.realtime.RealtimeMessagingService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class NotificationService {

    private static final Logger log = LoggerFactory.getLogger(NotificationService.class);

    private final NotificationRepository repository;
    private final RealtimeMessagingService realtimeMessagingService;

    public NotificationService(NotificationRepository repository,
                               RealtimeMessagingService realtimeMessagingService) {
        this.repository = repository;
        this.realtimeMessagingService = realtimeMessagingService;
    }

    @Transactional
    public void send(Long userId, NotificationType type, String message, String referenceId) {
        try {
            Notification notification = new Notification(userId, type, message, referenceId);
            notification = repository.save(notification);
            realtimeMessagingService.publishToUser(userId, "notification", NotificationResponse.from(notification));
        } catch (Exception e) {
            log.error("Failed to persist notification for user={}", userId, e);
        }
    }

    @Transactional(readOnly = true)
    public Page<NotificationResponse> getNotifications(Long userId, Pageable pageable) {
        return repository.findByUserIdOrderByCreatedAtDesc(userId, pageable)
                .map(NotificationResponse::from);
    }

    @Transactional(readOnly = true)
    public long getUnreadCount(Long userId) {
        return repository.countByUserIdAndReadFalse(userId);
    }

    @Transactional
    public void markAsRead(Long userId, Long notificationId) {
        Notification notification = repository.findByIdAndUserId(notificationId, userId)
                .orElseThrow(() -> new ResourceNotFoundException("Notification not found: " + notificationId));
        notification.markRead();
        repository.save(notification);
    }

    @Transactional
    public void markAllAsRead(Long userId) {
        repository.markAllAsReadForUser(userId);
    }
}

