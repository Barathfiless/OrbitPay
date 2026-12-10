package com.genpay.transfer;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.time.Instant;
import java.util.List;
import java.util.Optional;

@Repository
public interface TransferRepository extends JpaRepository<Transfer, Long> {

    Optional<Transfer> findByIdempotencyKey(String idempotencyKey);

    @Query("""
        SELECT t FROM Transfer t
        WHERE (t.senderAccountId = :accountId OR t.receiverAccountId = :accountId)
          AND (:status IS NULL OR t.status = :status)
          AND (:fromTime IS NULL OR t.createdAt >= :fromTime)
          AND (:toTime IS NULL OR t.createdAt <= :toTime)
        ORDER BY t.createdAt DESC
    """)
    Page<Transfer> findAccountTransfersFiltered(
            @Param("accountId") Long accountId,
            @Param("status") TransferStatus status,
            @Param("fromTime") Instant fromTime,
            @Param("toTime") Instant toTime,
            Pageable pageable
    );

    @Query("""
        SELECT COALESCE(SUM(t.amountMinor), 0)
        FROM Transfer t
        WHERE t.senderAccountId = :senderAccountId
          AND t.status = com.genpay.transfer.TransferStatus.COMPLETED
          AND t.createdAt >= :startOfDay
    """)
    long sumCompletedAmountSentToday(
            @Param("senderAccountId") Long senderAccountId,
            @Param("startOfDay") Instant startOfDay
    );

    long countByStatus(TransferStatus status);

    @Query("""
        SELECT COUNT(t) FROM Transfer t
        WHERE t.senderAccountId = :senderAccountId
          AND t.status = com.genpay.transfer.TransferStatus.COMPLETED
          AND t.createdAt >= :since
    """)
    long countCompletedOutgoingSince(
            @Param("senderAccountId") Long senderAccountId,
            @Param("since") Instant since
    );

    @Query("""
        SELECT COUNT(t) FROM Transfer t
        WHERE t.senderAccountId IN :accountIds OR t.receiverAccountId IN :accountIds
    """)
    long countAllByAccountIds(@Param("accountIds") List<Long> accountIds);

    @Query("""
        SELECT COUNT(t) FROM Transfer t
        WHERE t.senderAccountId = :accountId OR t.receiverAccountId = :accountId
    """)
    long countAllBySingleAccountId(@Param("accountId") Long accountId);

    @Query("""
        SELECT t FROM Transfer t
        WHERE (t.senderAccountId = :accountA AND t.receiverAccountId = :accountB)
           OR (t.senderAccountId = :accountB AND t.receiverAccountId = :accountA)
        ORDER BY t.createdAt ASC
    """)
    List<Transfer> findTransfersBetweenAccounts(
            @Param("accountA") Long accountA,
            @Param("accountB") Long accountB
    );

    @Query("SELECT COALESCE(SUM(t.amountMinor), 0) FROM Transfer t WHERE t.status = com.genpay.transfer.TransferStatus.COMPLETED")
    long sumTotalCompletedVolume();

    /**
     * Checks if any duplicate idempotency keys produced duplicate completed transfers (Invariant 5).
     */
    @Query(value = """
        SELECT idempotency_key
        FROM transfers
        WHERE status = 'COMPLETED'
        GROUP BY idempotency_key
        HAVING COUNT(*) > 1
    """, nativeQuery = true)
    List<String> findDuplicateCompletedIdempotencyKeys();
}

