package com.genpay.upi.dto;

import java.time.Instant;

public record UpiChatItemResponse(
        String id,
        String itemType,
        boolean fromMe,
        Long senderUserId,
        String senderName,
        String text,
        Long amountMinor,
        String formattedAmount,
        String status,
        String referenceId,
        Long requestId,
        Instant createdAt
) {
}
