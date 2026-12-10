package com.genpay.upi.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

public record SetupUpiRequest(
        @NotNull(message = "Please select a bank")
        Long bankId,

        @NotBlank(message = "Please enter your linked mobile number")
        String phoneNumber
) {
}
