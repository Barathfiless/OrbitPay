package com.genpay.bank;

import com.genpay.bank.dto.ApplyBankAccountRequest;
import com.genpay.bank.dto.BankAccountRequestResponse;
import com.genpay.bank.dto.BankResponse;
import com.genpay.bank.dto.VirtualCardResponse;
import com.genpay.config.GenPayPrincipal;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/customer/banks")
@Tag(name = "Customer Bank Accounts", description = "Browse Super Admin approved banks, apply for an account, and track status")
public class CustomerBankController {

    private final BankService bankService;

    public CustomerBankController(BankService bankService) {
        this.bankService = bankService;
    }

    @GetMapping
    @Operation(summary = "List all Super Admin approved banks and their account creation forms")
    public ResponseEntity<List<BankResponse>> listApprovedBanks() {
        return ResponseEntity.ok(bankService.listApprovedBanksForCustomers());
    }

    @PostMapping("/{bankId}/apply")
    @Operation(summary = "Submit a bank account creation request to an approved bank")
    public ResponseEntity<BankAccountRequestResponse> applyForAccount(
            @AuthenticationPrincipal GenPayPrincipal principal,
            @PathVariable("bankId") Long bankId,
            @Valid @RequestBody ApplyBankAccountRequest request) {
        BankAccountRequestResponse response = bankService.applyForBankAccount(bankId, principal.userId(), request);
        return ResponseEntity.status(HttpStatus.CREATED).body(response);
    }

    @GetMapping("/my-requests")
    @Operation(summary = "List current customer's bank account requests and approved accounts")
    public ResponseEntity<List<BankAccountRequestResponse>> getMyRequests(
            @AuthenticationPrincipal GenPayPrincipal principal) {
        return ResponseEntity.ok(bankService.listCustomerRequests(principal.userId()));
    }

    @GetMapping("/virtual-cards")
    @Operation(summary = "List customer's published virtual ATM cards")
    public ResponseEntity<List<VirtualCardResponse>> getMyVirtualCards(
            @AuthenticationPrincipal GenPayPrincipal principal) {
        return ResponseEntity.ok(bankService.listVirtualCardsForCustomer(principal.userId()));
    }
}
