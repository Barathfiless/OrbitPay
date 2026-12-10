package com.genpay.admin.dto;

import com.genpay.common.MoneyUtils;

public record SystemStatsResponse(
        long totalUsers,
        long totalTransfers,
        long totalCompletedTransfers,
        long totalFailedTransfers,
        long totalVolumeMinor,
        String formattedTotalVolume,
        long activeAccounts,
        long frozenAccounts,
        long totalLedgerTransactions,
        long totalLedgerEntries
) {
}

