package com.genpay.common.exception;

import org.springframework.http.HttpStatus;

public class InvalidPinException extends GenPayException {
    public InvalidPinException(int attemptsRemaining) {
        super(
                "INVALID_PIN",
                String.format("Invalid transaction PIN. %d attempts remaining before account lockout.", attemptsRemaining),
                HttpStatus.UNAUTHORIZED,
                java.util.Map.of("attemptsRemaining", attemptsRemaining)
        );
    }
}

