package com.genpay.account;

import com.genpay.account.dto.AccountResponse;
import com.genpay.account.dto.AddFundsRequest;
import com.genpay.account.dto.UpdateLimitsRequest;
import com.genpay.common.PageResponse;
import com.genpay.config.GenPayPrincipal;
import com.genpay.ledger.LedgerService;
import com.genpay.ledger.dto.LedgerStatementEntryResponse;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.data.domain.Pageable;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api")
@Tag(name = "Accounts & Faucet", description = "Wallet balance, limit configuration, ledger statements, and sandbox faucet")
public class AccountController {

    private final AccountService accountService;
    private final LedgerService ledgerService;

    public AccountController(AccountService accountService, LedgerService ledgerService) {
        this.accountService = accountService;
        this.ledgerService = ledgerService;
    }

    @GetMapping("/accounts/me")
    @Operation(summary = "Get user wallet and cached balance")
    public ResponseEntity<AccountResponse> getMyAccount(@AuthenticationPrincipal GenPayPrincipal principal) {
        AccountResponse response = accountService.getMyAccount(principal.userId());
        return ResponseEntity.ok(response);
    }

    @PatchMapping("/accounts/me/limits")
    @Operation(summary = "Update transaction and daily limits")
    public ResponseEntity<AccountResponse> updateLimits(@AuthenticationPrincipal GenPayPrincipal principal,
                                                        @Valid @RequestBody UpdateLimitsRequest request) {
        AccountResponse response = accountService.updateLimits(principal.userId(), request);
        return ResponseEntity.ok(response);
    }

    @PostMapping("/accounts/me/close")
    @Operation(summary = "Close wallet account", description = "Permitted only when account balance is exactly zero")
    public ResponseEntity<Map<String, String>> closeAccount(@AuthenticationPrincipal GenPayPrincipal principal) {
        accountService.closeAccount(principal.userId());
        return ResponseEntity.ok(Map.of("message", "Wallet account closed successfully"));
    }

    @PostMapping("/wallet/add-funds")
    @Operation(summary = "Sandbox test funds faucet", description = "Credits ₹1,000.00 test money from system central pool to user wallet")
    public ResponseEntity<AccountResponse> addFunds(@AuthenticationPrincipal GenPayPrincipal principal,
                                                    @RequestBody(required = false) AddFundsRequest request) {
        AccountResponse response = accountService.addTestFunds(principal.userId(), request);
        return ResponseEntity.ok(response);
    }

    @GetMapping("/accounts/me/ledger")
    @Operation(summary = "Get paginated double-entry statement for wallet")
    public ResponseEntity<PageResponse<LedgerStatementEntryResponse>> getStatement(
            @AuthenticationPrincipal GenPayPrincipal principal,
            @PageableDefault(size = 20) Pageable pageable) {
        Account account = accountService.getAccountByUserId(principal.userId());
        var page = ledgerService.getStatement(account.getId(), pageable);
        return ResponseEntity.ok(PageResponse.from(page));
    }

    @GetMapping(value = "/accounts/me/ledger/export", produces = "text/csv")
    @Operation(summary = "Export ledger statement to CSV")
    public ResponseEntity<String> exportCsv(@AuthenticationPrincipal GenPayPrincipal principal) {
        Account account = accountService.getAccountByUserId(principal.userId());
        String csv = ledgerService.exportStatementCsv(account.getId());
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"genpay_statement_" + account.getId() + ".csv\"")
                .contentType(MediaType.parseMediaType("text/csv"))
                .body(csv);
    }
}

