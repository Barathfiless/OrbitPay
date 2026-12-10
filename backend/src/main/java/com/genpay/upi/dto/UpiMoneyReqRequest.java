package com.genpay.upi.dto;

import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Size;

public record UpiMoneyReqRequest(
        Long peerUserId,
        String recipient,

        @Min(value = 100, message = "Minimum request amount is ₹1.00")
        long amountMinor,

        @Size(max = 250, message = "Note cannot exceed 250 characters")
        String note
) {
}
