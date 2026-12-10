package com.genpay.upi.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record SendUpiChatTextRequest(
        @NotNull(message = "Recipient user is required")
        Long peerUserId,

        @NotBlank(message = "Message cannot be empty")
        @Size(max = 1000, message = "Message cannot exceed 1000 characters")
        String text
) {
}
