package com.genpay.common.exception;

import org.springframework.http.HttpStatus;

public class AccountFrozenException extends GenPayException {
    public AccountFrozenException(String message) {
        super("ACCOUNT_FROZEN", message, HttpStatus.FORBIDDEN);
    }
}

