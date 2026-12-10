package com.genpay.common;

import java.time.Instant;

/**
 * Standard API error format across all GenPay endpoints.
 * Guaranteed format: { code, message, details, correlationId, timestamp }
 */
public record ErrorResponse(
        String code,
        String message,
        Object details,
        String correlationId,
        Instant timestamp
) {
    public static ErrorResponse of(String code, String message, Object details, String correlationId) {
        return new ErrorResponse(code, message, details, correlationId, Instant.now());
    }
}

