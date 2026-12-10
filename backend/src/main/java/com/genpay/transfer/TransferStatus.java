package com.genpay.transfer;

import com.genpay.common.exception.IllegalStateTransitionException;

import java.util.Set;

/**
 * Strict state machine for transfers:
 * CREATED -> COMPLETED -> REVERSED (admin only)
 * CREATED -> FAILED
 */
public enum TransferStatus {
    CREATED,
    COMPLETED,
    FAILED,
    REVERSED;

    public void validateTransition(TransferStatus next) {
        boolean valid = switch (this) {
            case CREATED -> next == COMPLETED || next == FAILED;
            case COMPLETED -> next == REVERSED;
            case FAILED, REVERSED -> false;
        };

        if (!valid) {
            throw new IllegalStateTransitionException("Transfer", this.name(), next.name());
        }
    }
}

