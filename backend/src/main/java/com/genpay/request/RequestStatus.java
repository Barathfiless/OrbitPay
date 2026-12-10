package com.genpay.request;

import com.genpay.common.exception.IllegalStateTransitionException;

/**
 * State machine for money requests:
 * PENDING -> APPROVED -> COMPLETED
 * PENDING -> DECLINED
 * PENDING -> CANCELLED
 * PENDING -> EXPIRED
 */
public enum RequestStatus {
    PENDING,
    APPROVED,
    COMPLETED,
    DECLINED,
    CANCELLED,
    EXPIRED;

    public void validateTransition(RequestStatus next) {
        boolean valid = switch (this) {
            case PENDING -> next == APPROVED || next == DECLINED || next == CANCELLED || next == EXPIRED;
            case APPROVED -> next == COMPLETED;
            case COMPLETED, DECLINED, CANCELLED, EXPIRED -> false;
        };

        if (!valid) {
            throw new IllegalStateTransitionException("MoneyRequest", this.name(), next.name());
        }
    }
}

