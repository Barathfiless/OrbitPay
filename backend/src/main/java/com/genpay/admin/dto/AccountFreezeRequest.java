package com.genpay.admin.dto;

import jakarta.validation.constraints.NotNull;

public record AccountFreezeRequest(
        @NotNull(message = "Freeze status is required")
        Boolean freeze,

        String reason
) {
}

