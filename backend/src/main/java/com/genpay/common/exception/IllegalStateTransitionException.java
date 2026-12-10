package com.genpay.common.exception;

import org.springframework.http.HttpStatus;

public class IllegalStateTransitionException extends GenPayException {
    public IllegalStateTransitionException(String entityName, String currentState, String attemptedState) {
        super(
                "ILLEGAL_STATE_TRANSITION",
                String.format("Cannot transition %s from state %s to %s", entityName, currentState, attemptedState),
                HttpStatus.CONFLICT,
                java.util.Map.of("entity", entityName, "current", currentState, "attempted", attemptedState)
        );
    }
}

