package com.genpay.user.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record UpdateProfileRequest(
        @NotBlank(message = "Display name cannot be blank")
        @Size(min = 2, max = 50, message = "Display name must be between 2 and 50 characters")
        String displayName,

        @Size(max = 32, message = "Phone number cannot exceed 32 characters")
        String phoneNumber
) {
}

