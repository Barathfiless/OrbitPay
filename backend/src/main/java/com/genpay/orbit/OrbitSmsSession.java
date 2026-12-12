package com.genpay.orbit;

import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(name = "orbit_sms_sessions")
public class OrbitSmsSession {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "session_key", nullable = false, unique = true, length = 64)
    private String sessionKey;

    @Column(name = "phone_number", length = 32)
    private String phoneNumber;

    @Column(name = "user_id")
    private Long userId;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 48)
    private OrbitSmsState state = OrbitSmsState.IDLE;

    @Column(name = "pending_recipient_user_id")
    private Long pendingRecipientUserId;

    @Column(name = "pending_recipient_acc_no", length = 64)
    private String pendingRecipientAccNo;

    @Column(name = "pending_recipient_mobile", length = 32)
    private String pendingRecipientMobile;

    @Column(name = "pending_amount_minor")
    private Long pendingAmountMinor;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt = Instant.now();

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt = Instant.now();

    public OrbitSmsSession() {
    }

    public OrbitSmsSession(String sessionKey, String phoneNumber, Long userId) {
        this.sessionKey = sessionKey;
        this.phoneNumber = phoneNumber;
        this.userId = userId;
        this.state = OrbitSmsState.IDLE;
        this.createdAt = Instant.now();
        this.updatedAt = Instant.now();
    }

    public void clearPendingTransfer() {
        this.pendingRecipientUserId = null;
        this.pendingRecipientAccNo = null;
        this.pendingRecipientMobile = null;
        this.pendingAmountMinor = null;
    }

    public Long getId() { return id; }
    public String getSessionKey() { return sessionKey; }
    public void setSessionKey(String sessionKey) { this.sessionKey = sessionKey; }
    public String getPhoneNumber() { return phoneNumber; }
    public void setPhoneNumber(String phoneNumber) { this.phoneNumber = phoneNumber; }
    public Long getUserId() { return userId; }
    public void setUserId(Long userId) { this.userId = userId; }
    public OrbitSmsState getState() { return state; }
    public void setState(OrbitSmsState state) { this.state = state; this.updatedAt = Instant.now(); }
    public Long getPendingRecipientUserId() { return pendingRecipientUserId; }
    public void setPendingRecipientUserId(Long pendingRecipientUserId) { this.pendingRecipientUserId = pendingRecipientUserId; }
    public String getPendingRecipientAccNo() { return pendingRecipientAccNo; }
    public void setPendingRecipientAccNo(String pendingRecipientAccNo) { this.pendingRecipientAccNo = pendingRecipientAccNo; }
    public String getPendingRecipientMobile() { return pendingRecipientMobile; }
    public void setPendingRecipientMobile(String pendingRecipientMobile) { this.pendingRecipientMobile = pendingRecipientMobile; }
    public Long getPendingAmountMinor() { return pendingAmountMinor; }
    public void setPendingAmountMinor(Long pendingAmountMinor) { this.pendingAmountMinor = pendingAmountMinor; }
    public Instant getCreatedAt() { return createdAt; }
    public Instant getUpdatedAt() { return updatedAt; }
    public void touch() { this.updatedAt = Instant.now(); }
}
