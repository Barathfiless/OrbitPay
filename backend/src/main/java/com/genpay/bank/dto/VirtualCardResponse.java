package com.genpay.bank.dto;

import java.time.Instant;

public record VirtualCardResponse(
        Long id,
        Long bankId,
        String bankName,
        Long bankAccountRequestId,
        Long customerUserId,
        String accountNumber,
        String cardNumber,
        String cardHolderName,
        String expiryMonth,
        String expiryYear,
        String cvv,
        String network,
        String status,
        Instant createdAt
) {
}
