package com.genpay.transfer;

import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(name = "transfers")
public class Transfer {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "sender_account_id", nullable = false)
    private Long senderAccountId;

    @Column(name = "receiver_account_id", nullable = false)
    private Long receiverAccountId;

    @Column(name = "amount_minor", nullable = false)
    private long amountMinor;

    @Column(length = 500)
    private String note;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 32)
    private TransferStatus status = TransferStatus.CREATED;

    @Enumerated(EnumType.STRING)
    @Column(name = "failure_code", length = 64)
    private TransferFailureCode failureCode;

    @Column(name = "ledger_transaction_id")
    private Long ledgerTransactionId;

    @Column(name = "idempotency_key", nullable = false, length = 128)
    private String idempotencyKey;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt = Instant.now();

    @Column(name = "completed_at")
    private Instant completedAt;

    public Transfer() {
    }

    public Transfer(Long senderAccountId, Long receiverAccountId, long amountMinor, String note, String idempotencyKey) {
        this.senderAccountId = senderAccountId;
        this.receiverAccountId = receiverAccountId;
        this.amountMinor = amountMinor;
        this.note = note;
        this.idempotencyKey = idempotencyKey;
        this.status = TransferStatus.CREATED;
        this.createdAt = Instant.now();
    }

    public void transitionTo(TransferStatus next) {
        this.status.validateTransition(next);
        this.status = next;
        if (next == TransferStatus.COMPLETED) {
            this.completedAt = Instant.now();
        }
    }

    public void markFailed(TransferFailureCode failureCode) {
        transitionTo(TransferStatus.FAILED);
        this.failureCode = failureCode;
    }

    // Getters and Setters

    public Long getId() {
        return id;
    }

    public Long getSenderAccountId() {
        return senderAccountId;
    }

    public Long getReceiverAccountId() {
        return receiverAccountId;
    }

    public long getAmountMinor() {
        return amountMinor;
    }

    public String getNote() {
        return note;
    }

    public TransferStatus getStatus() {
        return status;
    }

    public TransferFailureCode getFailureCode() {
        return failureCode;
    }

    public Long getLedgerTransactionId() {
        return ledgerTransactionId;
    }

    public void setLedgerTransactionId(Long ledgerTransactionId) {
        this.ledgerTransactionId = ledgerTransactionId;
    }

    public String getIdempotencyKey() {
        return idempotencyKey;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }

    public Instant getCompletedAt() {
        return completedAt;
    }
}

