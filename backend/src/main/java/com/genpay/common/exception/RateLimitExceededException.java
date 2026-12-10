package com.genpay.common.exception;

import org.springframework.http.HttpStatus;

public class RateLimitExceededException extends GenPayException {
    public RateLimitExceededException(String endpoint) {
        super(
                "RATE_LIMIT_EXCEEDED",
                "Rate limit exceeded for " + endpoint + ". Please wait before trying again.",
                HttpStatus.TOO_MANY_REQUESTS
        );
    }
}

