package com.genpay.upi;

import com.genpay.config.GenPayPrincipal;
import com.genpay.request.dto.MoneyRequestResponse;
import com.genpay.transfer.dto.TransferResponse;
import com.genpay.upi.dto.*;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/upi")
@Tag(name = "UPI & Chats", description = "UPI ID creation via bank + mobile verification, QR code, GPay-style chats & payments")
public class UpiController {

    private final UpiService upiService;

    public UpiController(UpiService upiService) {
        this.upiService = upiService;
    }

    @GetMapping("/me")
    @Operation(summary = "Get active UPI profile for authenticated customer")
    public ResponseEntity<Map<String, Object>> getMyUpi(@AuthenticationPrincipal GenPayPrincipal principal) {
        UpiProfileResponse profile = upiService.getMyUpiProfile(principal.userId()).orElse(null);
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("registered", profile != null);
        body.put("profile", profile);
        return ResponseEntity.ok(body);
    }

    @GetMapping("/banks")
    @Operation(summary = "List existing approved banks and customer's link eligibility for UPI")
    public ResponseEntity<List<UpiBankOptionResponse>> listBanks(@AuthenticationPrincipal GenPayPrincipal principal) {
        return ResponseEntity.ok(upiService.listBankOptions(principal.userId()));
    }

    @PostMapping("/setup")
    @Operation(summary = "Verify phone & linked bank account and create usable UPI ID + QR code")
    public ResponseEntity<UpiProfileResponse> setupUpi(
            @AuthenticationPrincipal GenPayPrincipal principal,
            @Valid @RequestBody SetupUpiRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(upiService.setupUpi(principal.userId(), request));
    }

    @GetMapping("/resolve")
    @Operation(summary = "Resolve recipient by UPI ID, QR payload, phone number, email, or payment ID")
    public ResponseEntity<UpiResolveResponse> resolve(@RequestParam("query") String query) {
        return ResponseEntity.ok(upiService.resolveRecipient(query));
    }

    @GetMapping("/contacts")
    @Operation(summary = "List OrbitPay customers/contacts sorted by recent GPay chat & payment activity")
    public ResponseEntity<List<UpiContactResponse>> listContacts(@AuthenticationPrincipal GenPayPrincipal principal) {
        return ResponseEntity.ok(upiService.listContacts(principal.userId()));
    }

    @GetMapping("/chats/{peerUserId}")
    @Operation(summary = "Get unified GPay conversation timeline (chat messages, payments, money requests)")
    public ResponseEntity<List<UpiChatItemResponse>> getConversation(
            @AuthenticationPrincipal GenPayPrincipal principal,
            @PathVariable("peerUserId") Long peerUserId) {
        return ResponseEntity.ok(upiService.getConversation(principal.userId(), peerUserId));
    }

    @PostMapping("/chats")
    @Operation(summary = "Send a text message inside a UPI chat thread")
    public ResponseEntity<UpiChatItemResponse> sendChatText(
            @AuthenticationPrincipal GenPayPrincipal principal,
            @Valid @RequestBody SendUpiChatTextRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(upiService.sendChatMessage(principal.userId(), request));
    }

    @PostMapping("/pay")
    @Operation(summary = "Execute instant UPI payment via UPI ID, QR payload, phone number, or contact")
    public ResponseEntity<TransferResponse> payViaUpi(
            @AuthenticationPrincipal GenPayPrincipal principal,
            @RequestHeader(value = "Idempotency-Key", required = false) String idempotencyKey,
            @Valid @RequestBody UpiPayRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(upiService.payViaUpi(principal.userId(), idempotencyKey, request));
    }

    @PostMapping("/request")
    @Operation(summary = "Send a UPI collect money request in chat or by UPI ID / phone")
    public ResponseEntity<MoneyRequestResponse> requestViaUpi(
            @AuthenticationPrincipal GenPayPrincipal principal,
            @Valid @RequestBody UpiMoneyReqRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(upiService.requestViaUpi(principal.userId(), request));
    }
}
