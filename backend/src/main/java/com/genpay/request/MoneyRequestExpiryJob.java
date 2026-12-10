package com.genpay.request;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.List;

@Component
public class MoneyRequestExpiryJob {

    private static final Logger log = LoggerFactory.getLogger(MoneyRequestExpiryJob.class);

    private final MoneyRequestRepository repository;

    public MoneyRequestExpiryJob(MoneyRequestRepository repository) {
        this.repository = repository;
    }

    /**
     * Daily scheduled job to expire stale pending money requests after 7 days.
     */
    @Scheduled(cron = "0 0 0 * * *")
    @Transactional
    public void expireOldRequests() {
        List<MoneyRequest> expired = repository.findByStatusAndExpiresAtBefore(RequestStatus.PENDING, Instant.now());
        for (MoneyRequest req : expired) {
            req.transitionTo(RequestStatus.EXPIRED);
            repository.save(req);
        }
        if (!expired.isEmpty()) {
            log.info("Expired {} stale money requests", expired.size());
        }
    }
}

