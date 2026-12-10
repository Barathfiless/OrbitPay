package com.genpay.request;

import com.genpay.common.PageResponse;
import com.genpay.config.GenPayPrincipal;
import com.genpay.request.dto.ApproveMoneyRequest;
import com.genpay.request.dto.CreateMoneyRequest;
import com.genpay.request.dto.MoneyRequestResponse;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.data.domain.Pageable;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/requests")
@Tag(name = "Money Requests", description = "Request money from peers, review incoming/outgoing requests, approve or decline")
public class MoneyRequestController {

    private final MoneyRequestService moneyRequestService;

    public MoneyRequestController(MoneyRequestService moneyRequestService) {
        this.moneyRequestService = moneyRequestService;
    }

    @PostMapping
    @Operation(summary = "Create money request", description = "Requests specified amount from a peer")
    public ResponseEntity<MoneyRequestResponse> createRequest(
            @AuthenticationPrincipal GenPayPrincipal principal,
            @Valid @RequestBody CreateMoneyRequest request) {
        MoneyRequestResponse response = moneyRequestService.createRequest(principal.userId(), request);
        return ResponseEntity.status(HttpStatus.CREATED).body(response);
    }

    @GetMapping
    @Operation(summary = "List money requests", description = "Query requests filtered by direction ('incoming' or 'outgoing')")
    public ResponseEntity<PageResponse<MoneyRequestResponse>> getRequests(
            @AuthenticationPrincipal GenPayPrincipal principal,
            @RequestParam(value = "direction", defaultValue = "incoming") String direction,
            @PageableDefault(size = 20) Pageable pageable) {
        var page = moneyRequestService.getRequests(principal.userId(), direction, pageable);
        return ResponseEntity.ok(PageResponse.from(page));
    }

    @PostMapping("/{id}/approve")
    @Operation(summary = "Approve money request", description = "Authorizes the request with transaction PIN and initiates P2P transfer")
    public ResponseEntity<MoneyRequestResponse> approveRequest(
            @AuthenticationPrincipal GenPayPrincipal principal,
            @PathVariable("id") Long id,
            @RequestHeader(value = "Idempotency-Key", required = false) String idempotencyKey,
            @Valid @RequestBody ApproveMoneyRequest request) {
        MoneyRequestResponse response = moneyRequestService.approveRequest(principal.userId(), id, request, idempotencyKey);
        return ResponseEntity.ok(response);
    }

    @PostMapping("/{id}/decline")
    @Operation(summary = "Decline incoming money request")
    public ResponseEntity<MoneyRequestResponse> declineRequest(
            @AuthenticationPrincipal GenPayPrincipal principal,
            @PathVariable("id") Long id) {
        MoneyRequestResponse response = moneyRequestService.declineRequest(principal.userId(), id);
        return ResponseEntity.ok(response);
    }

    @PostMapping("/{id}/cancel")
    @Operation(summary = "Cancel outgoing money request")
    public ResponseEntity<MoneyRequestResponse> cancelRequest(
            @AuthenticationPrincipal GenPayPrincipal principal,
            @PathVariable("id") Long id) {
        MoneyRequestResponse response = moneyRequestService.cancelRequest(principal.userId(), id);
        return ResponseEntity.ok(response);
    }
}

