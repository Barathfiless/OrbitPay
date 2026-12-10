package com.genpay.ledger.dto;

import com.genpay.account.Account;
import com.genpay.ledger.EntryDirection;

public record LedgerEntryInstruction(
        Account account,
        EntryDirection direction,
        long amountMinor
) {
    public LedgerEntryInstruction {
        if (amountMinor <= 0) {
            throw new IllegalArgumentException("Amount must be strictly positive");
        }
    }
}

