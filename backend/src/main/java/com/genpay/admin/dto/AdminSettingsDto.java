package com.genpay.admin.dto;

public record AdminSettingsDto(
        boolean autoFreezeEnabled,
        int autoFreezeMaxTxns,
        int autoFreezeWindowHours,
        int autoFreezeDays
) {
}
