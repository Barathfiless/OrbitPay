package com.genpay.admin;

import com.genpay.admin.dto.AccountFreezeRequest;
import com.genpay.admin.dto.AdminCustomerResponse;
import com.genpay.admin.dto.AdminRegisteredBankResponse;
import com.genpay.admin.dto.AdminSettingsDto;
import com.genpay.admin.dto.LedgerVerificationReport;
import com.genpay.admin.dto.ReverseTransferRequest;
import com.genpay.admin.dto.SystemStatsResponse;
import com.genpay.bank.BankService;
import com.genpay.bank.BankStatus;
import com.genpay.bank.dto.BankResponse;
import com.genpay.bank.dto.ReviewDecisionRequest;
import com.genpay.common.PageResponse;
import com.genpay.common.audit.AuditEntry;
import com.genpay.config.GenPayPrincipal;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.data.domain.Pageable;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/admin")
@PreAuthorize("hasRole('ADMIN')")
@Tag(name = "Admin & Verification", description = "Mathematical ledger verification engine, administrative controls, and reversals")
public class AdminController {

    private final AdminService adminService;
    private final AdminManagementService adminManagementService;
    private final BankService bankService;

    public AdminController(AdminService adminService,
                           AdminManagementService adminManagementService,
                           BankService bankService) {
        this.adminService = adminService;
        this.adminManagementService = adminManagementService;
        this.bankService = bankService;
    }

    @GetMapping("/verify")
    @Operation(summary = "Run live mathematical verification", description = "Audits all 5 ledger invariants and returns comprehensive proof report")
    public ResponseEntity<LedgerVerificationReport> verifyLedger() {
        LedgerVerificationReport report = adminService.verifyAllInvariants();
        return ResponseEntity.ok(report);
    }

    @GetMapping("/stats")
    @Operation(summary = "System overview statistics")
    public ResponseEntity<SystemStatsResponse> getStats() {
        SystemStatsResponse stats = adminService.getSystemStats();
        return ResponseEntity.ok(stats);
    }

    @PostMapping("/accounts/{id}/freeze")
    @Operation(summary = "Freeze or unfreeze wallet account")
    public ResponseEntity<Map<String, String>> freezeAccount(
            @AuthenticationPrincipal GenPayPrincipal principal,
            @PathVariable("id") Long id,
            @Valid @RequestBody AccountFreezeRequest request) {
        adminService.setAccountFreezeStatus(id, request.freeze(), principal.userId(), request.reason());
        return ResponseEntity.ok(Map.of("message", "Account status updated to: " + (request.freeze() ? "FROZEN" : "ACTIVE")));
    }

    @PostMapping("/transfers/{id}/reverse")
    @Operation(summary = "Reverse a completed transfer", description = "Creates opposite double-entry ledger entries and updates state machine")
    public ResponseEntity<Map<String, String>> reverseTransfer(
            @AuthenticationPrincipal GenPayPrincipal principal,
            @PathVariable("id") Long id,
            @Valid @RequestBody ReverseTransferRequest request) {
        adminService.reverseTransfer(id, principal.userId(), request.reason());
        return ResponseEntity.ok(Map.of("message", "Transfer #" + id + " has been successfully reversed"));
    }

    @GetMapping("/audit")
    @Operation(summary = "Get immutable system audit trail")
    public ResponseEntity<PageResponse<AuditEntry>> getAuditLog(
            @PageableDefault(size = 30) Pageable pageable) {
        var page = adminService.getAuditTrail(pageable);
        return ResponseEntity.ok(PageResponse.from(page));
    }

    @GetMapping("/banks")
    @Operation(summary = "List bank onboarding applications for Super Admin validation")
    public ResponseEntity<List<BankResponse>> getBankApplications(
            @RequestParam(value = "status", required = false) BankStatus status) {
        return ResponseEntity.ok(bankService.listBanksForAdmin(status));
    }

    @PostMapping("/banks/{id}/review")
    @Operation(summary = "Validate and approve or reject a Bank Management application")
    public ResponseEntity<BankResponse> reviewBankApplication(
            @AuthenticationPrincipal GenPayPrincipal principal,
            @PathVariable("id") Long id,
            @RequestBody ReviewDecisionRequest decision) {
        return ResponseEntity.ok(bankService.reviewBankApplication(id, principal.userId(), decision));
    }

    @GetMapping("/registered-banks")
    @Operation(summary = "List all registered banks with customer account counts, transaction totals, and server status")
    public ResponseEntity<List<AdminRegisteredBankResponse>> getRegisteredBanks() {
        return ResponseEntity.ok(adminManagementService.listRegisteredBanks());
    }

    @PostMapping("/banks/{id}/pause")
    @Operation(summary = "Pause or resume a bank's transfer server")
    public ResponseEntity<AdminRegisteredBankResponse> setBankPaused(
            @AuthenticationPrincipal GenPayPrincipal principal,
            @PathVariable("id") Long id,
            @RequestBody Map<String, Boolean> body) {
        boolean paused = Boolean.TRUE.equals(body.get("paused"));
        return ResponseEntity.ok(adminManagementService.setBankServerPaused(id, paused, principal.userId()));
    }

    @PostMapping("/banks/{id}/terminate")
    @Operation(summary = "Terminate a registered bank")
    public ResponseEntity<AdminRegisteredBankResponse> terminateBank(
            @AuthenticationPrincipal GenPayPrincipal principal,
            @PathVariable("id") Long id,
            @RequestBody(required = false) Map<String, String> body) {
        String reason = body != null ? body.get("reason") : null;
        return ResponseEntity.ok(adminManagementService.terminateBank(id, principal.userId(), reason));
    }

    @PostMapping("/banks/{id}/unterminate")
    @Operation(summary = "Restore a terminated bank")
    public ResponseEntity<AdminRegisteredBankResponse> unterminateBank(
            @AuthenticationPrincipal GenPayPrincipal principal,
            @PathVariable("id") Long id) {
        return ResponseEntity.ok(adminManagementService.unterminateBank(id, principal.userId()));
    }

    @DeleteMapping("/banks/{id}")
    @Operation(summary = "Permanently delete a terminated bank")
    public ResponseEntity<Map<String, String>> deleteBank(
            @AuthenticationPrincipal GenPayPrincipal principal,
            @PathVariable("id") Long id) {
        adminManagementService.deleteBank(id, principal.userId());
        return ResponseEntity.ok(Map.of("message", "Terminated bank deleted"));
    }

    @GetMapping("/customers")
    @Operation(summary = "List all customers with bank name, UPI ID, account status, and freeze details")
    public ResponseEntity<List<AdminCustomerResponse>> getCustomers() {
        return ResponseEntity.ok(adminManagementService.listCustomers());
    }

    @PostMapping("/customers/{userId}/freeze")
    @Operation(summary = "Manually freeze or unfreeze a customer account")
    public ResponseEntity<AdminCustomerResponse> freezeOrUnfreezeCustomer(
            @AuthenticationPrincipal GenPayPrincipal principal,
            @PathVariable("userId") Long userId,
            @RequestBody Map<String, Object> body) {
        boolean freeze = Boolean.TRUE.equals(body.get("freeze"));
        String reason = body.get("reason") != null ? String.valueOf(body.get("reason")) : null;
        Integer days = body.get("days") instanceof Number n ? n.intValue() : null;
        return ResponseEntity.ok(adminManagementService.freezeOrUnfreezeCustomer(userId, freeze, reason, days, principal.userId()));
    }

    @PostMapping("/customers/{userId}/terminate")
    @Operation(summary = "Terminate a customer account")
    public ResponseEntity<AdminCustomerResponse> terminateCustomer(
            @AuthenticationPrincipal GenPayPrincipal principal,
            @PathVariable("userId") Long userId,
            @RequestBody(required = false) Map<String, String> body) {
        String reason = body != null ? body.get("reason") : null;
        return ResponseEntity.ok(adminManagementService.terminateCustomer(userId, principal.userId(), reason));
    }

    @PostMapping("/customers/{userId}/unterminate")
    @Operation(summary = "Restore a terminated customer account")
    public ResponseEntity<AdminCustomerResponse> unterminateCustomer(
            @AuthenticationPrincipal GenPayPrincipal principal,
            @PathVariable("userId") Long userId) {
        return ResponseEntity.ok(adminManagementService.unterminateCustomer(userId, principal.userId()));
    }

    @DeleteMapping("/customers/{userId}")
    @Operation(summary = "Permanently delete a terminated customer account")
    public ResponseEntity<Map<String, String>> deleteCustomer(
            @AuthenticationPrincipal GenPayPrincipal principal,
            @PathVariable("userId") Long userId) {
        adminManagementService.deleteCustomer(userId, principal.userId());
        return ResponseEntity.ok(Map.of("message", "Terminated customer deleted"));
    }

    @GetMapping("/settings")
    @Operation(summary = "Get platform governance & auto-freeze settings")
    public ResponseEntity<AdminSettingsDto> getSettings() {
        return ResponseEntity.ok(adminManagementService.getSettings());
    }

    @PutMapping("/settings")
    @Operation(summary = "Update platform auto-freeze settings")
    public ResponseEntity<AdminSettingsDto> updateSettings(
            @AuthenticationPrincipal GenPayPrincipal principal,
            @RequestBody AdminSettingsDto settings) {
        return ResponseEntity.ok(adminManagementService.updateSettings(settings, principal.userId()));
    }
}

