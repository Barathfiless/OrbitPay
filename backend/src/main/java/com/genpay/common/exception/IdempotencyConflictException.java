package com.genpay.common.exception;

import org.springframework.http.HttpStatus;

/**
 * Thrown when an identical Idempotency-Key is currently being processed concurrently.
 * HTTP 409 Conflict instructs the client to retry after backoff.
 */
public class IdempotencyConflictException extends GenPayException {
    public IdempotencyConflictException(String idempotencyKey) {
        super(
                "IDEMPOTENCY_IN_FLIGHT",
                "A request with Idempotency-Key '" + idempotencyKey + "' is currently in progress. Please retry shortly.",
                HttpStatus.CONFLICT,
                java.util.Map.of("idempotencyKey", idempotencyKey)
        );
    }
}

