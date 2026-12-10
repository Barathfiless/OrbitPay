package com.genpay.transfer.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;

public record CreateTransferRequest(
        @NotBlank(message = "Recipient payment ID is required")
        String recipientPaymentId,

        @Positive(message = "Transfer amount must be strictly greater than zero")
        long amountMinor,

        @Size(max = 250, message = "Note cannot exceed 250 characters")
        String note,

        @NotBlank(message = "Transaction PIN is required")
        @Pattern(regexp = "^\\d{4,6}$", message = "PIN must be between 4 and 6 digits")
        String pin
) {
}

