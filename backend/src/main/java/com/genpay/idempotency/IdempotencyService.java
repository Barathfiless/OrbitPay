package com.genpay.idempotency;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.genpay.common.exception.IdempotencyConflictException;
import com.genpay.common.exception.IdempotencyPayloadMismatchException;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.UnexpectedRollbackException;
import org.springframework.transaction.support.TransactionTemplate;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.HexFormat;
import java.util.Optional;
import java.util.function.Supplier;

/**
 * Idempotency manager enforcing once-and-only-once semantics for money-moving operations.
 * <p>
 * Database unique constraint on (user_id, idempotency_key) guarantees atomic mutual exclusion.
 * - Same key + same hash -> Returns cached response directly.
 * - Same key + different hash -> 422 Unprocessable Entity.
 * - Same key still in progress -> 409 Conflict.
 */
@Service
public class IdempotencyService {

    private static final Logger log = LoggerFactory.getLogger(IdempotencyService.class);

    private final IdempotencyRecordRepository repository;
    private final ObjectMapper objectMapper;
    private final TransactionTemplate requiresNewTx;

    public IdempotencyService(IdempotencyRecordRepository repository,
                              ObjectMapper objectMapper,
                              PlatformTransactionManager transactionManager) {
        this.repository = repository;
        this.objectMapper = objectMapper;
        this.requiresNewTx = new TransactionTemplate(transactionManager);
        this.requiresNewTx.setPropagationBehavior(TransactionDefinition.PROPAGATION_REQUIRES_NEW);
    }

    public <T> T execute(Long userId,
                         String idempotencyKey,
                         String endpoint,
                         Object requestPayload,
                         Class<T> responseClass,
                         Supplier<T> action) {
        if (idempotencyKey == null || idempotencyKey.isBlank()) {
            // If no idempotency key was supplied, execute normally without idempotency caching
            return action.get();
        }

        String requestJson;
        try {
            requestJson = objectMapper.writeValueAsString(requestPayload);
        } catch (JsonProcessingException e) {
            requestJson = requestPayload.toString();
        }
        String requestHash = computeSha256(requestJson);

        // 1. Reserve the key atomically in a separate transaction
        Long recordId = reserveKey(userId, idempotencyKey, endpoint, requestHash);

        if (recordId == null) {
            // Key already existed. Check status and payload hash.
            IdempotencyRecord existing = repository.findByUserIdAndIdempotencyKey(userId, idempotencyKey)
                    .orElseThrow(() -> new IdempotencyConflictException(idempotencyKey));

            if (existing.isInFlight()) {
                log.info("Idempotent request in-flight for user={}, key={}", userId, idempotencyKey);
                throw new IdempotencyConflictException(idempotencyKey);
            }

            if (!existing.getRequestHash().equals(requestHash)) {
                log.warn("Idempotency key reuse with mismatched payload: user={}, key={}", userId, idempotencyKey);
                throw new IdempotencyPayloadMismatchException(idempotencyKey);
            }

            // Return cached response
            try {
                log.info("Returning cached idempotent response for user={}, key={}", userId, idempotencyKey);
                return objectMapper.readValue(existing.getResponseBody(), responseClass);
            } catch (JsonProcessingException e) {
                log.error("Failed to deserialize cached response for key: {}", idempotencyKey, e);
                throw new RuntimeException("Corrupted idempotency record", e);
            }
        }

        // 2. Perform the business action
        T result;
        try {
            result = action.get();
        } catch (Exception ex) {
            // Remove the in-flight reservation on failure so the user can retry with valid data
            clearReservation(recordId);
            throw ex;
        }

        // 3. Mark the record completed and cache the response
        completeReservation(recordId, result);

        return result;
    }

    private Long reserveKey(Long userId, String idempotencyKey, String endpoint, String requestHash) {
        if (repository.findByUserIdAndIdempotencyKey(userId, idempotencyKey).isPresent()) {
            return null;
        }
        try {
            return requiresNewTx.execute(status -> {
                Instant expiresAt = Instant.now().plus(24, ChronoUnit.HOURS);
                IdempotencyRecord record = new IdempotencyRecord(userId, idempotencyKey, endpoint, requestHash, expiresAt);
                IdempotencyRecord saved = repository.saveAndFlush(record);
                return saved.getId();
            });
        } catch (DataIntegrityViolationException | UnexpectedRollbackException ex) {
            // Key already claimed by another concurrent or prior request
            return null;
        }
    }

    private void clearReservation(Long recordId) {
        try {
            requiresNewTx.executeWithoutResult(status -> repository.deleteById(recordId));
        } catch (Exception e) {
            log.error("Failed to clear in-flight idempotency record #{}", recordId, e);
        }
    }

    private <T> void completeReservation(Long recordId, T result) {
        try {
            String json = objectMapper.writeValueAsString(result);
            requiresNewTx.executeWithoutResult(status -> {
                Optional<IdempotencyRecord> opt = repository.findById(recordId);
                opt.ifPresent(record -> {
                    record.markCompleted(200, json);
                    repository.save(record);
                });
            });
        } catch (Exception e) {
            log.error("Failed to update idempotency record #{} with result", recordId, e);
        }
    }

    private String computeSha256(String input) {
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            byte[] hash = digest.digest(input.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(hash);
        } catch (NoSuchAlgorithmException e) {
            throw new RuntimeException("SHA-256 algorithm missing in JVM", e);
        }
    }
}

