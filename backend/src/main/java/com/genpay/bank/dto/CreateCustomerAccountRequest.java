package com.genpay.bank.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.util.Map;

public record CreateCustomerAccountRequest(
        @NotBlank(message = "Customer full name is required")
        @Size(min = 2, max = 100, message = "Customer name must be between 2 and 100 characters")
        String customerName,

        @NotBlank(message = "Customer email is required")
        @Email(message = "Customer email must be valid")
        String customerEmail,

        @Size(max = 32, message = "Customer phone cannot exceed 32 characters")
        String customerPhone,

        Long initialDepositMinor,

        Map<String, String> formData
) {
}
