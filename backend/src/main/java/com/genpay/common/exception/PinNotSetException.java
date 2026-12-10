package com.genpay.common.exception;

import org.springframework.http.HttpStatus;

public class PinNotSetException extends GenPayException {
    public PinNotSetException() {
        super(
                "PIN_NOT_SET",
                "Transaction PIN has not been configured. Please set your 4-6 digit PIN in Profile & Security.",
                HttpStatus.BAD_REQUEST
        );
    }
}

