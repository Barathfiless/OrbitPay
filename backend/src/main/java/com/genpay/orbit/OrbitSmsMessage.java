package com.genpay.orbit;

import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(name = "orbit_sms_messages")
public class OrbitSmsMessage {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "session_id", nullable = false)
    private Long sessionId;

    @Column(nullable = false, length = 16)
    private String sender; // USER | SYSTEM

    @Column(nullable = false, columnDefinition = "TEXT")
    private String body;

    @Column(nullable = false)
    private boolean masked = false;

    @Column(name = "menu_state", length = 48)
    private String menuState;

    @Column(name = "options_json", columnDefinition = "TEXT")
    private String optionsJson;

    @Column(name = "metadata_json", columnDefinition = "TEXT")
    private String metadataJson;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt = Instant.now();

    public OrbitSmsMessage() {
    }

    public OrbitSmsMessage(Long sessionId,
                           String sender,
                           String body,
                           boolean masked,
                           String menuState,
                           String optionsJson,
                           String metadataJson) {
        this.sessionId = sessionId;
        this.sender = sender;
        this.body = body;
        this.masked = masked;
        this.menuState = menuState;
        this.optionsJson = optionsJson;
        this.metadataJson = metadataJson;
        this.createdAt = Instant.now();
    }

    public Long getId() { return id; }
    public Long getSessionId() { return sessionId; }
    public String getSender() { return sender; }
    public String getBody() { return body; }
    public boolean isMasked() { return masked; }
    public String getMenuState() { return menuState; }
    public String getOptionsJson() { return optionsJson; }
    public String getMetadataJson() { return metadataJson; }
    public Instant getCreatedAt() { return createdAt; }
}
