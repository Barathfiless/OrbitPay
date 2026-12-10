package com.genpay.bank;

import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(name = "bank_account_requests")
public class BankAccountRequest {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "bank_id", nullable = false)
    private Long bankId;

    @Column(name = "customer_user_id", nullable = false)
    private Long customerUserId;

    @Column(name = "form_data_json", nullable = false, columnDefinition = "TEXT")
    private String formDataJson;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 32)
    private BankAccountRequestStatus status = BankAccountRequestStatus.PENDING;

    @Column(name = "account_number", length = 32)
    private String accountNumber;

    @Column(name = "linked_account_id")
    private Long linkedAccountId;

    @Column(name = "rejection_reason", length = 500)
    private String rejectionReason;

    @Column(name = "reviewed_by_user_id")
    private Long reviewedByUserId;

    @Column(name = "reviewed_at")
    private Instant reviewedAt;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt = Instant.now();

    public BankAccountRequest() {
    }

    public BankAccountRequest(Long bankId, Long customerUserId, String formDataJson) {
        this.bankId = bankId;
        this.customerUserId = customerUserId;
        this.formDataJson = formDataJson;
        this.status = BankAccountRequestStatus.PENDING;
        this.createdAt = Instant.now();
    }

    public Long getId() { return id; }
    public Long getBankId() { return bankId; }
    public void setBankId(Long bankId) { this.bankId = bankId; }
    public Long getCustomerUserId() { return customerUserId; }
    public void setCustomerUserId(Long customerUserId) { this.customerUserId = customerUserId; }
    public String getFormDataJson() { return formDataJson; }
    public void setFormDataJson(String formDataJson) { this.formDataJson = formDataJson; }
    public BankAccountRequestStatus getStatus() { return status; }
    public void setStatus(BankAccountRequestStatus status) { this.status = status; }
    public String getAccountNumber() { return accountNumber; }
    public void setAccountNumber(String accountNumber) { this.accountNumber = accountNumber; }
    public Long getLinkedAccountId() { return linkedAccountId; }
    public void setLinkedAccountId(Long linkedAccountId) { this.linkedAccountId = linkedAccountId; }
    public String getRejectionReason() { return rejectionReason; }
    public void setRejectionReason(String rejectionReason) { this.rejectionReason = rejectionReason; }
    public Long getReviewedByUserId() { return reviewedByUserId; }
    public void setReviewedByUserId(Long reviewedByUserId) { this.reviewedByUserId = reviewedByUserId; }
    public Instant getReviewedAt() { return reviewedAt; }
    public void setReviewedAt(Instant reviewedAt) { this.reviewedAt = reviewedAt; }
    public Instant getCreatedAt() { return createdAt; }
}
