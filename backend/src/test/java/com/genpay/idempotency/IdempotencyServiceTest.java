package com.genpay.idempotency;

import com.genpay.common.exception.IdempotencyConflictException;
import com.genpay.common.exception.IdempotencyPayloadMismatchException;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;

import java.util.UUID;
import java.util.concurrent.*;
import java.util.concurrent.atomic.AtomicInteger;

import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest
@ActiveProfiles("test")
@DisplayName("Idempotency Service Tests")
class IdempotencyServiceTest {

    @Autowired
    private IdempotencyService idempotencyService;

    record SamplePayload(String recipient, long amount, String note) {}
    record SampleResult(String status, long id) {}

    @Test
    @DisplayName("Should execute once and return cached response on replay with identical payload")
    void testIdenticalKeyReturnsCached() {
        Long userId = 100L;
        String key = UUID.randomUUID().toString();
        SamplePayload payload = new SamplePayload("alice@genpay", 50000L, "Coffee");

        AtomicInteger callCount = new AtomicInteger(0);

        SampleResult first = idempotencyService.execute(userId, key, "/api/transfers", payload, SampleResult.class, () -> {
            callCount.incrementAndGet();
            return new SampleResult("SUCCESS", 12345L);
        });

        assertEquals(1, callCount.get());
        assertEquals(12345L, first.id());

        // Replay identical key and payload
        SampleResult second = idempotencyService.execute(userId, key, "/api/transfers", payload, SampleResult.class, () -> {
            callCount.incrementAndGet();
            return new SampleResult("SUCCESS", 99999L);
        });

        // The supplier MUST NOT have been invoked a second time!
        assertEquals(1, callCount.get());
        assertEquals(12345L, second.id(), "Must return cached payload from first execution");
    }

    @Test
    @DisplayName("Should reject key reuse with mismatched payload (HTTP 422)")
    void testKeyReuseWithMismatchedPayloadThrows422() {
        Long userId = 101L;
        String key = UUID.randomUUID().toString();
        SamplePayload payloadA = new SamplePayload("alice@genpay", 50000L, "Rent");
        SamplePayload payloadB = new SamplePayload("bob@genpay", 75000L, "Altered Amount!");

        idempotencyService.execute(userId, key, "/api/transfers", payloadA, SampleResult.class, () ->
                new SampleResult("SUCCESS", 101L)
        );

        assertThrows(IdempotencyPayloadMismatchException.class, () ->
                idempotencyService.execute(userId, key, "/api/transfers", payloadB, SampleResult.class, () ->
                        new SampleResult("SUCCESS", 102L)
                )
        );
    }

    @Test
    @DisplayName("Duplicate storm: 20 concurrent threads submitting identical key execute underlying action exactly once")
    void testConcurrentDuplicateStorm() throws Exception {
        Long userId = 102L;
        String key = UUID.randomUUID().toString();
        SamplePayload payload = new SamplePayload("charlie@genpay", 20000L, "Duplicate storm test");

        int threadCount = 20;
        ExecutorService executor = Executors.newFixedThreadPool(threadCount);
        CyclicBarrier barrier = new CyclicBarrier(threadCount);
        CountDownLatch latch = new CountDownLatch(threadCount);

        AtomicInteger executionCounter = new AtomicInteger(0);
        AtomicInteger successCounter = new AtomicInteger(0);
        AtomicInteger conflictCounter = new AtomicInteger(0);

        for (int i = 0; i < threadCount; i++) {
            executor.submit(() -> {
                try {
                    barrier.await();
                    SampleResult res = idempotencyService.execute(userId, key, "/api/transfers", payload, SampleResult.class, () -> {
                        executionCounter.incrementAndGet();
                        try {
                            Thread.sleep(50); // Simulate processing time
                        } catch (InterruptedException ignored) {}
                        return new SampleResult("SUCCESS", 999L);
                    });
                    if (res != null && res.id() == 999L) {
                        successCounter.incrementAndGet();
                    }
                } catch (IdempotencyConflictException e) {
                    conflictCounter.incrementAndGet();
                } catch (Exception e) {
                    // unexpected
                } finally {
                    latch.countDown();
                }
            });
        }

        assertTrue(latch.await(10, TimeUnit.SECONDS));
        executor.shutdown();

        // Exactly ONE thread must have executed the underlying action!
        assertEquals(1, executionCounter.get(), "Underlying action must be executed exactly once");
        assertTrue(successCounter.get() >= 1, "At least one call must succeed");
    }
}

