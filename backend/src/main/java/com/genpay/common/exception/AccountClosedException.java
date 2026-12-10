package com.genpay.common.exception;

import org.springframework.http.HttpStatus;

public class AccountClosedException extends GenPayException {
    public AccountClosedException(String message) {
        super("ACCOUNT_CLOSED", message, HttpStatus.BAD_REQUEST);
    }
}

