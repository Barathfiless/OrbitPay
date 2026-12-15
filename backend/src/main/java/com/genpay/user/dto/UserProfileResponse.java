package com.genpay.user.dto;

import com.genpay.user.User;
import com.genpay.user.UserRole;
import com.genpay.user.UserStatus;

import java.time.Instant;

public record UserProfileResponse(
        Long id,
        String email,
        String displayName,
        String paymentId,
        String phoneNumber,
        UserRole role,
        UserStatus status,
        boolean pinSet,
        boolean securityPinSet,
        boolean atmPinSet,
        boolean pinLocked,
        Instant pinLockedUntil,
        Instant createdAt
) {
    public static UserProfileResponse from(User user) {
        return new UserProfileResponse(
                user.getId(),
                user.getEmail(),
                user.getDisplayName(),
                user.getPaymentId(),
                user.getPhoneNumber(),
                user.getRole(),
                user.getStatus(),
                user.isPinSet(),
                user.isSecurityPinSet(),
                user.isAtmPinSet(),
                user.isPinLocked(),
                user.getPinLockedUntil(),
                user.getCreatedAt()
        );
    }
}

