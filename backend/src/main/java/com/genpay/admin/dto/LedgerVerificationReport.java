package com.genpay.admin.dto;

import java.time.Instant;
import java.util.List;
import java.util.Map;

public record LedgerVerificationReport(
        boolean allPassed,
        String overallStatus,
        Instant auditedAt,
        long executionDurationMs,
        List<InvariantCheckResult> checks,
        Map<String, Object> platformTotals
) {
}

