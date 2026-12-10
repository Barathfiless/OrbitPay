package com.genpay.bank.dto;

public record ReviewDecisionRequest(
        boolean approved,
        String rejectionReason
) {
}
