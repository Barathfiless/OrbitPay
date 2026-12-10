package com.genpay.account.dto;

import jakarta.validation.constraints.Positive;

public record UpdateLimitsRequest(
        @Positive(message = "Per-transaction limit must be positive")
        Long perTxnLimitMinor,

        @Positive(message = "Daily send limit must be positive")
        Long dailyLimitMinor
) {
}

