package com.genpay.common.exception;

import org.springframework.http.HttpStatus;

public class ResourceNotFoundException extends GenPayException {
    public ResourceNotFoundException(String message) {
        super("RESOURCE_NOT_FOUND", message, HttpStatus.NOT_FOUND);
    }
}

