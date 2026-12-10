package com.genpay.request.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;

public record CreateMoneyRequest(
        @NotBlank(message = "Payer payment ID is required")
        String payerPaymentId,

        @Positive(message = "Requested amount must be strictly greater than zero")
        long amountMinor,

        @Size(max = 250, message = "Note cannot exceed 250 characters")
        String note
) {
}

