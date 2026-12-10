package com.genpay.account.dto;

import jakarta.validation.constraints.Positive;

public record AddFundsRequest(
        @Positive(message = "Amount must be positive")
        Long amountMinor
) {
}

