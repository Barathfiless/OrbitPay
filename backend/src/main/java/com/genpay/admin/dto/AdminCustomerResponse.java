package com.genpay.admin.dto;

import com.genpay.account.AccountStatus;
import com.genpay.user.UserStatus;
import java.time.Instant;

public record AdminCustomerResponse(
        Long userId,
        String displayName,
        String email,
        String paymentId,
        String phoneNumber,
        UserStatus userStatus,
        Long accountId,
        String accountNumber,
        AccountStatus accountStatus,
        String formattedBalance,
        Long bankId,
        String bankName,
        String upiId,
        String freezeType,
        String freezeReason,
        Instant frozenUntil,
        long totalTransactions,
        Instant createdAt
) {
}
