package com.genpay.user.dto;

/**
 * Privacy-preserving lookup response.
 * Intentionally exposes only displayName and paymentId to prevent enumeration or leaking balances/emails.
 */
public record UserLookupResponse(
        String displayName,
        String paymentId
) {
}

