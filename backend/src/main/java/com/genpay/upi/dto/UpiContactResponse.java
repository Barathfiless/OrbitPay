package com.genpay.upi.dto;

import java.time.Instant;

public record UpiContactResponse(
        Long userId,
        String displayName,
        String email,
        String paymentId,
        String upiId,
        String phoneNumber,
        String bankName,
        boolean accountActive,
        String lastMessage,
        Instant lastActivityAt,
        String avatarUrl
) {
}
