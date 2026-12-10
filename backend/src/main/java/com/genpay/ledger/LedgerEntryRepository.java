package com.genpay.ledger;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface LedgerEntryRepository extends JpaRepository<LedgerEntry, Long> {

    @Query("SELECT e FROM LedgerEntry e JOIN FETCH e.ledgerTransaction WHERE e.account.id = :accountId ORDER BY e.createdAt DESC, e.id DESC")
    Page<LedgerEntry> findByAccountIdWithTransaction(@Param("accountId") Long accountId, Pageable pageable);

    @Query("SELECT e FROM LedgerEntry e JOIN FETCH e.ledgerTransaction WHERE e.account.id = :accountId ORDER BY e.createdAt ASC, e.id ASC")
    List<LedgerEntry> findAllByAccountIdAsc(@Param("accountId") Long accountId);

    @Query("SELECT COALESCE(SUM(e.amountMinor), 0) FROM LedgerEntry e WHERE e.account.id = :accountId AND e.direction = :direction")
    long sumByAccountIdAndDirection(@Param("accountId") Long accountId, @Param("direction") EntryDirection direction);

    @Query("SELECT COALESCE(SUM(e.amountMinor), 0) FROM LedgerEntry e WHERE e.direction = com.genpay.ledger.EntryDirection.DEBIT")
    long sumAllDebits();

    @Query("SELECT COALESCE(SUM(e.amountMinor), 0) FROM LedgerEntry e WHERE e.direction = com.genpay.ledger.EntryDirection.CREDIT")
    long sumAllCredits();

    /**
     * Finds transaction IDs where total debits != total credits (Invariant 1).
     */
    @Query(value = """
        SELECT tx.id
        FROM ledger_transactions tx
        JOIN ledger_entries e ON tx.id = e.ledger_transaction_id
        GROUP BY tx.id
        HAVING SUM(CASE WHEN e.direction = 'DEBIT' THEN e.amount_minor ELSE 0 END) <>
               SUM(CASE WHEN e.direction = 'CREDIT' THEN e.amount_minor ELSE 0 END)
    """, nativeQuery = true)
    List<Long> findUnbalancedTransactionIds();
}

