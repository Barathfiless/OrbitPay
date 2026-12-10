package com.genpay.common.exception;

import org.springframework.http.HttpStatus;
import java.time.Instant;

public class PinLockedException extends GenPayException {
    public PinLockedException(Instant lockedUntil) {
        super(
                "PIN_LOCKED",
                "Transaction PIN is locked due to too many failed attempts. Try again later.",
                HttpStatus.LOCKED,
                java.util.Map.of("lockedUntil", lockedUntil)
        );
    }
}

