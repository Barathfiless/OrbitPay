package com.genpay.request;

import com.genpay.common.exception.IllegalStateTransitionException;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.time.Instant;
import java.time.temporal.ChronoUnit;

import static org.junit.jupiter.api.Assertions.*;

@DisplayName("Money Request State Machine Tests")
class MoneyRequestStateMachineTest {

    @Test
    @DisplayName("Should allow happy path: PENDING -> APPROVED -> COMPLETED")
    void testHappyPath() {
        MoneyRequest req = new MoneyRequest(1L, 2L, 25000L, "Lunch", Instant.now().plus(7, ChronoUnit.DAYS));
        assertEquals(RequestStatus.PENDING, req.getStatus());

        req.transitionTo(RequestStatus.APPROVED);
        assertEquals(RequestStatus.APPROVED, req.getStatus());

        req.transitionTo(RequestStatus.COMPLETED);
        assertEquals(RequestStatus.COMPLETED, req.getStatus());
    }

    @Test
    @DisplayName("Should allow declining: PENDING -> DECLINED")
    void testDecline() {
        MoneyRequest req = new MoneyRequest(1L, 2L, 25000L, "Dinner", Instant.now().plus(7, ChronoUnit.DAYS));
        req.transitionTo(RequestStatus.DECLINED);
        assertEquals(RequestStatus.DECLINED, req.getStatus());

        assertThrows(IllegalStateTransitionException.class, () -> req.transitionTo(RequestStatus.APPROVED));
    }

    @Test
    @DisplayName("Should allow cancellation by requester: PENDING -> CANCELLED")
    void testCancel() {
        MoneyRequest req = new MoneyRequest(1L, 2L, 25000L, "Tickets", Instant.now().plus(7, ChronoUnit.DAYS));
        req.transitionTo(RequestStatus.CANCELLED);
        assertEquals(RequestStatus.CANCELLED, req.getStatus());

        assertThrows(IllegalStateTransitionException.class, () -> req.transitionTo(RequestStatus.COMPLETED));
    }

    @Test
    @DisplayName("Should allow expiry: PENDING -> EXPIRED")
    void testExpiry() {
        MoneyRequest req = new MoneyRequest(1L, 2L, 25000L, "Bill", Instant.now().plus(7, ChronoUnit.DAYS));
        req.transitionTo(RequestStatus.EXPIRED);
        assertEquals(RequestStatus.EXPIRED, req.getStatus());

        assertThrows(IllegalStateTransitionException.class, () -> req.transitionTo(RequestStatus.APPROVED));
    }
}

