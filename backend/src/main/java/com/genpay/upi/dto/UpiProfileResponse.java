package com.genpay.upi.dto;

import java.time.Instant;

public record UpiProfileResponse(
        Long id,
        Long userId,
        Long bankId,
        String bankName,
        String accountNumber,
        String phoneNumber,
        String upiId,
        String qrPayload,
        boolean active,
        Instant createdAt
) {
}
