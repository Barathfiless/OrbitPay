package com.genpay.request;

import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(name = "money_requests")
public class MoneyRequest {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "requester_account_id", nullable = false)
    private Long requesterAccountId;

    @Column(name = "payer_account_id", nullable = false)
    private Long payerAccountId;

    @Column(name = "amount_minor", nullable = false)
    private long amountMinor;

    @Column(length = 500)
    private String note;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 32)
    private RequestStatus status = RequestStatus.PENDING;

    @Column(name = "transfer_id")
    private Long transferId;

    @Column(name = "expires_at", nullable = false)
    private Instant expiresAt;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt = Instant.now();

    public MoneyRequest() {
    }

    public MoneyRequest(Long requesterAccountId, Long payerAccountId, long amountMinor, String note, Instant expiresAt) {
        this.requesterAccountId = requesterAccountId;
        this.payerAccountId = payerAccountId;
        this.amountMinor = amountMinor;
        this.note = note;
        this.status = RequestStatus.PENDING;
        this.expiresAt = expiresAt;
        this.createdAt = Instant.now();
    }

    public void transitionTo(RequestStatus next) {
        this.status.validateTransition(next);
        this.status = next;
    }

    // Getters and Setters

    public Long getId() {
        return id;
    }

    public Long getRequesterAccountId() {
        return requesterAccountId;
    }

    public Long getPayerAccountId() {
        return payerAccountId;
    }

    public long getAmountMinor() {
        return amountMinor;
    }

    public String getNote() {
        return note;
    }

    public RequestStatus getStatus() {
        return status;
    }

    public Long getTransferId() {
        return transferId;
    }

    public void setTransferId(Long transferId) {
        this.transferId = transferId;
    }

    public Instant getExpiresAt() {
        return expiresAt;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }
}

