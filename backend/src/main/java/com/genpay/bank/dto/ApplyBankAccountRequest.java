package com.genpay.bank.dto;

import jakarta.validation.constraints.NotEmpty;
import java.util.Map;

public record ApplyBankAccountRequest(
        @NotEmpty(message = "Form details are required")
        Map<String, String> formData
) {
}
