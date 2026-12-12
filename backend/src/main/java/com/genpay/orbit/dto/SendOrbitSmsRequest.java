package com.genpay.orbit.dto;

import jakarta.validation.constraints.NotBlank;

public record SendOrbitSmsRequest(
        @NotBlank(message = "Message body cannot be blank")
        String message,
        String phoneNumber
) {
}
