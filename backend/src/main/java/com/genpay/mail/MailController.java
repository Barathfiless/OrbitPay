package com.genpay.mail;

import com.genpay.config.GenPayPrincipal;
import com.genpay.mail.dto.MailContactDto;
import com.genpay.mail.dto.PortalEmailResponse;
import com.genpay.mail.dto.SendMailRequest;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/mail")
@PreAuthorize("hasAnyRole('ADMIN', 'BANK_MANAGEMENT')")
@Tag(name = "Internal Mail", description = "Gmail-style messaging with attachments between Super Admin and Bank Management")
public class MailController {

    private final MailService mailService;

    public MailController(MailService mailService) {
        this.mailService = mailService;
    }

    @GetMapping("/contacts")
    @Operation(summary = "List available Super Admin and Bank Management mail recipients")
    public ResponseEntity<List<MailContactDto>> listContacts(@AuthenticationPrincipal GenPayPrincipal principal) {
        return ResponseEntity.ok(mailService.listContacts(principal.userId()));
    }

    @GetMapping
    @Operation(summary = "List emails in INBOX, SENT, STARRED, or TRASH with search filter")
    public ResponseEntity<Map<String, Object>> listMail(
            @AuthenticationPrincipal GenPayPrincipal principal,
            @RequestParam(value = "folder", defaultValue = "INBOX") String folder,
            @RequestParam(value = "q", required = false) String q) {
        return ResponseEntity.ok(mailService.listMail(principal.userId(), folder, q));
    }

    @PostMapping
    @Operation(summary = "Send an email with optional attachments")
    public ResponseEntity<PortalEmailResponse> sendMail(
            @AuthenticationPrincipal GenPayPrincipal principal,
            @Valid @RequestBody SendMailRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(mailService.sendMail(principal.userId(), request));
    }

    @GetMapping("/{id}/thread")
    @Operation(summary = "Get full conversation thread for an email in chronological order")
    public ResponseEntity<List<PortalEmailResponse>> getThread(
            @AuthenticationPrincipal GenPayPrincipal principal,
            @PathVariable("id") Long id) {
        return ResponseEntity.ok(mailService.getThread(principal.userId(), id));
    }

    @PostMapping("/{id}/read")
    @Operation(summary = "Mark email as read or unread")
    public ResponseEntity<PortalEmailResponse> markRead(
            @AuthenticationPrincipal GenPayPrincipal principal,
            @PathVariable("id") Long id,
            @RequestBody(required = false) Map<String, Boolean> body) {
        boolean read = body == null || !Boolean.FALSE.equals(body.get("read"));
        return ResponseEntity.ok(mailService.markRead(principal.userId(), id, read));
    }

    @PostMapping("/{id}/star")
    @Operation(summary = "Toggle star on an email")
    public ResponseEntity<PortalEmailResponse> toggleStar(
            @AuthenticationPrincipal GenPayPrincipal principal,
            @PathVariable("id") Long id) {
        return ResponseEntity.ok(mailService.toggleStar(principal.userId(), id));
    }

    @PostMapping("/{id}/trash")
    @Operation(summary = "Move email to Trash or restore from Trash")
    public ResponseEntity<PortalEmailResponse> setTrash(
            @AuthenticationPrincipal GenPayPrincipal principal,
            @PathVariable("id") Long id,
            @RequestBody(required = false) Map<String, Boolean> body) {
        boolean trashed = body == null || !Boolean.FALSE.equals(body.get("trashed"));
        return ResponseEntity.ok(mailService.setTrash(principal.userId(), id, trashed));
    }

    @DeleteMapping("/{id}")
    @Operation(summary = "Permanently delete an email")
    public ResponseEntity<Map<String, String>> deleteForever(
            @AuthenticationPrincipal GenPayPrincipal principal,
            @PathVariable("id") Long id) {
        mailService.deleteForever(principal.userId(), id);
        return ResponseEntity.ok(Map.of("message", "Email permanently deleted"));
    }
}
