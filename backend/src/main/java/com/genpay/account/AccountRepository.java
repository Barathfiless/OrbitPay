package com.genpay.account;

import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface AccountRepository extends JpaRepository<Account, Long> {

    Optional<Account> findByUserId(Long userId);

    Optional<Account> findByUserIdAndType(Long userId, AccountType type);

    Optional<Account> findByType(AccountType type);

    /**
     * Pessimistic write lock for critical balance mutations.
     * Always combined with deterministic ID ordering to guarantee zero deadlocks.
     */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT a FROM Account a WHERE a.id = :id")
    Optional<Account> findByIdWithLock(@Param("id") Long id);

    /**
     * Recomputes sum of all accounts (must equal zero under double-entry conservation).
     */
    @Query("SELECT COALESCE(SUM(a.balanceMinor), 0) FROM Account a")
    long sumAllAccountBalances();

    /**
     * Finds any standard user wallet that violates the non-negative balance invariant.
     */
    @Query("SELECT a FROM Account a WHERE a.type = com.genpay.account.AccountType.USER_WALLET AND a.balanceMinor < 0")
    List<Account> findNegativeUserWallets();
}

