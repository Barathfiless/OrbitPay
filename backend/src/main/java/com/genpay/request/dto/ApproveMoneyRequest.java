package com.genpay.request.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;

public record ApproveMoneyRequest(
        @NotBlank(message = "Transaction PIN is required")
        @Pattern(regexp = "^\\d{4,6}$", message = "PIN must be between 4 and 6 digits")
        String pin
) {
}

