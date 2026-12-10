package com.genpay.common.exception;

import org.springframework.http.HttpStatus;

/**
 * Thrown when an Idempotency-Key is reused with a different request payload.
 * HTTP 422 Unprocessable Entity prevents duplicate execution with altered parameters.
 */
public class IdempotencyPayloadMismatchException extends GenPayException {
    public IdempotencyPayloadMismatchException(String idempotencyKey) {
        super(
                "IDEMPOTENCY_KEY_REUSE_MISMATCH",
                "Idempotency-Key '" + idempotencyKey + "' was previously submitted with a different request payload.",
                HttpStatus.UNPROCESSABLE_ENTITY,
                java.util.Map.of("idempotencyKey", idempotencyKey)
        );
    }
}

