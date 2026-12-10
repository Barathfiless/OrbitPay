package com.genpay.bank;

import com.genpay.bank.dto.*;
import com.genpay.config.GenPayPrincipal;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/bank")
@PreAuthorize("hasAnyRole('BANK_MANAGEMENT', 'ADMIN')")
@Tag(name = "Bank Management", description = "Bank registration, customer KYC form builder, and customer account approvals")
public class BankManagementController {

    private final BankService bankService;

    public BankManagementController(BankService bankService) {
        this.bankService = bankService;
    }

    @GetMapping("/me")
    @Operation(summary = "Get current bank manager's bank profile & approval status")
    public ResponseEntity<?> getMyBank(@AuthenticationPrincipal GenPayPrincipal principal) {
        return bankService.getMyBank(principal.userId())
                .<ResponseEntity<?>>map(ResponseEntity::ok)
                .orElseGet(() -> ResponseEntity.ok(Map.of("registered", false)));
    }

    @PostMapping("/register")
    @Operation(summary = "Submit or resubmit bank onboarding details for Super Admin approval")
    public ResponseEntity<BankResponse> registerBank(@AuthenticationPrincipal GenPayPrincipal principal,
                                                     @Valid @RequestBody RegisterBankRequest request) {
        return ResponseEntity.ok(bankService.registerOrResubmitBank(principal.userId(), request));
    }

    @PutMapping("/me")
    @Operation(summary = "Update bank management profile, address, and location image proof")
    public ResponseEntity<BankResponse> updateBankSettings(@AuthenticationPrincipal GenPayPrincipal principal,
                                                           @Valid @RequestBody RegisterBankRequest request) {
        return ResponseEntity.ok(bankService.updateBankSettings(principal.userId(), request));
    }

    @PostMapping("/accounts/create")
    @Operation(summary = "Directly create and activate a customer bank account")
    public ResponseEntity<BankAccountRequestResponse> createCustomerAccount(
            @AuthenticationPrincipal GenPayPrincipal principal,
            @Valid @RequestBody CreateCustomerAccountRequest request) {
        return ResponseEntity.ok(bankService.createCustomerAccountDirectly(principal.userId(), request));
    }

    @PutMapping("/form-schema")
    @Operation(summary = "Set or update customer account creation form (requires Super Admin approval)")
    public ResponseEntity<BankResponse> updateFormSchema(@AuthenticationPrincipal GenPayPrincipal principal,
                                                         @Valid @RequestBody UpdateFormSchemaRequest request) {
        return ResponseEntity.ok(bankService.updateCustomerFormSchema(principal.userId(), request));
    }

    @GetMapping("/account-requests")
    @Operation(summary = "List customer bank account requests for this bank")
    public ResponseEntity<List<BankAccountRequestResponse>> getAccountRequests(
            @AuthenticationPrincipal GenPayPrincipal principal,
            @RequestParam(value = "status", required = false) BankAccountRequestStatus status) {
        return ResponseEntity.ok(bankService.listRequestsForBankManager(principal.userId(), status));
    }

    @PostMapping("/account-requests/{id}/review")
    @Operation(summary = "Approve or reject a customer's bank account request")
    public ResponseEntity<BankAccountRequestResponse> reviewAccountRequest(
            @AuthenticationPrincipal GenPayPrincipal principal,
            @PathVariable("id") Long id,
            @RequestBody ReviewDecisionRequest decision) {
        return ResponseEntity.ok(bankService.reviewCustomerAccountRequest(id, principal.userId(), decision));
    }

    @DeleteMapping("/accounts/{requestId}")
    @Operation(summary = "Manually delete a customer bank account and its virtual card")
    public ResponseEntity<Map<String, String>> deleteCustomerAccount(
            @AuthenticationPrincipal GenPayPrincipal principal,
            @PathVariable("requestId") Long requestId) {
        bankService.deleteCustomerAccount(principal.userId(), requestId);
        return ResponseEntity.ok(Map.of("message", "Customer bank account deleted"));
    }

    @GetMapping("/virtual-cards")
    @Operation(summary = "List all virtual ATM/debit cards published by this bank")
    public ResponseEntity<List<VirtualCardResponse>> listVirtualCards(
            @AuthenticationPrincipal GenPayPrincipal principal) {
        return ResponseEntity.ok(bankService.listVirtualCardsForBank(principal.userId()));
    }

    @PostMapping("/virtual-cards/{requestId}/publish")
    @Operation(summary = "Generate and publish a unique virtual ATM card for an approved customer account")
    public ResponseEntity<VirtualCardResponse> publishVirtualCard(
            @AuthenticationPrincipal GenPayPrincipal principal,
            @PathVariable("requestId") Long requestId,
            @RequestBody(required = false) Map<String, String> body) {
        String network = body != null ? body.get("network") : "RUPAY";
        return ResponseEntity.ok(bankService.issueOrPublishVirtualCard(principal.userId(), requestId, network));
    }

    @PostMapping("/virtual-cards/{cardId}/status")
    @Operation(summary = "Freeze or unfreeze a published virtual ATM card")
    public ResponseEntity<VirtualCardResponse> toggleVirtualCardStatus(
            @AuthenticationPrincipal GenPayPrincipal principal,
            @PathVariable("cardId") Long cardId,
            @RequestBody(required = false) Map<String, Boolean> body) {
        boolean freeze = body != null && Boolean.TRUE.equals(body.get("freeze"));
        return ResponseEntity.ok(bankService.toggleVirtualCardStatus(principal.userId(), cardId, freeze));
    }

    @PostMapping("/virtual-cards/{cardId}/rotate")
    @Operation(summary = "Rotate virtual ATM card number and CVV token (guaranteed unique)")
    public ResponseEntity<VirtualCardResponse> rotateVirtualCardToken(
            @AuthenticationPrincipal GenPayPrincipal principal,
            @PathVariable("cardId") Long cardId) {
        return ResponseEntity.ok(bankService.rotateVirtualCardToken(principal.userId(), cardId));
    }

    @GetMapping("/passbook")
    @Operation(summary = "Lookup customer passbook ledger by account number and phone number")
    public ResponseEntity<Map<String, Object>> getCustomerPassbook(
            @AuthenticationPrincipal GenPayPrincipal principal,
            @RequestParam("accountNumber") String accountNumber,
            @RequestParam("phoneNumber") String phoneNumber) {
        return ResponseEntity.ok(bankService.getCustomerPassbookLedger(principal.userId(), accountNumber, phoneNumber));
    }
}
