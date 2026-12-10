package com.genpay.admin.dto;

import jakarta.validation.constraints.NotBlank;

public record ReverseTransferRequest(
        @NotBlank(message = "Reason for reversal is required for audit trail")
        String reason
) {
}

