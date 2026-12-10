package com.genpay.common.exception;

import org.springframework.http.HttpStatus;

/**
 * Thrown during automated resilience tests to simulate a crash mid-transaction
 * (e.g. after debiting sender but before crediting receiver).
 * Proves that Spring's @Transactional completely rolls back all operations.
 */
public class InjectedFailureException extends GenPayException {
    public InjectedFailureException(String message) {
        super("INJECTED_FAILURE_TEST", message, HttpStatus.INTERNAL_SERVER_ERROR);
    }
}

