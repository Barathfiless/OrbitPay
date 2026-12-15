package com.genpay.upi.dto;

public record UpiResolveResponse(
        Long userId,
        String displayName,
        String email,
        String paymentId,
        String upiId,
        String bankName,
        String avatarUrl
) {
}
