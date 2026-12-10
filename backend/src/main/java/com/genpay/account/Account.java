package com.genpay.account;

import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(name = "accounts")
public class Account {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "user_id")
    private Long userId;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private AccountType type = AccountType.USER_WALLET;

    @Column(nullable = false, length = 10)
    private String currency = "INR";

    /**
     * Fast-read cached balance in paise.
     * Guaranteed invariant: balanceMinor == sum(CREDIT entries) - sum(DEBIT entries).
     * Only LedgerService may mutate this field!
     */
    @Column(name = "balance_minor", nullable = false)
    private long balanceMinor = 0L;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private AccountStatus status = AccountStatus.ACTIVE;

    @Column(name = "freeze_type", length = 32)
    private String freezeType;

    @Column(name = "freeze_reason", length = 500)
    private String freezeReason;

    @Column(name = "frozen_until")
    private Instant frozenUntil;

    @Column(name = "per_txn_limit_minor", nullable = false)
    private long perTxnLimitMinor = 5000000L; // Default ₹50,000.00

    @Column(name = "daily_limit_minor", nullable = false)
    private long dailyLimitMinor = 10000000L; // Default ₹100,000.00

    @Version
    @Column(nullable = false)
    private Long version = 0L;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt = Instant.now();

    public Account() {
    }

    public Account(Long userId, AccountType type, String currency) {
        this.userId = userId;
        this.type = type != null ? type : AccountType.USER_WALLET;
        this.currency = currency != null ? currency : "INR";
        this.balanceMinor = 0L;
        this.status = AccountStatus.ACTIVE;
        this.createdAt = Instant.now();
    }

    public boolean isActive() {
        return this.status == AccountStatus.ACTIVE;
    }

    public boolean isFrozen() {
        return this.status == AccountStatus.FROZEN;
    }

    public boolean isClosed() {
        return this.status == AccountStatus.CLOSED;
    }

    /**
     * Mutator for cached balance, called exclusively by LedgerService during atomic entry creation.
     */
    public void updateCachedBalance(long newBalanceMinor) {
        this.balanceMinor = newBalanceMinor;
    }

    // Getters and Setters

    public Long getId() {
        return id;
    }

    public void setId(Long id) {
        this.id = id;
    }

    public Long getUserId() {
        return userId;
    }

    public void setUserId(Long userId) {
        this.userId = userId;
    }

    public AccountType getType() {
        return type;
    }

    public void setType(AccountType type) {
        this.type = type;
    }

    public String getCurrency() {
        return currency;
    }

    public void setCurrency(String currency) {
        this.currency = currency;
    }

    public long getBalanceMinor() {
        return balanceMinor;
    }

    public AccountStatus getStatus() {
        return status;
    }

    public void setStatus(AccountStatus status) {
        this.status = status;
    }

    public String getFreezeType() {
        return freezeType;
    }

    public void setFreezeType(String freezeType) {
        this.freezeType = freezeType;
    }

    public String getFreezeReason() {
        return freezeReason;
    }

    public void setFreezeReason(String freezeReason) {
        this.freezeReason = freezeReason;
    }

    public Instant getFrozenUntil() {
        return frozenUntil;
    }

    public void setFrozenUntil(Instant frozenUntil) {
        this.frozenUntil = frozenUntil;
    }

    public long getPerTxnLimitMinor() {
        return perTxnLimitMinor;
    }

    public void setPerTxnLimitMinor(long perTxnLimitMinor) {
        this.perTxnLimitMinor = perTxnLimitMinor;
    }

    public long getDailyLimitMinor() {
        return dailyLimitMinor;
    }

    public void setDailyLimitMinor(long dailyLimitMinor) {
        this.dailyLimitMinor = dailyLimitMinor;
    }

    public Long getVersion() {
        return version;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }
}

