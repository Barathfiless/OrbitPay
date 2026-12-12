package com.genpay.orbit.dto;

import jakarta.validation.constraints.NotBlank;

public record IncomingSmsWebhookRequest(
        @NotBlank(message = "Sender phone number is required")
        String from,
        @NotBlank(message = "SMS body is required")
        String body
) {
}
