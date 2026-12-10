package com.genpay.idempotency;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;

@Component
public class IdempotencyCleanupJob {

    private static final Logger log = LoggerFactory.getLogger(IdempotencyCleanupJob.class);

    private final IdempotencyRecordRepository repository;

    public IdempotencyCleanupJob(IdempotencyRecordRepository repository) {
        this.repository = repository;
    }

    /**
     * Purges expired idempotency records every hour.
     */
    @Scheduled(cron = "0 0 * * * *")
    @Transactional
    public void cleanupExpiredRecords() {
        int deleted = repository.deleteExpiredRecords(Instant.now());
        if (deleted > 0) {
            log.info("Idempotency cleanup job purged {} expired records", deleted);
        }
    }
}

