package com.genpay.user;

import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(name = "users")
public class User {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, unique = true)
    private String email;

    @Column(name = "password_hash", nullable = false)
    private String passwordHash;

    @Column(name = "display_name", nullable = false)
    private String displayName;

    @Column(name = "payment_id", nullable = false, unique = true)
    private String paymentId;

    @Column(name = "phone_number", length = 32)
    private String phoneNumber;

    @Column(name = "pin_hash")
    private String pinHash;

    @Column(name = "security_pin_hash")
    private String securityPinHash;

    @Column(name = "atm_pin_hash")
    private String atmPinHash;

    @Column(name = "pin_failed_attempts", nullable = false)
    private int pinFailedAttempts = 0;

    @Column(name = "pin_locked_until")
    private Instant pinLockedUntil;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private UserRole role = UserRole.CUSTOMER;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private UserStatus status = UserStatus.ACTIVE;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt = Instant.now();

    public User() {
    }

    public User(String email, String passwordHash, String displayName, String paymentId, UserRole role) {
        this.email = email;
        this.passwordHash = passwordHash;
        this.displayName = displayName;
        this.paymentId = paymentId;
        this.role = role != null ? role : UserRole.CUSTOMER;
        this.status = UserStatus.ACTIVE;
        this.createdAt = Instant.now();
    }

    public boolean isPinSet() {
        return this.pinHash != null && !this.pinHash.isBlank();
    }

    public boolean isSecurityPinSet() {
        return this.securityPinHash != null && !this.securityPinHash.isBlank();
    }

    public boolean isAtmPinSet() {
        return this.atmPinHash != null && !this.atmPinHash.isBlank();
    }

    public boolean isPinLocked() {
        return this.pinLockedUntil != null && this.pinLockedUntil.isAfter(Instant.now());
    }

    public void incrementPinFailure(int maxAttempts, int lockoutMinutes) {
        this.pinFailedAttempts++;
        if (this.pinFailedAttempts >= maxAttempts) {
            this.pinLockedUntil = Instant.now().plusSeconds(lockoutMinutes * 60L);
        }
    }

    public void resetPinFailures() {
        this.pinFailedAttempts = 0;
        this.pinLockedUntil = null;
    }

    // Getters and Setters

    public Long getId() {
        return id;
    }

    public void setId(Long id) {
        this.id = id;
    }

    public String getEmail() {
        return email;
    }

    public void setEmail(String email) {
        this.email = email;
    }

    public String getPasswordHash() {
        return passwordHash;
    }

    public void setPasswordHash(String passwordHash) {
        this.passwordHash = passwordHash;
    }

    public String getDisplayName() {
        return displayName;
    }

    public void setDisplayName(String displayName) {
        this.displayName = displayName;
    }

    public String getPaymentId() {
        return paymentId;
    }

    public void setPaymentId(String paymentId) {
        this.paymentId = paymentId;
    }

    public String getPhoneNumber() {
        return phoneNumber;
    }

    public void setPhoneNumber(String phoneNumber) {
        this.phoneNumber = phoneNumber;
    }

    public String getPinHash() {
        return pinHash;
    }

    public void setPinHash(String pinHash) {
        this.pinHash = pinHash;
    }

    public int getPinFailedAttempts() {
        return pinFailedAttempts;
    }

    public void setPinFailedAttempts(int pinFailedAttempts) {
        this.pinFailedAttempts = pinFailedAttempts;
    }

    public Instant getPinLockedUntil() {
        return pinLockedUntil;
    }

    public void setPinLockedUntil(Instant pinLockedUntil) {
        this.pinLockedUntil = pinLockedUntil;
    }

    public UserRole getRole() {
        return role;
    }

    public void setRole(UserRole role) {
        this.role = role;
    }

    public UserStatus getStatus() {
        return status;
    }

    public void setStatus(UserStatus status) {
        this.status = status;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }

    public String getSecurityPinHash() {
        return securityPinHash;
    }

    public void setSecurityPinHash(String securityPinHash) {
        this.securityPinHash = securityPinHash;
    }

    public String getAtmPinHash() {
        return atmPinHash;
    }

    public void setAtmPinHash(String atmPinHash) {
        this.atmPinHash = atmPinHash;
    }
}

