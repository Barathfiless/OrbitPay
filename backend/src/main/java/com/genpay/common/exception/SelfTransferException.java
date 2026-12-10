package com.genpay.common.exception;

import org.springframework.http.HttpStatus;

public class SelfTransferException extends GenPayException {
    public SelfTransferException() {
        super(
                "SELF_TRANSFER_PROHIBITED",
                "Sender and receiver accounts cannot be identical.",
                HttpStatus.BAD_REQUEST
        );
    }
}

