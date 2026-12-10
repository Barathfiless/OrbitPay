package com.genpay.upi;

import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(name = "upi_chat_messages")
public class UpiChatMessage {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "sender_user_id", nullable = false)
    private Long senderUserId;

    @Column(name = "recipient_user_id", nullable = false)
    private Long recipientUserId;

    @Column(name = "message_type", nullable = false, length = 32)
    private String messageType = "TEXT";

    @Column(name = "text_content", nullable = false, length = 1000)
    private String textContent;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt = Instant.now();

    public UpiChatMessage() {
    }

    public UpiChatMessage(Long senderUserId, Long recipientUserId, String textContent) {
        this.senderUserId = senderUserId;
        this.recipientUserId = recipientUserId;
        this.messageType = "TEXT";
        this.textContent = textContent;
        this.createdAt = Instant.now();
    }

    public Long getId() { return id; }
    public Long getSenderUserId() { return senderUserId; }
    public Long getRecipientUserId() { return recipientUserId; }
    public String getMessageType() { return messageType; }
    public String getTextContent() { return textContent; }
    public Instant getCreatedAt() { return createdAt; }
}
