package com.genpay.admin.dto;

import com.genpay.bank.BankStatus;
import java.time.Instant;

public record AdminRegisteredBankResponse(
        Long id,
        String bankName,
        String organizationEmail,
        String address,
        String locationImageProof,
        String bankLogo,
        String managerName,
        String managerEmail,
        BankStatus status,
        boolean serverPaused,
        long totalCustomerAccounts,
        long totalTransactions,
        Instant reviewedAt,
        Instant createdAt
) {
}
