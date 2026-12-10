package com.genpay.common.exception;

import com.genpay.common.MoneyUtils;
import org.springframework.http.HttpStatus;

public class InsufficientFundsException extends GenPayException {
    public InsufficientFundsException(long currentBalanceMinor, long attemptedAmountMinor) {
        super(
                "INSUFFICIENT_FUNDS",
                String.format("Available balance (%s) is insufficient for transaction amount (%s)",
                        MoneyUtils.formatInr(currentBalanceMinor),
                        MoneyUtils.formatInr(attemptedAmountMinor)),
                HttpStatus.BAD_REQUEST,
                java.util.Map.of(
                        "availableBalanceMinor", currentBalanceMinor,
                        "attemptedAmountMinor", attemptedAmountMinor
                )
        );
    }
}

