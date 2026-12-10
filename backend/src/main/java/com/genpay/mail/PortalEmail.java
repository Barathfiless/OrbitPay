package com.genpay.mail;

import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(name = "portal_emails")
public class PortalEmail {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "sender_user_id", nullable = false)
    private Long senderUserId;

    @Column(name = "recipient_user_id", nullable = false)
    private Long recipientUserId;

    @Column(nullable = false, length = 255)
    private String subject;

    @Column(nullable = false, columnDefinition = "TEXT")
    private String body;

    @Column(name = "parent_email_id")
    private Long parentEmailId;

    @Column(name = "cc_emails", length = 500)
    private String ccEmails;

    @Column(name = "attachments_json", columnDefinition = "TEXT")
    private String attachmentsJson;

    @Column(name = "read_by_recipient", nullable = false)
    private boolean readByRecipient = false;

    @Column(name = "starred_by_sender", nullable = false)
    private boolean starredBySender = false;

    @Column(name = "starred_by_recipient", nullable = false)
    private boolean starredByRecipient = false;

    @Column(name = "deleted_by_sender", nullable = false)
    private boolean deletedBySender = false;

    @Column(name = "deleted_by_recipient", nullable = false)
    private boolean deletedByRecipient = false;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt = Instant.now();

    public PortalEmail() {
    }

    public PortalEmail(Long senderUserId, Long recipientUserId, String subject, String body,
                       Long parentEmailId, String attachmentsJson) {
        this.senderUserId = senderUserId;
        this.recipientUserId = recipientUserId;
        this.subject = subject;
        this.body = body;
        this.parentEmailId = parentEmailId;
        this.attachmentsJson = attachmentsJson;
        this.createdAt = Instant.now();
    }

    public Long getId() { return id; }
    public Long getSenderUserId() { return senderUserId; }
    public Long getRecipientUserId() { return recipientUserId; }
    public String getSubject() { return subject; }
    public String getBody() { return body; }
    public Long getParentEmailId() { return parentEmailId; }
    public String getCcEmails() { return ccEmails; }
    public void setCcEmails(String ccEmails) { this.ccEmails = ccEmails; }
    public String getAttachmentsJson() { return attachmentsJson; }
    public boolean isReadByRecipient() { return readByRecipient; }
    public void setReadByRecipient(boolean readByRecipient) { this.readByRecipient = readByRecipient; }
    public boolean isStarredBySender() { return starredBySender; }
    public void setStarredBySender(boolean starredBySender) { this.starredBySender = starredBySender; }
    public boolean isStarredByRecipient() { return starredByRecipient; }
    public void setStarredByRecipient(boolean starredByRecipient) { this.starredByRecipient = starredByRecipient; }
    public boolean isDeletedBySender() { return deletedBySender; }
    public void setDeletedBySender(boolean deletedBySender) { this.deletedBySender = deletedBySender; }
    public boolean isDeletedByRecipient() { return deletedByRecipient; }
    public void setDeletedByRecipient(boolean deletedByRecipient) { this.deletedByRecipient = deletedByRecipient; }
    public Instant getCreatedAt() { return createdAt; }
}
