package com.genpay.config;

import org.springframework.stereotype.Component;

import java.util.concurrent.atomic.AtomicBoolean;

/**
 * Test failure injection coordinator.
 * Used exclusively in automated tests to simulate sudden JVM or database failures mid-transaction.
 */
@Component
public class FailureInjectionConfig {

    private final AtomicBoolean failAfterDebit = new AtomicBoolean(false);

    public boolean isFailAfterDebit() {
        return failAfterDebit.get();
    }

    public void setFailAfterDebit(boolean fail) {
        this.failAfterDebit.set(fail);
    }

    public void reset() {
        this.failAfterDebit.set(false);
    }
}

