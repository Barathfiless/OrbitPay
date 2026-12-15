package com.genpay.bank.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record RegisterBankRequest(
        @NotBlank(message = "Bank name is required")
        @Size(min = 2, max = 150, message = "Bank name must be between 2 and 150 characters")
        String bankName,

        @NotBlank(message = "Organization email is required")
        @Email(message = "Organization email must be a valid email address")
        String organizationEmail,

        @NotBlank(message = "Address is required")
        @Size(min = 5, max = 500, message = "Address must be between 5 and 500 characters")
        String address,

        @NotBlank(message = "Location image proof is required")
        String locationImageProof,

        String bankLogo
) {
}
