package com.genpay.bank;

import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(name = "banks")
public class Bank {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "manager_user_id", nullable = false, unique = true)
    private Long managerUserId;

    @Column(name = "bank_name", nullable = false, length = 150)
    private String bankName;

    @Column(name = "organization_email", nullable = false)
    private String organizationEmail;

    @Column(nullable = false, length = 500)
    private String address;

    @Column(name = "location_image_proof", nullable = false, columnDefinition = "TEXT")
    private String locationImageProof;

    @Column(name = "bank_logo", columnDefinition = "TEXT")
    private String bankLogo;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 32)
    private BankStatus status = BankStatus.PENDING_APPROVAL;

    @Column(name = "rejection_reason", length = 500)
    private String rejectionReason;

    @Column(name = "reviewed_by_admin_id")
    private Long reviewedByAdminId;

    @Column(name = "reviewed_at")
    private Instant reviewedAt;

    @Column(name = "form_schema_json", columnDefinition = "TEXT")
    private String formSchemaJson;

    @Column(name = "server_paused", nullable = false)
    private boolean serverPaused = false;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt = Instant.now();

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt = Instant.now();

    public Bank() {
    }

    public Bank(Long managerUserId, String bankName, String organizationEmail, String address, String locationImageProof) {
        this.managerUserId = managerUserId;
        this.bankName = bankName;
        this.organizationEmail = organizationEmail;
        this.address = address;
        this.locationImageProof = locationImageProof;
        this.status = BankStatus.PENDING_APPROVAL;
        this.createdAt = Instant.now();
        this.updatedAt = Instant.now();
    }

    @PreUpdate
    public void onUpdate() {
        this.updatedAt = Instant.now();
    }

    public Long getId() { return id; }
    public Long getManagerUserId() { return managerUserId; }
    public void setManagerUserId(Long managerUserId) { this.managerUserId = managerUserId; }
    public String getBankName() { return bankName; }
    public void setBankName(String bankName) { this.bankName = bankName; }
    public String getOrganizationEmail() { return organizationEmail; }
    public void setOrganizationEmail(String organizationEmail) { this.organizationEmail = organizationEmail; }
    public String getAddress() { return address; }
    public void setAddress(String address) { this.address = address; }
    public String getLocationImageProof() { return locationImageProof; }
    public void setLocationImageProof(String locationImageProof) { this.locationImageProof = locationImageProof; }
    public String getBankLogo() { return bankLogo; }
    public void setBankLogo(String bankLogo) { this.bankLogo = bankLogo; }
    public BankStatus getStatus() { return status; }
    public void setStatus(BankStatus status) { this.status = status; }
    public String getRejectionReason() { return rejectionReason; }
    public void setRejectionReason(String rejectionReason) { this.rejectionReason = rejectionReason; }
    public Long getReviewedByAdminId() { return reviewedByAdminId; }
    public void setReviewedByAdminId(Long reviewedByAdminId) { this.reviewedByAdminId = reviewedByAdminId; }
    public Instant getReviewedAt() { return reviewedAt; }
    public void setReviewedAt(Instant reviewedAt) { this.reviewedAt = reviewedAt; }
    public String getFormSchemaJson() { return formSchemaJson; }
    public void setFormSchemaJson(String formSchemaJson) { this.formSchemaJson = formSchemaJson; }
    public boolean isServerPaused() { return serverPaused; }
    public void setServerPaused(boolean serverPaused) { this.serverPaused = serverPaused; }
    public Instant getCreatedAt() { return createdAt; }
    public Instant getUpdatedAt() { return updatedAt; }
}
