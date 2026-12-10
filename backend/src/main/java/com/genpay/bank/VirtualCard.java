package com.genpay.bank;

import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(name = "virtual_cards")
public class VirtualCard {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "bank_id", nullable = false)
    private Long bankId;

    @Column(name = "bank_account_request_id", nullable = false, unique = true)
    private Long bankAccountRequestId;

    @Column(name = "customer_user_id", nullable = false)
    private Long customerUserId;

    @Column(name = "account_number", nullable = false, length = 32)
    private String accountNumber;

    @Column(name = "card_number", nullable = false, unique = true, length = 19)
    private String cardNumber;

    @Column(name = "card_holder_name", nullable = false, length = 120)
    private String cardHolderName;

    @Column(name = "expiry_month", nullable = false, length = 2)
    private String expiryMonth;

    @Column(name = "expiry_year", nullable = false, length = 4)
    private String expiryYear;

    @Column(nullable = false, length = 4)
    private String cvv;

    @Column(nullable = false, length = 24)
    private String network = "RUPAY";

    @Column(nullable = false, length = 24)
    private String status = "PUBLISHED";

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt = Instant.now();

    public VirtualCard() {
    }

    public VirtualCard(Long bankId, Long bankAccountRequestId, Long customerUserId,
                       String accountNumber, String cardNumber, String cardHolderName,
                       String expiryMonth, String expiryYear, String cvv, String network) {
        this.bankId = bankId;
        this.bankAccountRequestId = bankAccountRequestId;
        this.customerUserId = customerUserId;
        this.accountNumber = accountNumber;
        this.cardNumber = cardNumber;
        this.cardHolderName = cardHolderName;
        this.expiryMonth = expiryMonth;
        this.expiryYear = expiryYear;
        this.cvv = cvv;
        this.network = network;
        this.status = "PUBLISHED";
        this.createdAt = Instant.now();
    }

    public Long getId() { return id; }
    public Long getBankId() { return bankId; }
    public Long getBankAccountRequestId() { return bankAccountRequestId; }
    public Long getCustomerUserId() { return customerUserId; }
    public String getAccountNumber() { return accountNumber; }
    public String getCardNumber() { return cardNumber; }
    public void setCardNumber(String cardNumber) { this.cardNumber = cardNumber; }
    public String getCardHolderName() { return cardHolderName; }
    public String getExpiryMonth() { return expiryMonth; }
    public String getExpiryYear() { return expiryYear; }
    public String getCvv() { return cvv; }
    public void setCvv(String cvv) { this.cvv = cvv; }
    public String getNetwork() { return network; }
    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }
    public Instant getCreatedAt() { return createdAt; }
}
