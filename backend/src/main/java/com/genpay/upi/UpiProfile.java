package com.genpay.upi;

import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(name = "upi_profiles")
public class UpiProfile {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "user_id", nullable = false, unique = true)
    private Long userId;

    @Column(name = "bank_id", nullable = false)
    private Long bankId;

    @Column(name = "bank_account_request_id", nullable = false)
    private Long bankAccountRequestId;

    @Column(name = "phone_number", nullable = false, length = 32)
    private String phoneNumber;

    @Column(name = "upi_id", nullable = false, unique = true, length = 128)
    private String upiId;

    @Column(name = "qr_payload", nullable = false, length = 500)
    private String qrPayload;

    @Column(nullable = false)
    private boolean active = true;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt = Instant.now();

    public UpiProfile() {
    }

    public UpiProfile(Long userId, Long bankId, Long bankAccountRequestId, String phoneNumber, String upiId, String qrPayload) {
        this.userId = userId;
        this.bankId = bankId;
        this.bankAccountRequestId = bankAccountRequestId;
        this.phoneNumber = phoneNumber;
        this.upiId = upiId;
        this.qrPayload = qrPayload;
        this.active = true;
        this.createdAt = Instant.now();
    }

    public Long getId() { return id; }
    public Long getUserId() { return userId; }
    public void setUserId(Long userId) { this.userId = userId; }
    public Long getBankId() { return bankId; }
    public void setBankId(Long bankId) { this.bankId = bankId; }
    public Long getBankAccountRequestId() { return bankAccountRequestId; }
    public void setBankAccountRequestId(Long bankAccountRequestId) { this.bankAccountRequestId = bankAccountRequestId; }
    public String getPhoneNumber() { return phoneNumber; }
    public void setPhoneNumber(String phoneNumber) { this.phoneNumber = phoneNumber; }
    public String getUpiId() { return upiId; }
    public void setUpiId(String upiId) { this.upiId = upiId; }
    public String getQrPayload() { return qrPayload; }
    public void setQrPayload(String qrPayload) { this.qrPayload = qrPayload; }
    public boolean isActive() { return active; }
    public void setActive(boolean active) { this.active = active; }
    public Instant getCreatedAt() { return createdAt; }
}
