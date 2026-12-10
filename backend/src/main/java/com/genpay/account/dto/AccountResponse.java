package com.genpay.account.dto;

import com.genpay.account.Account;
import com.genpay.account.AccountStatus;
import com.genpay.account.AccountType;
import com.genpay.common.MoneyUtils;

import java.time.Instant;

public record AccountResponse(
        Long id,
        Long userId,
        AccountType type,
        String currency,
        long balanceMinor,
        String formattedBalance,
        AccountStatus status,
        long perTxnLimitMinor,
        long dailyLimitMinor,
        Instant createdAt
) {
    public static AccountResponse from(Account account) {
        return new AccountResponse(
                account.getId(),
                account.getUserId(),
                account.getType(),
                account.getCurrency(),
                account.getBalanceMinor(),
                MoneyUtils.formatInr(account.getBalanceMinor()),
                account.getStatus(),
                account.getPerTxnLimitMinor(),
                account.getDailyLimitMinor(),
                account.getCreatedAt()
        );
    }
}

