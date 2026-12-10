package com.genpay.bank.dto;

import com.genpay.bank.BankAccountRequestStatus;
import java.time.Instant;
import java.util.Map;

public record BankAccountRequestResponse(
        Long id,
        Long bankId,
        String bankName,
        Long customerUserId,
        String customerName,
        String customerEmail,
        String customerPaymentId,
        Map<String, String> formData,
        BankAccountRequestStatus status,
        String accountNumber,
        Long linkedAccountId,
        String rejectionReason,
        Instant reviewedAt,
        Instant createdAt
) {
}
