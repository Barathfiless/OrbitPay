package com.genpay.transfer;

import com.genpay.common.PageResponse;
import com.genpay.config.GenPayPrincipal;
import com.genpay.transfer.dto.CreateTransferRequest;
import com.genpay.transfer.dto.TransferResponse;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.data.domain.Pageable;
import org.springframework.data.web.PageableDefault;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.time.Instant;

@RestController
@RequestMapping("/api/transfers")
@Tag(name = "Transfers", description = "Peer-to-peer money transfers, idempotency keys, and transaction history")
public class TransferController {

    private final TransferService transferService;

    public TransferController(TransferService transferService) {
        this.transferService = transferService;
    }

    @PostMapping
    @Operation(summary = "Send money to another user", description = "Executes an idempotent P2P transfer protected by transaction PIN")
    public ResponseEntity<TransferResponse> sendMoney(
            @AuthenticationPrincipal GenPayPrincipal principal,
            @RequestHeader(value = "Idempotency-Key", required = false) String idempotencyKey,
            @Valid @RequestBody CreateTransferRequest request) {
        TransferResponse response = transferService.sendMoney(principal.userId(), idempotencyKey, request);
        return ResponseEntity.status(HttpStatus.CREATED).body(response);
    }

    @GetMapping
    @Operation(summary = "List transfer history", description = "Filter transfers by status and date range with pagination")
    public ResponseEntity<PageResponse<TransferResponse>> getTransfers(
            @AuthenticationPrincipal GenPayPrincipal principal,
            @RequestParam(value = "status", required = false) TransferStatus status,
            @RequestParam(value = "from", required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) Instant from,
            @RequestParam(value = "to", required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) Instant to,
            @PageableDefault(size = 20) Pageable pageable) {
        var page = transferService.getTransfers(principal.userId(), status, from, to, pageable);
        return ResponseEntity.ok(PageResponse.from(page));
    }

    @GetMapping("/{id}")
    @Operation(summary = "Get transfer details", description = "Examines status, timestamps, and ledger transaction reference")
    public ResponseEntity<TransferResponse> getTransferById(
            @AuthenticationPrincipal GenPayPrincipal principal,
            @PathVariable("id") Long id) {
        TransferResponse response = transferService.getTransferById(principal.userId(), id);
        return ResponseEntity.ok(response);
    }
}

