package com.genpay.transfer;

import com.genpay.common.exception.IllegalStateTransitionException;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.*;

@DisplayName("Transfer State Machine Tests")
class TransferStateMachineTest {

    @Test
    @DisplayName("Should allow valid transitions: CREATED -> COMPLETED -> REVERSED")
    void testValidTransitions() {
        Transfer transfer = new Transfer(1L, 2L, 50000L, "Rent", "key-1");
        assertEquals(TransferStatus.CREATED, transfer.getStatus());

        transfer.transitionTo(TransferStatus.COMPLETED);
        assertEquals(TransferStatus.COMPLETED, transfer.getStatus());
        assertNotNull(transfer.getCompletedAt());

        transfer.transitionTo(TransferStatus.REVERSED);
        assertEquals(TransferStatus.REVERSED, transfer.getStatus());
    }

    @Test
    @DisplayName("Should allow valid transition: CREATED -> FAILED")
    void testFailedTransition() {
        Transfer transfer = new Transfer(1L, 2L, 50000L, "Groceries", "key-2");
        transfer.markFailed(TransferFailureCode.INSUFFICIENT_FUNDS);

        assertEquals(TransferStatus.FAILED, transfer.getStatus());
        assertEquals(TransferFailureCode.INSUFFICIENT_FUNDS, transfer.getFailureCode());
    }

    @Test
    @DisplayName("Should reject illegal transition: FAILED -> COMPLETED")
    void testIllegalTransitionFromFailed() {
        Transfer transfer = new Transfer(1L, 2L, 50000L, "Coffee", "key-3");
        transfer.markFailed(TransferFailureCode.PER_TXN_LIMIT_EXCEEDED);

        assertThrows(IllegalStateTransitionException.class, () -> transfer.transitionTo(TransferStatus.COMPLETED));
    }

    @Test
    @DisplayName("Should reject illegal transition: REVERSED -> COMPLETED")
    void testIllegalTransitionFromReversed() {
        Transfer transfer = new Transfer(1L, 2L, 50000L, "Gift", "key-4");
        transfer.transitionTo(TransferStatus.COMPLETED);
        transfer.transitionTo(TransferStatus.REVERSED);

        assertThrows(IllegalStateTransitionException.class, () -> transfer.transitionTo(TransferStatus.COMPLETED));
        assertThrows(IllegalStateTransitionException.class, () -> transfer.transitionTo(TransferStatus.FAILED));
    }
}

